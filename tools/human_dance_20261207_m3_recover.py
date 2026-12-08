"""Private M3 withheld-frame re-inference. No automatic pose promotion."""
import argparse, hashlib, json
from pathlib import Path
import cv2,numpy as np
from rtmlib import RTMPose
SOURCE='7d874fb1b11dab4e45e1a8327aa60fc87486dfc936a2cea4f1149db4ed5f5feb'
MODEL='94ca58fa2d6c4530b6957ac9548084ebc2fa27ed71e4e01f0b73844306ed01a6'
FRAMES=[122,127,129,143,160,161,162,169]
# Approximate head ROIs from reviewed source, not landmark ground truth.
SEEDS=[390,560,720,890]
def sha(p):
 with open(p,'rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def run(source,model,output):
 if (sha(source),sha(model))!=(SOURCE,MODEL):raise ValueError('input hash mismatch')
 cv2.setNumThreads(1);pose=RTMPose(onnx_model=str(model),model_input_size=(192,256),backend='onnxruntime',device='cpu')
 cap=cv2.VideoCapture(str(source));rows=[];calls=0
 for frame in FRAMES:
  cap.set(cv2.CAP_PROP_POS_FRAMES,frame);ok,im=cap.read()
  if not ok or im.shape[:2]!=(1372,1232):raise ValueError('decode mismatch')
  stage=im[220:907];boxes=[[x-w,45,x+w,665] for x in SEEDS for w in (100,145,185)]
  p,s=pose(stage,bboxes=boxes);calls+=len(boxes)
  if p.shape!=(12,133,2):raise ValueError('model shape')
  p[:,:,1]+=220
  valid=np.isfinite(p).all(axis=2)&np.isfinite(s)&(s>=.5)&(p[:,:,0]>=0)&(p[:,:,0]<1232)&(p[:,:,1]>=220)&(p[:,:,1]<907)
  tracks=[]
  for k,x in enumerate(SEEDS):
   good=[]
   for i in range(k*3,k*3+3):
    face=p[i,:5][valid[i,:5]]
    if len(face)>=2 and np.linalg.norm(face.mean(axis=0)-[x,402])<=60:good.append(i)
   pts=[]
   for j in range(133):
    ids=[i for i in good if valid[i,j]];pairs=[(float(np.linalg.norm(p[a,j]-p[b,j])),a,b) for ai,a in enumerate(ids) for b in ids[ai+1:]]
    if not pairs:pts.append(None);continue
    d,a,b=min(pairs)
    if d>(25 if j<17 else 15):pts.append(None);continue
    pts.append({'xy':((p[a,j]+p[b,j])/2).tolist(),'score_min':float(min(s[a,j],s[b,j])),'delta_px':d,'crop_pair':[a%3,b%3]})
   tracks.append(pts)
  target=tracks[2];hands=[]
  for wrist,elbow,start in [(9,7,91),(10,8,112)]:
   q=target[start];w=target[wrist];e=target[elbow]
   rivals=[t[j] for k,t in enumerate(tracks) for j in (9,10) if (k,j)!=(2,wrist)]
   if q is None or w is None or e is None or any(r is None for r in rivals):continue
   d=float(np.linalg.norm(np.array(q['xy'])-w['xy']));rival=min(float(np.linalg.norm(np.array(q['xy'])-r['xy'])) for r in rivals)
   # Adapt Lab's ambiguity rejection: both absolute distance and rival margin.
   if d<=20 and rival-d>=15:hands.append({'wrist':wrist,'distance_px':d,'margin_px':rival-d,'points':sum(v is not None for v in target[start:start+21])})
  row={'frame':frame,'members':dict(zip(['M1','M2','M3','M4'],tracks)),'body':sum(v is not None for v in target[:17]),'arms':sum(target[i] is not None for i in (5,6,7,8,9,10)),'hand_points':sum(v is not None for v in target[91:133]),'hand_owner_candidates':hands,'status':'diagnostic_only'};rows.append(row)
  print(frame,row['body'],row['arms'],row['hand_points'],len(hands),flush=True)
 cap.release()
 if sha(source)!=SOURCE:raise ValueError('source changed')
 with Path(output).open('x') as f:json.dump({'status':'diagnostic_only','inferences':calls,'rows':rows},f,allow_nan=False)
if __name__=='__main__':
 a=argparse.ArgumentParser();a.add_argument('--source',required=True);a.add_argument('--model',required=True);a.add_argument('--output',required=True);v=a.parse_args();run(v.source,v.model,v.output)
