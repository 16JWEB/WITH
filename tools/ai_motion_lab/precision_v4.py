"""Additional source-backed hand ROI and model-local finger swing candidates."""
import argparse,copy,json,math,os
from pathlib import Path
from collections import Counter,defaultdict
import cv2
import numpy as np
from scipy.spatial.transform import Rotation
from extract_video import digest,points,remap_pose,probe
from refine_hands import make_slots,roi_image,merge,assign,unit,candidate_quality
from associate_tracks import anchor

def key(h):return h['owner_track_id'],h['owner_pose_side']
def palm(h):
    b=h.get('model_palm_basis')
    if not b:return None
    m=np.column_stack([b[k] for k in ('indexward','fingerward','cross_normal')])
    if not np.isfinite(m).all() or not np.allclose(m.T@m,np.eye(3),atol=.001) or np.linalg.det(m)<.999:return None
    return Rotation.from_matrix(m).as_quat().tolist()
def distance(a,b):return math.degrees(2*math.acos(min(1.,abs(float(np.dot(a,b))))))
def fingers(h):
    b=h.get('model_palm_basis');p=h['model_world'];out={}
    if palm(h) is None:return out
    m=np.column_stack([b[k] for k in ('indexward','fingerward','cross_normal')])
    for name,start in zip(('thumb','index','middle','ring','pinky'),(1,5,9,13,17)):
        chain=[0,start,start+1,start+2,start+3];q=[]
        for a,j,k in zip(chain,chain[1:],chain[2:]):
            if any(p[i] is None for i in (a,j,k)):q.append(None);continue
            u=unit(m.T@(np.array(p[j]['xyz'])-p[a]['xyz']));v=unit(m.T@(np.array(p[k]['xyz'])-p[j]['xyz']))
            if u is None or v is None:q.append(None);continue
            d=float(np.clip(np.dot(u,v),-1,1));axis=np.cross(u,v);n=np.linalg.norm(axis)
            q.append(([0.,0.,0.,1.] if d>0 else None) if n<1e-8 else Rotation.from_rotvec(axis/n*math.acos(d)).as_quat().tolist())
        out[name]=q
    return out

def load(a):
    m=json.loads((a.baseline/'pipeline-report.json').read_text());base=[json.loads(l) for l in (a.baseline/'preview.jsonl').open()];raw=[json.loads(l) for l in (a.baseline/'roi-observations.jsonl').open()]
    if digest(a.source)!=m['source_sha256']:raise ValueError('source hash')
    for n in ('preview.jsonl','roi-observations.jsonl'):
        if digest(a.baseline/n)!=m['files_sha256'][n]:raise ValueError('baseline hash')
    s,ts=probe(a.source)
    if len(base)!=len(ts) or any(r['frame']!=i or abs(r['source_pts_seconds']-ts[i])>1e-5 for i,r in enumerate(base)):raise ValueError('timing')
    if len({r['frame'] for r in raw})!=len(raw) or any(any(r[k]!=base[r['frame']][k] for k in ('shot_id','source_pts_seconds','relative_seconds')) for r in raw):raise ValueError('raw timing')
    flags=defaultdict(set)
    for r in base:
        for c in r['motion_candidates']:
            for h in c.get('hand_geometry_separate_model_space',[]):
                if h.get('rotation_continuity_status')=='large_change_review':flags[r['frame']].add((c['track_id'],h['side']))
    return m,base,raw,int(s['width']),int(s['height']),flags

def infer(a):
    import mediapipe as mp
    from mediapipe.tasks.python import BaseOptions,vision
    m,base,raw,w,h,flags=load(a);rows={r['frame']:r for r in raw if a.start<=r['frame']<=a.end}
    if not rows or a.output.exists() or digest(a.hand_model)!=a.model_sha256:raise ValueError('chunk/model')
    cv2.setNumThreads(1);cap=cv2.VideoCapture(str(a.source));cap.set(cv2.CAP_PROP_ORIENTATION_AUTO,0)
    opts=vision.HandLandmarkerOptions(base_options=BaseOptions(model_asset_path=str(a.hand_model),delegate=BaseOptions.Delegate.CPU),running_mode=vision.RunningMode.IMAGE,num_hands=2)
    a.output.parent.mkdir(parents=True,exist_ok=True);tmp=a.output.with_suffix('.tmp');clahe=cv2.createCLAHE(clipLimit=1.8,tileGridSize=(8,8))
    try:
        with tmp.open('x') as f,vision.HandLandmarker.create_from_options(opts) as det:
            for i in range(max(rows)+1):
                ok,frame=cap.read()
                if not ok or frame.shape[:2]!=(h,w):raise ValueError('decode')
                if i not in rows:continue
                row=rows[i];slots=make_slots(row,w,h);existing={key(x):x for x in row['refined_hands']};targets={(s['track_id'],s['side']) for s in slots if (s['track_id'],s['side']) not in existing or (s['track_id'],s['side']) in flags[i]};cand=[]
                for s in slots:
                    if (s['track_id'],s['side']) not in targets:continue
                    for factor,contrast in ((.45,False),(.95,True)):
                        roi=roi_image(frame,s,factor)
                        if roi is None:continue
                        tile,box=roi
                        if contrast:
                            lab=cv2.cvtColor(tile,cv2.COLOR_BGR2LAB);lab[:,:,0]=clahe.apply(lab[:,:,0]);tile=cv2.cvtColor(lab,cv2.COLOR_LAB2BGR)
                        q=det.detect(mp.Image(image_format=mp.ImageFormat.SRGB,data=cv2.cvtColor(tile,cv2.COLOR_BGR2RGB)))
                        if not len(q.hand_landmarks)==len(q.hand_world_landmarks)==len(q.handedness):raise ValueError('hand shape')
                        for n,v,side in zip(q.hand_landmarks,q.hand_world_landmarks,q.handedness):
                            cand.append({'normalized':remap_pose(points(n,21),box,w,h),'model_world':points(v,21),'handedness':[{'label':z.category_name,'score':float(z.score)} for z in side],'source_roi_xyxy':list(box),'inference_source':'precision_v4_contrast' if contrast else 'precision_v4_tight'})
                add=[];alt=[]
                for x in assign(slots,merge(cand,w,h),w,h):
                    k=key(x);q=palm(x)
                    if k not in targets or q is None or x['wrist_distance_ratio']>.40 or candidate_quality(x)<.75:continue
                    if any(k!=other and len(merge([v,x],w,h))<2 for other,v in existing.items()):continue
                    x['model_palm_quaternion_xyzw']=q
                    (alt if k in existing else add).append(x)
                f.write(json.dumps({'frame':i,'targets':len(targets),'additions':add,'alternates':alt},separators=(',',':'),allow_nan=False)+'\n');f.flush()
    finally:cap.release()
    if digest(a.source)!=m['source_sha256']:raise ValueError('source changed')
    os.rename(tmp,a.output);print('PASS',a.start,a.end,flush=True)

def finalize(a):
    m,base,raw,w,height,flags=load(a);by={r['frame']:r for r in raw};chunks={};hashes={}
    for p in sorted(a.chunks.glob('*.jsonl')):
        hashes[p.name]=digest(p)
        for r in map(json.loads,p.open()):
            i=r['frame']
            if i not in by or i in chunks:raise ValueError('duplicate/unexpected frame')
            chunks[i]=r
    if not chunks or (set(chunks)!=set(by) and not a.allow_partial):raise ValueError('incomplete chunks')
    out=copy.deepcopy(base);stats=Counter();prev_pose={};prev_hand={};hands={};corrections={}
    for r in raw:
        i=r['frame'];existing={key(h):h for h in r['refined_hands']};stats['before_hands']+=len(existing);stats['eligible_missing_before']+=len(r['missing_hand_slots']);stats['before_hand_frames']+=bool(existing)
        for k,h in existing.items():hands[i,k]=h
    for i,r in chunks.items():
        stats['retry_targets']+=r['targets'];stats['alternate_observations']+=len(r['alternates'])
        for h in r['additions']:
            k=key(h)
            if (i,k) in hands or k not in {(x['track_id'],x['side']) for x in by[i]['missing_hand_slots']}:raise ValueError('invalid addition')
            hands[i,k]=h;stats['added_hands']+=1
    for i,r in chunks.items():
        for h in r['alternates']:
            k=key(h);old=hands.get((i,k));left=hands.get((i-1,k));right=hands.get((i+1,k))
            if k not in flags[i] or not old or not left or not right:continue
            if not (base[i-1]['shot_id']==base[i]['shot_id']==base[i+1]['shot_id'] and 0<base[i]['relative_seconds']-base[i-1]['relative_seconds']<=.1 and 0<base[i+1]['relative_seconds']-base[i]['relative_seconds']<=.1):continue
            q0,q1,q2,qa=map(palm,(left,old,right,h))
            if any(q is None for q in (q0,q1,q2,qa)):continue
            if distance(q0,q2)<=35 and min(distance(q0,q1),distance(q1,q2))>60 and max(distance(q0,qa),distance(qa,q2))<=30:
                corrections[i,k]=h;stats['rotation_reinference_candidates']+=1
    for r in raw:
        i=r['frame'];row=out[i];pose_by={p['track_id']:p for p in r['poses']};count=0
        for c in row['motion_candidates']:
            tid=c['track_id'];a0=anchor(pose_by[tid]);old=prev_pose.get(tid);e={'status':'new_or_gap'}
            if a0 is not None and old and i==old[0]+1 and 0<row['relative_seconds']-old[1]<=.1:
                v,s=a0;dist=float(np.linalg.norm((v-old[2])*[w/height,1])/max(s,old[3]));ratio=s/old[3];e={'status':'spatial_continuity_candidate' if dist<=.35 and .65<=ratio<=1.55 else 'spatial_jump_review','normalized_displacement':dist,'scale_ratio':ratio};stats[e['status']]+=1
            if a0 is not None:prev_pose[tid]=(i,row['relative_seconds'],*a0)
            c['v4_track_evidence']=e;new=[]
            for side in ('pose_left','pose_right'):
                k=(tid,side);h0=hands.get((i,k))
                if h0 is None:continue
                h=corrections.get((i,k),h0);q=palm(h);old=prev_hand.get(k);note='new_or_gap'
                if q is not None and old and i==old[0]+1 and 0<row['relative_seconds']-old[1]<=.1:
                    angle=distance(q,old[2]);stats['adjacent_rotation_pairs']+=1;stats['large_rotation_flags']+=angle>60;note='large_change_review' if angle>60 else 'adjacent_model_local_candidate'
                    if np.dot(q,old[2])<0:q=(-np.array(q)).tolist()
                if q is not None:prev_hand[k]=(i,row['relative_seconds'],q)
                f=fingers(h);stats['finger_swing_candidates']+=sum(x is not None for v in f.values() for x in v)
                new.append({'side':side,'palm_basis':h['model_palm_basis'],'finger_angles_deg':h['finger_interior_angles_deg'],'model_palm_quaternion_xyzw':q,'finger_model_local_swing_xyzw':f,'rotation_continuity_status':note,'v4_observation':'alternate_reinference_candidate' if (i,k) in corrections else h['inference_source']});count+=1
            c['hand_geometry_separate_model_space']=new
        stats['after_hands']+=count;stats['after_hand_frames']+=bool(count)
    stats['eligible_missing_after']=stats['eligible_missing_before']-stats['added_hands'];stats['original_large_rotation_flags']=sum(map(len,flags.values()));stats['remaining_original_flags']=stats['original_large_rotation_flags']-stats['rotation_reinference_candidates']
    if stats['after_hands']!=stats['before_hands']+stats['added_hands']:raise ValueError('coverage')
    a.output.mkdir(parents=True,exist_ok=False);p=a.output/'preview.jsonl';q=a.output/'retry-observations.jsonl'
    for path,rows in ((p,out),(q,[chunks[i] for i in sorted(chunks)])):
        with path.open('x') as f:
            for r in rows:f.write(json.dumps(r,separators=(',',':'),allow_nan=False)+'\n')
    report={'schema':'with-ai-motion-lab-v1','status':'precision_v4_complete' if set(chunks)==set(by) else 'precision_v4_partial','source_sha256':m['source_sha256'],'processed_frames':len(chunks),'requested_frames':len(by),'baseline_sha256':m['files_sha256'],'chunks_sha256':hashes,'stats':dict(stats),'files_sha256':{p.name:digest(p),q.name:digest(q)},'limitations':['Spatial evidence is not verified identity.','Finger swing is model-local relative segment rotation, not anatomical twist.','No fabricated missing hands. Original observations retained separately.','Swing fields are diagnostic; existing replay consumes flex angles.']}
    (a.output/'pipeline-report.json').write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2))

def main():
    p=argparse.ArgumentParser();p.add_argument('mode',choices=('infer','finalize'))
    for k in ('source','baseline','output'):p.add_argument('--'+k,type=Path,required=True)
    p.add_argument('--hand-model',type=Path);p.add_argument('--model-sha256');p.add_argument('--start',type=int);p.add_argument('--end',type=int);p.add_argument('--chunks',type=Path);p.add_argument('--allow-partial',action='store_true');a=p.parse_args()
    (infer if a.mode=='infer' else finalize)(a)
if __name__=='__main__':main()
