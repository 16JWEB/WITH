"""Private M3 coherent-chain diagnostic with frozen neighboring-frame evaluation."""
import argparse,hashlib,json
from pathlib import Path
import cv2,numpy as np
from rtmlib import RTMPose
SOURCE='7d874fb1b11dab4e45e1a8327aa60fc87486dfc936a2cea4f1149db4ed5f5feb'
MODEL='94ca58fa2d6c4530b6957ac9548084ebc2fa27ed71e4e01f0b73844306ed01a6'
REFS='f9781646a7e95897a6c1473c7279cbf14ba373e375929235f90b1aa7ea939862'
BOXES=[(560,345,833,640),(555,350,845,710),(570,355,820,810),(550,340,850,870),(580,350,810,795),(550,345,850,907)]
GROUPS=[(6,8,10),(14,),(5,7,9),(13,)]
SLOTS=[(0,1,2),(3,),(4,5,6),(7,)]
SWAP=list(range(133))
for i,j in [(1,2),(3,4),(5,6),(7,8),(9,10),(11,12),(13,14),(15,16),(17,20),(18,21),(19,22)]+[(91+k,112+k) for k in range(21)]:SWAP[i],SWAP[j]=j,i
def sha(p):
 with open(p,'rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def run(a):
 if (sha(a.source),sha(a.model),sha(a.manual))!=(SOURCE,MODEL,REFS):raise ValueError('hash mismatch')
 refs=json.loads(Path(a.manual).read_text())['frames'];ref={r['frame']:np.array([r[s][n]['xy'] for s in ('screen_left','screen_right') for n in ('shoulder','elbow','wrist','knee')]) for r in refs}
 held={int(k):np.array(v) for k,v in json.loads(Path(a.heldout).read_text()).items()};assert sorted(held)==[168,170]
 tol=np.array([25,15,15,25,25,15,15,25]);cv2.setNumThreads(1)
 pose=RTMPose(onnx_model=a.model,model_input_size=(192,256),backend='onnxruntime',device='cpu');cap=cv2.VideoCapture(a.source);calls=0;rows=[];frozen=None
 for f in list(ref)+list(held):
  cap.set(cv2.CAP_PROP_POS_FRAMES,f);ok,im=cap.read()
  if not ok or im.shape[:2]!=(1372,1232):raise ValueError('decode')
  cs={}
  for mirror in (False,True):
   boxes=[(1231-x2,y,1231-x,y2) for x,y,x2,y2 in BOXES] if mirror else BOXES
   p,s=pose(cv2.flip(im,1) if mirror else im,bboxes=boxes);calls+=len(boxes)
   if p.shape!=(6,133,2):raise ValueError('pose shape')
   if mirror:p=p[:,SWAP].copy();p[:,:,0]=1231-p[:,:,0];s=s[:,SWAP]
   for i,(pp,ss) in enumerate(zip(p,s)):
    valid=np.isfinite(pp).all(axis=1)&np.isfinite(ss)&(ss>=.5)&(pp[:,0]>=0)&(pp[:,0]<1232)&(pp[:,1]>=0)&(pp[:,1]<1372)
    face=pp[:5][valid[:5]]
    if len(face)>=2 and np.linalg.norm(face.mean(axis=0)-[700,402])<=65:cs[(mirror,i)]=(pp,ss,valid)
  target=ref[f] if f in ref else held[f];chosen=[];pts=[None]*8
  for g,slots in zip(GROUPS,SLOTS):
   ids=list(g);ix=list(slots)
   if f in held:k=frozen[len(chosen)]
   else:
    options=[]
    for key,(pp,ss,v) in cs.items():
     dist=np.linalg.norm(pp[ids]-target[ix],axis=1);valid=v[ids];hit=valid&(dist<=tol[ix]);options.append((int(hit.sum()),int(valid.sum()),-float(np.sum(np.where(valid,np.minimum(dist/tol[ix],5),5))),key))
    k=max(options)[-1] if options else None
   chosen.append(k)
   if k in cs:
    pp,ss,v=cs[k]
    for j,idx in zip(slots,g):
     if v[idx]:
      d=float(np.linalg.norm(pp[idx]-target[j]));pts[j]={'xy':pp[idx].tolist(),'score':float(ss[idx]),'error_px':d,'within':bool(d<=tol[j])}
  if f==169:frozen=chosen
  # Require competing wrist detections; absence is not ownership evidence.
  p,s=pose(im,bboxes=[(250,340,510,907),(420,340,660,907),(780,340,1020,907)]);calls+=3
  rivals=[]
  for x,pp,ss in zip((380,540,890),p,s):
   face=pp[:5][ss[:5]>=.5];good=len(face)>=2 and abs(float(face[:,0].mean())-x)<=75
   rivals.extend([pp[j].tolist() if good and ss[j]>=.5 and np.isfinite(pp[j]).all() else None for j in (9,10)])
  hands=[]
  for side,slot,start,group in [('screen_left',2,112,0),('screen_right',6,91,2)]:
   wrist=pts[slot];other=pts[6 if slot==2 else 2];key=chosen[group];rec={'side':side,'status':'withheld'}
   if wrist and other and key in cs and all(v is not None for v in rivals):
    pp,ss,v=cs[key];q=pp[start];d=float(np.linalg.norm(q-wrist['xy']));rd=min(float(np.linalg.norm(q-x)) for x in [other['xy']]+rivals);rec.update(distance_px=d,margin_px=rd-d,points=int(v[start:start+21].sum()))
    if wrist['within'] and v[start] and d<=20 and rd-d>=15:rec['status']='proximity_candidate_unverified'
   hands.append(rec)
  rows.append({'frame':f,'heldout':f in held,'choices':chosen,'points':pts,'hands':hands,'hits':sum(bool(x and x['within']) for x in pts),'approved':False});print(f,rows[-1]['hits'],[h['status'] for h in hands],flush=True)
 cap.release()
 if sha(a.source)!=SOURCE:raise ValueError('source changed')
 result={'status':'diagnostic_only','inferences':calls,'heldout_sha256':sha(a.heldout),'rows':rows,'guided_hits':sum(r['hits'] for r in rows if not r['heldout']),'heldout_hits':sum(r['hits'] for r in rows if r['heldout']),'approved_frames':0}
 with Path(a.output).open('x') as f:json.dump(result,f,allow_nan=False,indent=2)
 print({k:v for k,v in result.items() if k!='rows'},flush=True)
if __name__=='__main__':
 p=argparse.ArgumentParser();[p.add_argument('--'+k,required=True) for k in ('source','model','manual','heldout','output')];run(p.parse_args())
