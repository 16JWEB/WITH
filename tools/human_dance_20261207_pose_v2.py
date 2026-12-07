"""M3 V2-1: source-bound 33-landmark pose candidates, not validated motion."""
import argparse, hashlib, json, math
from pathlib import Path
import cv2
import numpy as np
SOURCE = '7d874fb1b11dab4e45e1a8327aa60fc87486dfc936a2cea4f1149db4ed5f5feb'
N,W,H,CUT = 1236,1232,687,350
MEMBERS = ('M1','M2','M3','M4')
# MediaPipe anatomical index convention on mirrored source; physical laterality unverified.
EDGES = [(11,12),(11,13),(13,15),(12,14),(14,16),(11,23),(12,24),(23,24),(23,25),(25,27),(27,29),(29,31),(24,26),(26,28),(28,30),(30,32)]
def digest(p):
    with open(p,'rb') as f: return hashlib.file_digest(f,'sha256').hexdigest()
def shot(f): return f>=CUT
def near_anchor(track,f):
    if track[f] is not None:return track[f][:2], 'direct'
    # Short bounded head guide only, never interpolate a pose or cross the edit.
    a=next((i for i in range(f-1,max(-1,f-13),-1) if shot(i)==shot(f) and track[i] is not None),None)
    b=next((i for i in range(f+1,min(N,f+13)) if shot(i)==shot(f) and track[i] is not None),None)
    if a is None or b is None:return None,'missing'
    t=(f-a)/(b-a);return [(1-t)*track[a][j]+t*track[b][j] for j in (0,1)],'bounded_head_guide'
def roi(head):
    x,y=head
    return max(0,math.floor(x-310)),max(0,math.floor(y-200)),min(W,math.ceil(x+310)),H

def select(heads,candidates):
    if heads.get('M3') is None:return None,'missing_target_guide'
    scored=[]
    for i,c in enumerate(candidates):
        if c['blue']<.08:continue
        d=math.dist(heads['M3'],c['head'])
        if d>70:continue
        if any(h is not None and math.dist(h,c['head'])<d+18 for m,h in heads.items() if m!='M3'):continue
        scored.append((d,i))
    scored.sort()
    if not scored:return None,'no_safe_blue_candidate'
    if len(scored)>1 and scored[1][0]-scored[0][0]<20:return None,'ambiguous_blue_candidates'
    return scored[0][1],'candidate_unverified'
def valid(p):
    return p.visibility>=.55 and p.presence>=.55 and 0<=p.x<1 and 0<=p.y<1

def candidate(pose,world,crop,x0,y0):
    h,w=crop.shape[:2]
    if len(pose)!=33:return None
    def xy(i):return np.array([pose[i].x*w,pose[i].y*h])
    face=[xy(i) for i in (0,2,5,7,8) if valid(pose[i])]
    if len(face)<2:return None
    # Blue clothes checked only on torso. Black boots/gloves do not exclude limbs.
    torso=[xy(i) for i in (11,12,24,23) if valid(pose[i])]
    if len(torso)<3:return None
    mask=np.zeros((h,w),np.uint8);cv2.fillConvexPoly(mask,cv2.convexHull(np.rint(torso).astype(np.int32)),1)
    hsv=cv2.cvtColor(crop,cv2.COLOR_BGR2HSV)
    pixels=mask>0
    if pixels.sum()<100:return None
    blue=float(np.mean(((hsv[:,:,0]>=85)&(hsv[:,:,0]<=145)&(hsv[:,:,1]>=40))[pixels]))
    points=[]
    for i,p in enumerate(pose):
        if not valid(p):points.append(None);continue
        u,v=xy(i);q=world[i] if world and len(world)==33 else None
        points.append({'xy':[round(float(u+x0),2),round(float(v+y0),2)],'visibility':round(float(p.visibility),3),'presence':round(float(p.presence),3),'model_world_xyz':None if q is None else [float(q.x),float(q.y),float(q.z)]})
    return {'head':(np.mean(face,axis=0)+[x0,y0]).tolist(),'blue':blue,'points':points}

def detector(model):
    import mediapipe as mp
    options=mp.tasks.vision.PoseLandmarkerOptions(base_options=mp.tasks.BaseOptions(model_asset_path=str(model)),running_mode=mp.tasks.vision.RunningMode.IMAGE,num_poses=5,min_pose_detection_confidence=.5,min_pose_presence_confidence=.5)
    return mp,mp.tasks.vision.PoseLandmarker.create_from_options(options)
def run(source,anchors,model,output,overlay):
    if digest(source)!=SOURCE:raise ValueError('wrong source')
    a=json.loads(Path(anchors).read_text())
    if a['source_sha256']!=SOURCE or a['cut_frame']!=CUT or a['fps']!=30:raise ValueError('wrong anchors')
    tracks=a['head_candidates']
    if set(tracks)!=set(MEMBERS) or any(len(t)!=N for t in tracks.values()):raise ValueError('bad anchor tracks')
    mp,det=detector(model);cap=cv2.VideoCapture(str(source));writer=None;rows=[];reasons={}
    try:
        if overlay:
            writer=cv2.VideoWriter(str(overlay),cv2.VideoWriter_fourcc(*'mp4v'),30,(W,H+1))
            if not writer.isOpened():raise RuntimeError('overlay writer failed')
        while True:
            ok,im=cap.read()
            if not ok:break
            f=len(rows)
            if f>=N or im.shape[:2]!=(1372,W):raise ValueError('wrong frame')
            stage=im[220:907].copy();guides={m:near_anchor(tracks[m],f) for m in MEMBERS};heads={m:v[0] for m,v in guides.items()};row=None;reason='missing_target_guide'
            if heads['M3'] is not None:
                x0,y0,x1,y1=roi(heads['M3']);crop=stage[y0:y1,x0:x1];rgb=cv2.cvtColor(crop,cv2.COLOR_BGR2RGB)
                result=det.detect(mp.Image(image_format=mp.ImageFormat.SRGB,data=rgb));candidates=[]
                for i,pose in enumerate(result.pose_landmarks):
                    c=candidate(pose,result.pose_world_landmarks[i] if i<len(result.pose_world_landmarks) else None,crop,x0,y0)
                    if c is not None:candidates.append(c)
                idx,reason=select(heads,candidates)
                if idx is not None:row=dict(candidates[idx],guide=guides['M3'][1],identity_status=reason)
                if writer:cv2.rectangle(stage,(x0,y0),(x1-1,y1-1),(170,170,170),1)
            rows.append(row);reasons[reason]=reasons.get(reason,0)+1
            if writer:
                if row:
                    p=row['points']
                    for i,j in EDGES:
                        if p[i] and p[j]:cv2.line(stage,tuple(map(round,p[i]['xy'])),tuple(map(round,p[j]['xy'])),(50,220,90),2,cv2.LINE_AA)
                    for v in p:
                        if v:cv2.circle(stage,tuple(map(round,v['xy'])),3,(50,220,90),-1)
                cv2.putText(stage,f'M3 {f:04d} {reason}',(8,30),0,.7,(255,255,255),2,cv2.LINE_AA);writer.write(cv2.copyMakeBorder(stage,0,1,0,0,cv2.BORDER_CONSTANT))
            if f%100==0:print(f,flush=True)
    finally:
        cap.release();det.close()
        if writer:writer.release()
    assert len(rows)==N
    Path(output).write_text(json.dumps({'status':'model_candidates_unverified_not_game_motion','source_sha256':SOURCE,'model_sha256':digest(model),'fps':30,'cut_frame':CUT,'primary':'M3','reasons':reasons,'tracks':{'M3':rows},'limitations':['identity guides provisional; independent M1/M2/M4 inputs unchanged','model world estimates not calibrated stage depth','mirrored anatomical labels unverified','missing landmarks remain null']},separators=(',',':')))
def self_test():
    Hs={'M3':[200,100],'M1':[100,100],'M2':None,'M4':[320,100]}
    c=lambda x,b:{'head':[x,100],'blue':b}
    assert select(Hs,[c(200,0),c(204,.3),c(320,.5)])[0]==1
    assert select(Hs,[c(200,.3),c(208,.4)])[0] is None
    assert select(Hs,[c(100,.4)])[0] is None
    assert select({**Hs,'M3':None},[c(200,.5)])[0] is None
    tr=[None]*N;tr[349]=[200,100,'manual'];tr[351]=[400,100,'manual'];assert near_anchor(tr,350)[0] is None
    tr[352]=[410,110,'manual'];tr[354]=[430,130,'manual'];assert near_anchor(tr,353)[0]==[420,120]
    assert roi([10,50])==(0,0,320,H)
    print('7 selector / guide / ROI checks passed; synthetic only')
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--source');p.add_argument('--anchors');p.add_argument('--model');p.add_argument('--output');p.add_argument('--overlay');p.add_argument('--self-test',action='store_true');p.add_argument('--model-test',action='store_true');a=p.parse_args()
    if a.self_test:self_test()
    elif a.model_test:
        mp,det=detector(a.model)
        try:assert not det.detect(mp.Image(image_format=mp.ImageFormat.SRGB,data=np.zeros((256,256,3),np.uint8))).pose_landmarks
        finally:det.close()
        print('Model initialized; blank synthetic frame only')
    elif all((a.source,a.anchors,a.model,a.output)):run(a.source,a.anchors,a.model,a.output,a.overlay)
    else:p.error('source, anchors, model, output required')
