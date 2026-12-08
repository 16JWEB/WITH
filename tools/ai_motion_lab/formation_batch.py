"""Resumable independent spatial ROI observations from source frames (no identity guarantee)."""
import argparse, json, os, math, hashlib
from pathlib import Path
import cv2
import numpy as np
from scipy.spatial.transform import Rotation
from extract_video import digest, points, remap_pose, torso_signature, probe
from refine_hands import make_slots, roi_image, merge, assign

CENTERS=(.10,.30,.50,.70,.90)
def lane(c,w,h,centers):
    sig=torso_signature(c,w,h)
    if sig is None:return None
    x,y=sig[1]/[w,h];d=np.abs(np.asarray(centers)-x);i=int(d.argmin())
    if not .23<=y<=.76 or d[i]>.115 or (len(d)>1 and np.sort(d)[1]-d[i]<.025):return None
    return i

def pose_at(frame,det,mp,i,centers):
    h,w=frame.shape[:2];cx=centers[i];x=max(0,round((cx-.17)*w));x1=min(w,round((cx+.17)*w));y=round(.24*h);y1=round(.85*h)
    box=(x,y,x1,y1);im=frame[y:y1,x:x1];q=det.detect(mp.Image(image_format=mp.ImageFormat.SRGB,data=cv2.cvtColor(im,cv2.COLOR_BGR2RGB)))
    if len(q.pose_landmarks)!=len(q.pose_world_landmarks):raise ValueError('Pose mismatch')
    found=[]
    for n,m in zip(q.pose_landmarks,q.pose_world_landmarks):
        c={'normalized':remap_pose(points(n,33,True),box,w,h),'model_world':points(m,33,True),'source_roi_xyxy':list(box),'inference_source':'formation_lane_roi'}
        if lane(c,w,h,centers)==i:found.append(c)
    return found[0] if len(found)==1 else None

def detect_hands(frame,row,det,mp):
    h,w=frame.shape[:2];slots=make_slots(row,w,h);candidates=[]
    for s in slots:
        # Two sizes only; no hallucinated data on missed detections.
        for factor in (.70,1.15):
            roi=roi_image(frame,s,factor)
            if roi is None:continue
            tile,box=roi;q=det.detect(mp.Image(image_format=mp.ImageFormat.SRGB,data=cv2.cvtColor(tile,cv2.COLOR_BGR2RGB)))
            if not len(q.hand_landmarks)==len(q.hand_world_landmarks)==len(q.handedness):raise ValueError('Hand mismatch')
            for n,m,side in zip(q.hand_landmarks,q.hand_world_landmarks,q.handedness):
                candidates.append({'normalized':remap_pose(points(n,21),box,w,h),'model_world':points(m,21),'handedness':[{'label':v.category_name,'score':float(v.score)} for v in side],'source_roi_xyxy':list(box),'inference_source':'formation_hand_roi'})
    result=assign(slots,merge(candidates,w,h),w,h);found={(x['owner_track_id'],x['owner_pose_side']) for x in result}
    for x in result:
        b=x.get('model_palm_basis');x['model_palm_quaternion_xyzw']=None
        if b:
            m=np.column_stack([b[k] for k in ('indexward','fingerward','cross_normal')])
            if np.isfinite(m).all() and np.allclose(m.T@m,np.eye(3),atol=.001) and np.linalg.det(m)>.999:x['model_palm_quaternion_xyzw']=Rotation.from_matrix(m).as_quat().tolist()
    return result,[{'track_id':s['track_id'],'side':s['side'],'reason':'unconfirmed_hand'} for s in slots if (s['track_id'],s['side']) not in found]

def main():
    import mediapipe as mp
    from mediapipe.tasks.python import BaseOptions,vision
    p=argparse.ArgumentParser(description=__doc__)
    for k in ('source','baseline','pose-model','hand-model','output'):p.add_argument('--'+k,type=Path,required=True)
    p.add_argument('--source-sha256',required=True);p.add_argument('--start',type=int,required=True);p.add_argument('--end',type=int,required=True);p.add_argument('--centers',type=float,nargs='+',default=CENTERS);a=p.parse_args()
    if a.output.exists():raise FileExistsError(a.output)
    if digest(a.source)!=a.source_sha256:raise ValueError('source hash mismatch')
    if list(a.centers)!=sorted(set(a.centers)) or len(a.centers)!=5 or any(not 0<c<1 for c in a.centers):raise ValueError('invalid centers')
    stream,ts=probe(a.source);base=[json.loads(l) for l in a.baseline.open()]
    if len(base)!=len(ts) or any(r['frame']!=i or abs(r['source_pts_seconds']-ts[i])>1e-5 for i,r in enumerate(base)):raise ValueError('baseline timing mismatch')
    if not 0<=a.start<=a.end<len(ts) or len({r['shot_id'] for r in base[a.start:a.end+1]})!=1:raise ValueError('chunk crosses cut')
    cv2.setNumThreads(1);cap=cv2.VideoCapture(str(a.source));cap.set(cv2.CAP_PROP_ORIENTATION_AUTO,0)
    if not cap.isOpened():raise ValueError('decode unavailable')
    # Sequential decoding avoids inaccurate compressed-video random seeking.
    def model(path):return BaseOptions(model_asset_path=str(path),delegate=BaseOptions.Delegate.CPU)
    temp=a.output.with_suffix('.tmp');a.output.parent.mkdir(parents=True,exist_ok=True)
    with temp.open('x') as f,vision.PoseLandmarker.create_from_options(vision.PoseLandmarkerOptions(base_options=model(a.pose_model),running_mode=vision.RunningMode.IMAGE,num_poses=1)) as det,vision.HandLandmarker.create_from_options(vision.HandLandmarkerOptions(base_options=model(a.hand_model),running_mode=vision.RunningMode.IMAGE,num_hands=2)) as hand:
        for i in range(a.end+1):
            ok,frame=cap.read()
            if not ok or frame.shape[:2]!=(int(stream['height']),int(stream['width'])):raise ValueError('decode mismatch')
            if i<a.start:continue
            row={k:base[i][k] for k in ('frame','source_pts_seconds','relative_seconds','shot_id','cut_before')};row.update(poses=[],hands=[],identity_status='spatial_lane_candidate_not_verified_identity')
            for j in range(5):
                c=pose_at(frame,det,mp,j,a.centers)
                if c is not None:c['track_id']=f"S{row['shot_id']:03d}-LANE{j+1:02d}";row['poses'].append(c)
            row['refined_hands'],row['missing_hand_slots']=detect_hands(frame,row,hand,mp)
            f.write(json.dumps(row,separators=(',',':'),allow_nan=False)+'\n');f.flush()
    cap.release()
    if digest(a.source)!=a.source_sha256:raise ValueError('source changed')
    os.rename(temp,a.output);print(f'PASS chunk {a.start}:{a.end}',flush=True)
if __name__=='__main__':main()
