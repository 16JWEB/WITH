"""Experimental 2D M3 playback; interpolated points are not measured motion."""
import argparse, hashlib, json, subprocess
from pathlib import Path
import cv2
import numpy as np
from scipy.ndimage import gaussian_filter1d
from scipy.interpolate import PchipInterpolator
N,CUT,FPS=1236,350,30
SOURCE='7d874fb1b11dab4e45e1a8327aa60fc87486dfc936a2cea4f1149db4ed5f5feb'
EDGES=[(8,1),(1,0),(1,2),(1,3),(2,4),(3,5),(4,6),(5,7),(8,9),(8,10),(9,11),(10,12)]
def build(data):
    assert data['source_sha256']==SOURCE and data['frame_count']==N and data['cut_frame']==CUT and data['primary']=='M3'
    raw=np.full((N,13,2),np.nan)
    for f,row in enumerate(data['M3']):
        for j,p in enumerate(row):
            if p is not None:raw[f,j]=p['xy']
    observed=np.isfinite(raw[:,:,0]); trusted=observed.copy()
    for f,j in data['existing_wrist_candidates_flagged']:trusted[f,j]=False
    dense=np.zeros_like(raw); pose=np.zeros_like(raw); inferred=~trusted
    for start,end in [(0,CUT),(CUT,N)]:
        seg=raw[start:end].copy();seg[~trusted[start:end]]=np.nan
        for j in range(13):
            valid=np.flatnonzero(np.isfinite(seg[:,j,0]));assert len(valid)>=2
            x=np.clip(np.arange(end-start),valid[0],valid[-1])
            for k in range(2):dense[start:end,j,k]=gaussian_filter1d(PchipInterpolator(valid,seg[valid,j,k])(x),1.35,mode='nearest')
        d=dense[start:end];hip=d[:,8];scale=np.median(np.linalg.norm(d[:,0]-hip,axis=1));assert scale>50
        q=(d-hip[:,None,:])/scale
        if start==0:lengths=[float(np.clip(np.median(np.linalg.norm(q[:,b]-q[:,a],axis=1)),.12,1.1)) for a,b in EDGES]
        for (a,b),L in zip(EDGES,lengths):
            v=q[:,b]-q[:,a];pose[start:end,b]=pose[start:end,a]+v/np.maximum(np.linalg.norm(v,axis=1)[:,None],1e-6)*L
    assert np.isfinite(pose).all()
    err=max(float(np.max(np.abs(np.linalg.norm(pose[:,b]-pose[:,a],axis=1)-L))) for (a,b),L in zip(EDGES,lengths))
    step=np.linalg.norm(np.diff(pose,axis=0),axis=2);step[CUT-1]=0
    return pose,inferred,dict(frames=N,duration_seconds=N/FPS,observed_candidates=int(observed.sum()),usable_candidates=int(trusted.sum()),inferred_or_withheld=int(inferred.sum()),inferred_fraction=float(inferred.mean()),max_segment_length_error=err,max_same_shot_joint_step_body_units=float(step.max()),cut_frame=CUT,status='experimental_2d_playback_not_validated_3d')
def render(source,pose,inferred,out):
    cap=cv2.VideoCapture(str(source));w,h=960,540
    p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pixel_format','bgr24','-video_size',f'{w}x{h}','-framerate','30','-i','pipe:0','-i',str(source),'-map','0:v:0','-map','1:a:0','-c:v','libx264','-preset','ultrafast','-threads','2','-crf','23','-pix_fmt','yuv420p','-c:a','copy','-t','41.2','-movflags','+faststart',str(out)],stdin=subprocess.PIPE)
    count=0
    try:
        for f in range(N):
            ok,img=cap.read();assert ok
            canvas=np.full((h,w,3),(24,25,32),np.uint8);canvas[66:334,8:488]=cv2.resize(img[220:907],(480,268))
            cv2.putText(canvas,'SOURCE (M3)',(15,37),0,.8,(235,235,235),2,cv2.LINE_AA);cv2.putText(canvas,'M3 MOTION PROTOTYPE',(510,37),0,.65,(235,235,235),2,cv2.LINE_AA)
            pts=np.rint(pose[f]*140+[720,265]).astype(int)
            for a,b in EDGES:cv2.line(canvas,tuple(pts[a]),tuple(pts[b]),(57,166,246) if inferred[f,a] or inferred[f,b] else (208,228,98),9,cv2.LINE_AA)
            for j,pt in enumerate(pts):cv2.circle(canvas,tuple(pt),6,(57,166,246) if inferred[f,j] else (208,228,98),-1,cv2.LINE_AA)
            cv2.circle(canvas,tuple(pts[0]),19,(57,166,246) if inferred[f,0] else (208,228,98),2,cv2.LINE_AA)
            cv2.putText(canvas,f'{f/FPS:05.2f}s / 41.20s | frame {f:04d}',(15,380),0,.7,(235,235,235),2,cv2.LINE_AA)
            cv2.putText(canvas,f'Candidate joints: {13-int(inferred[f].sum())}/13 | Orange: inferred / withheld',(15,415),0,.53,(200,200,200),1,cv2.LINE_AA)
            cv2.putText(canvas,'2D only: depth, fingers and anatomical sides unverified.',(15,449),0,.55,(200,200,200),1,cv2.LINE_AA)
            if abs(f-CUT)<12:cv2.putText(canvas,'SOURCE CUT - not physical travel',(15,485),0,.65,(57,166,246),2,cv2.LINE_AA)
            p.stdin.write(canvas.tobytes());count+=1
    finally:cap.release();p.stdin.close();rc=p.wait()
    assert rc==0 and count==N
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--source',required=True);p.add_argument('--candidates',required=True);p.add_argument('--output',required=True);p.add_argument('--metrics',required=True);a=p.parse_args()
    assert hashlib.sha256(Path(a.source).read_bytes()).hexdigest()==SOURCE
    cv2.setNumThreads(2);pose,inf,m=build(json.loads(Path(a.candidates).read_text()));render(a.source,pose,inf,a.output);Path(a.metrics).write_text(json.dumps(m,indent=2));print(json.dumps(m))
