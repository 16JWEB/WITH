"""Optional second pass: preserve observations, reconnect conservative track candidates, retry missing hand ROI."""
import argparse, copy, json, math
from pathlib import Path
from collections import defaultdict
import cv2
import numpy as np
from associate_tracks import anchor, associate
from shot_links import clothing
from extract_video import digest, points, remap_pose
from refine_hands import make_slots, roi_image, merge, assign
from motion_candidates import process


def groups_of(rows,cuts):
    groups=defaultdict(list);shot=0
    for r in rows:
        if r['frame'] in cuts:shot+=1
        for p in r['poses']:
            if p.get('track_id') and anchor(p) is not None:
                groups[(shot,p['track_id'])].append((r['frame'],r['relative_seconds'],p))
    return groups


def reconnect(rows,hists,cuts,w,h):
    groups=groups_of(rows,cuts);keys=list(groups);cost=np.full((len(keys),len(keys)),np.inf)
    for i,a in enumerate(keys):
        x=groups[a][-1];ca,sa=anchor(x[2]);ha=hists.get((x[0],a[1]))
        if ha is None:continue
        for j,b in enumerate(keys):
            if a==b or a[0]!=b[0]:continue
            y=groups[b][0];gap=y[1]-x[1];hb=hists.get((y[0],b[1]))
            if not 0<gap<=.45 or y[0]<=x[0] or hb is None:continue
            cb,sb=anchor(y[2]);ratio=sb/sa
            if not .65<=ratio<=1.55:continue
            dist=float(np.linalg.norm((cb-ca)*[w/h,1]))/max(sa,sb)
            hist=float(cv2.compareHist(ha,hb,cv2.HISTCMP_BHATTACHARYYA))
            if dist<=.42 and hist<=.32:cost[i,j]=dist+.7*hist+.15*abs(math.log(ratio))
    links=associate(cost,.60,.10);parent={keys[j]:keys[i] for j,i in links.items()}
    roots={};mapping={}
    for k in keys:
        a=k
        while a in parent:a=parent[a]
        if a not in roots:roots[a]=f'S{k[0]:03d}-R{len(roots)+1:04d}'
        mapping[k]=roots[a]
    out=copy.deepcopy(rows);shot=0
    for r in out:
        if r['frame'] in cuts:shot+=1
        r['shot_id']=shot;r['cut_before']=r['frame'] in cuts;r['identity_status']='reconnected_candidates_not_verified_identity'
        for p in r['poses']:
            old=p.get('track_id');p['source_track_id']=old;p['track_id']=mapping.get((shot,old));p['member_candidate_id']=None;p['member_link_status']='not_verified'
        for hand in [*r['hands'],*r['refined_hands']]:
            old=hand.get('owner_track_id');hand['source_owner_track_id']=old;hand['owner_track_id']=mapping.get((shot,old))
        for s in r['missing_hand_slots']:
            old=s['track_id'];s['source_track_id']=old;s['track_id']=mapping.get((shot,old))
        ids=[p['track_id'] for p in r['poses'] if p['track_id']]
        if len(ids)!=len(set(ids)):raise ValueError('overlapping track merge')
    return out,{'original_tracks':len({k[1] for k in keys}),'split_tracks':len(keys),'reconnected_tracks':len(roots),'accepted_links':len(links)}


def retry(frame,row,det,mp):
    h,w=frame.shape[:2];slots=make_slots(row,w,h);existing=row['refined_hands'];found={(x['owner_track_id'],x['owner_pose_side']) for x in existing};candidates=[]
    for s in slots:
        if (s['track_id'],s['side']) in found:continue
        for factor in (.55,.8):
            roi=roi_image(frame,s,factor)
            if roi is None:continue
            tile,box=roi;q=det.detect(mp.Image(image_format=mp.ImageFormat.SRGB,data=cv2.cvtColor(tile,cv2.COLOR_BGR2RGB)))
            if not len(q.hand_landmarks)==len(q.hand_world_landmarks)==len(q.handedness):raise ValueError('Incomplete hand result')
            for n,m,side in zip(q.hand_landmarks,q.hand_world_landmarks,q.handedness):
                c={'normalized':remap_pose(points(n,21),box,w,h),'model_world':points(m,21),'handedness':[{'label':v.category_name,'score':float(v.score)} for v in side],'source_roi_xyxy':list(box),'inference_source':'tight_wrist_roi_retry'}
                if all(len(merge([old,c],w,h))==2 for old in existing):candidates.append(c)
    for c in assign(slots,merge(candidates,w,h),w,h):
        k=(c['owner_track_id'],c['owner_pose_side'])
        if k not in found:existing.append(c);found.add(k)
    row['missing_hand_slots']=[s for s in row['missing_hand_slots'] if (s['track_id'],s['side']) not in found]


def read_frames(source,rows,m):
    cap=cv2.VideoCapture(str(source));cap.set(cv2.CAP_PROP_ORIENTATION_AUTO,0)
    try:
        for r in rows:
            ok,f=cap.read()
            if not ok or f.shape[:2]!=(m['height'],m['width']):raise ValueError('decode mismatch')
            yield r,f
        if cap.read()[0]:raise ValueError('extra frames')
    finally:cap.release()


def main():
    p=argparse.ArgumentParser(description=__doc__)
    for k in ('source','manifest','input','hand-model','output'):p.add_argument('--'+k,type=Path,required=True)
    p.add_argument('--cut-frame',type=int,action='append',default=[]);p.add_argument('--retry-hands',action='store_true');a=p.parse_args()
    m=json.loads(a.manifest.read_text());rows=[json.loads(l) for l in a.input.read_text().splitlines()]
    if a.output.exists():raise FileExistsError(a.output)
    if digest(a.source)!=m['source_sha256'] or digest(a.hand_model)!=m['hand_model_sha256']:raise ValueError('hash mismatch')
    if len(rows)!=m['counts']['frames'] or any(r['frame']!=i for i,r in enumerate(rows)):raise ValueError('frame mismatch')
    cuts=set(a.cut_frame)|{r['frame'] for r in rows if r['cut_before']}
    if any(i<=0 or i>=len(rows) for i in cuts):raise ValueError('cut out of range')
    endpoints={(v[0],k[1]) for k,g in groups_of(rows,cuts).items() for v in (g[0],g[-1])};hists={}
    for r,f in read_frames(a.source,rows,m):
        for pose in r['poses']:
            k=(r['frame'],pose.get('track_id'))
            if k in endpoints:hists[k]=clothing(f,pose)
    out,stats=reconnect(rows,hists,cuts,m['width'],m['height']);before=sum(len(r['refined_hands']) for r in out)
    if a.retry_hands:
        import mediapipe as mp
        from mediapipe.tasks.python import BaseOptions,vision
        opts=vision.HandLandmarkerOptions(base_options=BaseOptions(model_asset_path=str(a.hand_model),delegate=BaseOptions.Delegate.CPU),running_mode=vision.RunningMode.IMAGE,num_hands=2)
        with vision.HandLandmarker.create_from_options(opts) as det:
            for r,f in read_frames(a.source,out,m):retry(f,r,det,mp)
    if digest(a.source)!=m['source_sha256']:raise ValueError('source changed')
    out=process(out,m['width'],m['height']);a.output.mkdir(parents=True,exist_ok=False)
    full=a.output/'recovered.jsonl';preview=a.output/'preview.jsonl'
    with full.open('x') as f,preview.open('x') as g:
        for r in out:
            f.write(json.dumps(r,separators=(',',':'),allow_nan=False)+'\n');g.write(json.dumps({k:r[k] for k in ('frame','source_pts_seconds','relative_seconds','shot_id','cut_before','motion_candidates')},separators=(',',':'),allow_nan=False)+'\n')
    stats.update(frames=len(out),cuts=sorted(cuts),hands_before=before,hands_after=sum(len(r['refined_hands']) for r in out),hand_frames_before=sum(bool(r['refined_hands']) for r in rows),hand_frames_after=sum(bool(r['refined_hands']) for r in out),missing_before=sum(len(r['missing_hand_slots']) for r in rows),missing_after=sum(len(r['missing_hand_slots']) for r in out))
    report={'schema':'with-ai-motion-lab-v1','status':'recovery_candidate','source_sha256':m['source_sha256'],'files_sha256':{x.name:digest(x) for x in (full,preview)},'recovery':stats,'limitations':['candidate track links only; no identity ground truth','hand detections not measured accuracy','manual cuts must be independently reviewed']}
    (a.output/'pipeline-report.json').write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2))
if __name__=='__main__':main()
