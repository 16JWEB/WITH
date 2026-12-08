"""Optional fixed-formation ROI analysis. Lane tracks are spatial candidates, not personal identity."""
import argparse,copy,json,math
from pathlib import Path
import cv2
import numpy as np
from scipy.spatial.transform import Rotation
from extract_video import digest,points,remap_pose,torso_signature
from associate_tracks import xy,associate
from refine_hands import make_slots,roi_image,merge,assign
from motion_candidates import process


def parse_range(value):
    a,b=map(int,value.split(':'))
    if a<0 or b<a:raise ValueError('Invalid inclusive range')
    return a,b


def lane_of(c,centers,w,h):
    sig=torso_signature(c,w,h)
    if sig is None:return None
    x,y=sig[1]/[w,h]
    if not .23<=y<=.76:return None
    distances=np.abs(np.array(centers)-x);i=int(distances.argmin())
    if distances[i]>.115 or (len(centers)>1 and np.sort(distances)[1]-distances[i]<.025):return None
    return i


def choose(rows,centers,w,h):
    by={i:[] for i in range(len(centers))}
    for c in rows:
        lane=lane_of(c,centers,w,h)
        if lane is not None:by[lane].append(c)
    # Ambiguous multiple candidates in same lane must not be resolved by detector order.
    return {i:v[0] for i,v in by.items() if len(v)==1}, {i for i,v in by.items() if len(v)>1}


def crop(frame,cx,half,y0,y1):
    h,w=frame.shape[:2];x=max(0,round((cx-half)*w));x1=min(w,round((cx+half)*w));y=round(y0*h);y2=round(y1*h)
    return frame[y:y2,x:x1],(x,y,x1,y2)


def pose_retry(frame,det,mp,i,centers,half,y0,y1):
    h,w=frame.shape[:2];im,box=crop(frame,centers[i],half,y0,y1)
    q=det.detect(mp.Image(image_format=mp.ImageFormat.SRGB,data=cv2.cvtColor(im,cv2.COLOR_BGR2RGB)))
    if len(q.pose_landmarks)!=len(q.pose_world_landmarks):raise ValueError('Incomplete pose result')
    results=[]
    for n,m in zip(q.pose_landmarks,q.pose_world_landmarks):
        c={'normalized':remap_pose(points(n,33,True),box,w,h),'model_world':points(m,33,True),'source_roi_xyxy':list(box),'source_track_id':None,'inference_source':'formation_lane_roi'}
        if lane_of(c,centers,w,h)==i:results.append(c)
    return results[0] if len(results)==1 else None


def add_hands(frame,row,det,mp):
    h,w=frame.shape[:2];slots=make_slots(row,w,h);existing=row['refined_hands'];found={(x['owner_track_id'],x['owner_pose_side']) for x in existing};candidates=[]
    for s in slots:
        if (s['track_id'],s['side']) in found:continue
        for factor in (.65,1.15):
            roi=roi_image(frame,s,factor)
            if roi is None:continue
            tile,box=roi;q=det.detect(mp.Image(image_format=mp.ImageFormat.SRGB,data=cv2.cvtColor(tile,cv2.COLOR_BGR2RGB)))
            if not len(q.hand_landmarks)==len(q.hand_world_landmarks)==len(q.handedness):raise ValueError('Incomplete hand result')
            for n,m,side in zip(q.hand_landmarks,q.hand_world_landmarks,q.handedness):
                c={'normalized':remap_pose(points(n,21),box,w,h),'model_world':points(m,21),'handedness':[{'label':v.category_name,'score':float(v.score)} for v in side],'source_roi_xyxy':list(box),'inference_source':'formation_hand_roi'}
                if all(len(merge([old,c],w,h))==2 for old in existing):candidates.append(c)
    for c in assign(slots,merge(candidates,w,h),w,h):
        k=(c['owner_track_id'],c['owner_pose_side'])
        if k not in found:existing.append(c);found.add(k)
    row['missing_hand_slots']=[{'track_id':s['track_id'],'side':s['side'],'reason':'unconfirmed_hand'} for s in slots if (s['track_id'],s['side']) not in found]


def palm_rotation(h):
    b=h.get('model_palm_basis')
    if not b:return None
    m=np.column_stack([b[k] for k in ('indexward','fingerward','cross_normal')])
    if not np.isfinite(m).all() or not np.allclose(m.T@m,np.eye(3),atol=.001) or np.linalg.det(m)<.999:return None
    return Rotation.from_matrix(m).as_quat().tolist()


def main():
    import mediapipe as mp
    from mediapipe.tasks.python import BaseOptions,vision
    p=argparse.ArgumentParser(description=__doc__)
    for k in ('source','manifest','input','pose-model','hand-model','output'):p.add_argument('--'+k,type=Path,required=True)
    p.add_argument('--range',type=parse_range,action='append',required=True);p.add_argument('--centers',type=float,nargs='+',required=True)
    p.add_argument('--half-width',type=float,default=.17);p.add_argument('--top',type=float,default=.24);p.add_argument('--bottom',type=float,default=.85);p.add_argument('--retry-hands',action='store_true');a=p.parse_args()
    if a.output.exists():raise FileExistsError(a.output)
    if not 1<=len(a.centers)<=8 or a.centers!=sorted(set(a.centers)) or any(not 0<x<1 for x in a.centers) or not 0<a.half_width<.5 or not 0<=a.top<a.bottom<=1:raise ValueError('Invalid ROI configuration')
    m=json.loads(a.manifest.read_text());rows=[json.loads(l) for l in a.input.read_text().splitlines()];w,h=m['width'],m['height']
    if digest(a.source)!=m['source_sha256'] or digest(a.pose_model)!=m['pose_model_sha256'] or digest(a.hand_model)!=m['hand_model_sha256']:raise ValueError('Input SHA mismatch')
    if len(rows)!=m['counts']['frames'] or any(r['frame']!=i for i,r in enumerate(rows)):raise ValueError('Frame mismatch')
    if any(b>=len(rows) for _,b in a.range):raise ValueError('Range exceeds source')
    selected=set(i for l,r in a.range for i in range(l,r+1));stats={'group_frames':len(selected),'before_lanes':0,'after_lanes':0,'before_all_lanes':0,'after_all_lanes':0,'roi_added':0,'before_hands':0,'after_hands':0,'before_hand_slots':0,'after_hand_slots':0,'ambiguous_lanes':0,'palm_rotation_candidates':0};out=[]
    cap=cv2.VideoCapture(str(a.source));cap.set(cv2.CAP_PROP_ORIENTATION_AUTO,0)
    def base(path):return BaseOptions(model_asset_path=str(path),delegate=BaseOptions.Delegate.CPU)
    try:
        with vision.PoseLandmarker.create_from_options(vision.PoseLandmarkerOptions(base_options=base(a.pose_model),running_mode=vision.RunningMode.IMAGE,num_poses=1)) as det,vision.HandLandmarker.create_from_options(vision.HandLandmarkerOptions(base_options=base(a.hand_model),running_mode=vision.RunningMode.IMAGE,num_hands=2)) as hand:
            for old in rows:
                ok,frame=cap.read();idx=old['frame']
                if not ok or frame.shape[:2]!=(h,w):raise ValueError('Decode mismatch')
                row=copy.deepcopy(old)
                if idx not in selected:out.append(row);continue
                lanes,ambiguous=choose(old['poses'],a.centers,w,h)
                stats['before_lanes']+=len(lanes);stats['before_all_lanes']+=len(lanes)==len(a.centers);stats['ambiguous_lanes']+=len(ambiguous)
                stats['before_hands']+=len(old['refined_hands']);stats['before_hand_slots']+=len(old['refined_hands'])+len(old['missing_hand_slots'])
                for i in range(len(a.centers)):
                    if i in lanes or i in ambiguous:continue
                    c=pose_retry(frame,det,mp,i,a.centers,a.half_width,a.top,a.bottom)
                    if c is not None:lanes[i]=c;stats['roi_added']+=1
                row['baseline_poses']=row['poses'];row['baseline_refined_hands']=row['refined_hands'];row['baseline_missing_hand_slots']=row['missing_hand_slots'];row['poses']=[];row['refined_hands']=[];mapping={}
                for i,c in sorted(lanes.items()):
                    v=copy.deepcopy(c);oldid=v.get('track_id');tid=f"S{row['shot_id']:03d}-LANE{i+1:02d}"
                    v.update(track_id=tid,source_track_id=oldid,track_status='formation_lane_candidate_not_verified_identity',member_candidate_id=None,member_link_status='not_verified')
                    if oldid:mapping[oldid]=tid
                    row['poses'].append(v)
                for z in old['refined_hands']:
                    if z['owner_track_id'] in mapping:
                        v=copy.deepcopy(z);v['source_owner_track_id']=z['owner_track_id'];v['owner_track_id']=mapping[z['owner_track_id']];row['refined_hands'].append(v)
                if a.retry_hands:add_hands(frame,row,hand,mp)
                else:row['missing_hand_slots']=[]
                for z in row['refined_hands']:
                    z['model_palm_quaternion_xyzw']=palm_rotation(z);stats['palm_rotation_candidates']+=z['model_palm_quaternion_xyzw'] is not None
                stats['after_lanes']+=len(lanes);stats['after_all_lanes']+=len(lanes)==len(a.centers);stats['after_hands']+=len(row['refined_hands']);stats['after_hand_slots']+=len(row['refined_hands'])+len(row['missing_hand_slots'])
                ids=[v['track_id'] for v in row['poses']];slots=[(z['owner_track_id'],z['owner_pose_side']) for z in row['refined_hands']]
                if len(ids)!=len(set(ids)) or len(slots)!=len(set(slots)) or any(t not in ids for t,s in slots):raise ValueError('Duplicate identity or hand owner')
                row['identity_status']='manual_formation_spatial_candidates';out.append(row)
                if idx%50==0:print('frame',idx,stats,flush=True)
            if cap.read()[0]:raise ValueError('Extra frames')
    finally:cap.release()
    if digest(a.source)!=m['source_sha256']:raise ValueError('Source changed')
    out=process(out,w,h);a.output.mkdir(parents=True,exist_ok=False)
    full=a.output/'formation.jsonl';preview=a.output/'preview.jsonl'
    with full.open('x') as f,preview.open('x') as g:
        for r in out:
            f.write(json.dumps(r,separators=(',',':'),allow_nan=False)+'\n');g.write(json.dumps({k:r[k] for k in ('frame','source_pts_seconds','relative_seconds','shot_id','cut_before','motion_candidates')},separators=(',',':'),allow_nan=False)+'\n')
    report={'schema':'with-ai-motion-lab-v1','status':'formation_candidate','source_sha256':m['source_sha256'],'files_sha256':{x.name:digest(x) for x in (full,preview)},'formation':stats,'ranges':a.range,'centers':a.centers,'limitations':['Spatial lane IDs only; do not infer identity across swaps or cuts','Pose/hand estimates on overlay-contaminated video; no accuracy ground truth','Palm quaternion model-local only, physical wrist twist unresolved','Unselected frames retain baseline observations; selected baseline preserved separately']}
    (a.output/'pipeline-report.json').write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2))
if __name__=='__main__':main()
