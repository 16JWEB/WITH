"""V2-9 independent DWPose window diagnostic; no anatomical ground truth."""
import argparse, hashlib,json,math
from pathlib import Path
import cv2,numpy as np
from rtmlib import RTMPose
SOURCE='7d874fb1b11dab4e45e1a8327aa60fc87486dfc936a2cea4f1149db4ed5f5feb'
MODEL='94ca58fa2d6c4530b6957ac9548084ebc2fa27ed71e4e01f0b73844306ed01a6'
BASE='8ecab38df11948e91bb8a7dd5e53abf26605ff199965ad3eeca73eff895ccfc7'
def sha(p):
 with open(p,'rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def run(source,model,baseline,output):
 assert (sha(source),sha(model),sha(baseline))==(SOURCE,MODEL,BASE)
 data=json.loads(Path(baseline).read_text());anchors={int(k):p for k,p in data['anchors'].items()}
 # Last eight frames visibly reviewed in source, leftmost blue performer remains target.
 windows=[(350,386),(470,494)]
 cv2.setNumThreads(1);pose=RTMPose(onnx_model=str(model),model_input_size=(192,256),backend='onnxruntime',device='cpu')
 cap=cv2.VideoCapture(str(source));rows=[]
 for start,end in windows:
  for f in range(start,end+1):
   near=min((k for k in anchors if start<=k<=end),key=lambda k:abs(k-f));ref=anchors[near]
   hx=(ref[0][0]+ref[3][0])/2;hy=(ref[0][1]+ref[3][1])/2-60
   if f>378 and f<=386:hx=302;hy=176
   cap.set(cv2.CAP_PROP_POS_FRAMES,f);ok,im=cap.read();assert ok and im.shape[:2]==(1372,1232)
   stage=im[220:907]
   boxes=[[max(0,hx-w),max(0,hy-130),min(1232,hx+w),670] for w in (125,180)]
   pts,scores=pose(stage,bboxes=boxes);assert pts.shape==(2,133,2)
   cs=[]
   for pp,ss in zip(pts,scores):
    p=[v.tolist() if s>=.5 and np.isfinite(v).all() and 0<=v[0]<1232 and 0<=v[1]<687 else None for v,s in zip(pp,ss)]
    face=[v for v in p[:5] if v is not None];good=len(face)>=2 and math.dist(np.mean(face,axis=0),[hx,hy])<=75
    cs.append(p if good else [None]*133)
   p=[[(u[0]+v[0])/2,(u[1]+v[1])/2] if u is not None and v is not None and math.dist(u,v)<= (15 if j>=17 else 25) else None for j,(u,v) in enumerate(zip(*cs))]
   chains=[]
   for pair in (((5,7,9),(6,8,10)),((11,13,15),(12,14,16))):
    chains.extend(sorted(pair,key=lambda c:p[c[0]][0] if p[c[0]] is not None else 9999) if all(p[c[0]] is not None for c in pair) else [None,None])
   body=[]
   for ch in chains:
    valid=True
    for j in ch or [None]*3:
     valid=valid and j is not None and p[j] is not None
     body.append(p[j] if valid else None)
   hands=[];feet=[]
   for k,ch in enumerate(chains[:2]):
    if ch is None or body[3*k+2] is None:continue
    ids=range(91,112) if ch[2]==9 else range(112,133);hp=[p[j] for j in ids]
    if all(v is not None for v in hp) and math.dist(hp[0],body[3*k+2])<=20:
     other=body[3*(1-k)+2]
     if other is not None and math.dist(hp[0],other)-math.dist(hp[0],body[3*k+2])>=15:hands.append(dict(side=k,points=hp,status='two_crop_wrist_consistent_ownership_unverified'))
   for k,ch in enumerate(chains[2:]):
    if ch is None or body[8+3*k] is None:continue
    toe,small,heel=(17,18,19) if ch[2]==15 else (20,21,22)
    if all(p[j] is not None for j in (toe,heel)) and max(math.dist(body[8+3*k],p[j]) for j in (toe,heel))<=70:feet.append(dict(side=k,toe=p[toe],heel=p[heel],status='two_crop_candidate'))
   rows.append(dict(frame=f,body=body,hands=hands,feet=feet,point_count=sum(v is not None for v in p),points=p))
   print(f,sum(v is not None for v in body),len(hands),len(feet),flush=True)
 cap.release()
 Path(output).write_text(json.dumps(dict(status='diagnostic_only',source_sha256=SOURCE,model_sha256=MODEL,baseline_sha256=BASE,rows=rows),separators=(',',':')))
if __name__=='__main__':
 p=argparse.ArgumentParser()
 for k in ('source','model','baseline','output'):p.add_argument('--'+k,required=True)
 a=p.parse_args();run(a.source,a.model,a.baseline,a.output)
