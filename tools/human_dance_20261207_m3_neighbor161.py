"""Private neighbor-conditioned M3 arm diagnostic; no promotion or media upload."""
import argparse, hashlib, json
from pathlib import Path
import cv2,numpy as np
from rtmlib import RTMPose
SOURCE='7d874fb1b11dab4e45e1a8327aa60fc87486dfc936a2cea4f1149db4ed5f5feb'
MODEL='94ca58fa2d6c4530b6957ac9548084ebc2fa27ed71e4e01f0b73844306ed01a6'
PRIOR='de24a355508bb9f7c63481170f36b7705ea49e448bf079756a2adfa809cb44db'
REFS='f9781646a7e95897a6c1473c7279cbf14ba373e375929235f90b1aa7ea939862'
def sha(p):
 with open(p,'rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def run(a):
 if tuple(map(sha,(a.source,a.model,a.prior,a.manual)))!=(SOURCE,MODEL,PRIOR,REFS):raise ValueError('hash mismatch')
 prior={r['frame']:r for r in json.loads(Path(a.prior).read_text())['rows']};predict=np.mean([[v['xy'] for v in prior[f]['points'][:3]] for f in (160,162)],axis=0)
 # Choose candidate on continuity with adjacent frames, not frame 161 annotation.
 boxes=[(x,340,x+w,b) for x,w in [(540,310),(560,275),(575,250),(550,300)] for b in (640,710,810,907)]
 cv2.setNumThreads(1);pose=RTMPose(onnx_model=a.model,model_input_size=(192,256),backend='onnxruntime',device='cpu');cap=cv2.VideoCapture(a.source);cap.set(cv2.CAP_PROP_POS_FRAMES,161);ok,im=cap.read();cap.release()
 if not ok or im.shape[:2]!=(1372,1232):raise ValueError('decode')
 lab=cv2.cvtColor(im,cv2.COLOR_BGR2LAB);lab[:,:,0]=cv2.createCLAHE(2.,(8,8)).apply(lab[:,:,0]);enh=cv2.cvtColor(lab,cv2.COLOR_LAB2BGR)
 cs=[];calls=0
 for variant,img in enumerate((im,enh)):
  p,s=pose(img,bboxes=boxes);calls+=len(boxes)
  for i,(pp,ss) in enumerate(zip(p,s)):
   valid=np.isfinite(pp).all(axis=1)&np.isfinite(ss)&(ss>=.5);face=pp[:5][valid[:5]];ids=[6,8,10]
   if len(face)<2 or np.linalg.norm(face.mean(axis=0)-[700,402])>65 or not valid[ids].all():continue
   q=pp[ids];d=np.linalg.norm(q-predict,axis=1)
   if np.max(d)>35 or not q[1,0]<min(q[0,0],q[2,0]):continue
   cs.append((float(np.mean(d)),variant,i,pp,ss,valid))
 cs.sort(key=lambda t:t[:3]);best=cs[0] if cs else None
 result={'status':'diagnostic_only','frame':161,'prediction_from':[160,162],'candidate_count':len(cs),'inferences':calls,'approved':False}
 if best:
  loss,variant,i,p,s,v=best;q=p[[6,8,10]];support=sum(1 for c in cs if c[2]!=i and np.max(np.linalg.norm(c[3][[6,8,10]]-q,axis=1))<=12)
  # Only now read frame 161 manual coordinates to score selected chain.
  ref=next(r for r in json.loads(Path(a.manual).read_text())['frames'] if r['frame']==161)['screen_left'];names=('shoulder','elbow','wrist');err=[float(np.linalg.norm(q[k]-ref[n]['xy'])) for k,n in enumerate(names)]
  result.update(choice=[variant,i],chain=q.tolist(),errors_px=dict(zip(names,err)),hits=sum(e<=ref[n]['tolerance_px'] for n,e in zip(names,err)),corroborating_crops=support,mean_neighbor_distance_px=loss)
  # Rival wrists must all have support from at least two crops; retain all plausible rival positions.
  rivals=[];missing=[]
  for member,x in [('M1',380),('M2',540),('M4',890)]:
   bs=[(x-w,340,x+w,bot) for w in (100,130,160) for bot in (710,907)];pp,ss=pose(im,bboxes=bs);calls+=len(bs)
   for j in (9,10):
    pts=[]
    for k,(a1,b1) in enumerate(zip(pp,ss)):
     face=a1[:5][b1[:5]>=.5]
     if len(face)>=2 and np.linalg.norm(face.mean(axis=0)-[x,402])<=75 and b1[j]>=.5 and np.isfinite(a1[j]).all():pts.append(a1[j])
    pairs=[(u,w) for k,u in enumerate(pts) for w in pts[k+1:] if np.linalg.norm(u-w)<=15]
    if not pairs:missing.append([member,j])
    rivals.extend([t.tolist() for t in pts])
  other=prior[161]['points'][6]['xy'];rivals.append(other);hand=p[112];distance=float(np.linalg.norm(hand-q[2]));margin=min(float(np.linalg.norm(hand-r)) for r in rivals)-distance
  result['hand']={'status':'proximity_candidate_unverified' if not missing and v[112] and distance<=20 and margin>=15 else 'withheld','missing_rival_slots':missing,'wrist_distance_px':distance,'rival_margin_px':margin,'detected_points':int(v[112:133].sum()),'root_valid':bool(v[112])}
 result['inferences']=calls
 if sha(a.source)!=SOURCE:raise ValueError('source changed')
 with Path(a.output).open('x') as f:json.dump(result,f,allow_nan=False,indent=2)
 print(json.dumps(result,indent=2),flush=True)
if __name__=='__main__':
 p=argparse.ArgumentParser();[p.add_argument('--'+k,required=True) for k in ('source','model','prior','manual','output')];run(p.parse_args())
