"""Distinct affine input verification and source-bound DWPose/MediaPipe comparison."""
import argparse,hashlib,json,math,itertools
from pathlib import Path
import cv2,numpy as np
SOURCE='7d874fb1b11dab4e45e1a8327aa60fc87486dfc936a2cea4f1149db4ed5f5feb'
OLD='82ba3f3133558ed0f0b23662b21784d6a8babd0edffaa2f5914710189ba0de09'
MP='a57b4c230b18d9e5773652c7aa4c760cb52c3c6b26b1e84745e5d2972591d65b'
MODEL='94ca58fa2d6c4530b6957ac9548084ebc2fa27ed71e4e01f0b73844306ed01a6'
REF={270:[[663,232],[651,235],[598,224],[748,233],[682,298],[642,239]],660:[[244,360],[193,437],[100,538],[313,357],[316,460],[350,616]]}
def sha(p):
 with open(p,'rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def distance(a,b):return math.dist(a,b)
def consensus(ps,lim):
 ps=[p for p in ps if p is not None]
 if len(ps)<2 or any(distance(a,b)>lim for a,b in itertools.combinations(ps,2)):return None
 return np.round(np.mean(ps,0),2).tolist()
def run(source,old,mpfile,model,out):
 assert tuple(map(sha,(source,old,mpfile,model)))==(SOURCE,OLD,MP,MODEL)
 from rtmlib import RTMPose
 d,m=[json.loads(Path(q).read_text()) for q in (old,mpfile)]
 assert [r['frame'] for r in d['rows']]==[r['frame'] for r in m['rows']]
 cv2.setNumThreads(1);pose=RTMPose(onnx_model=model,model_input_size=(192,256),backend='onnxruntime',device='cpu')
 cap=cv2.VideoCapture(source);rows=[]
 for r,mr in zip(d['rows'],m['rows']):
  f=r['frame'];cap.set(1,f);ok,im=cap.read();assert ok and im.shape[:2]==(1372,1232);stage=im[220:907]
  l,t,R,b=r['boxes'][0];hx=(l+R)/2;oldhead=[q for q in r['candidates'][0]['points'][:5] if q is not None];hy=np.mean(oldhead,0)[1] if len(oldhead)>=2 else 180
  # Vary center and height, not only width (which affine aspect correction can erase).
  boxes=[[max(0,hx-155+dx),max(0,t+dt),min(1232,hx+155+dx),min(687,b+db)] for dx,dt,db in [(0,0,0),(-27,20,-10),(27,-20,12)]]
  inputs=[];candidates=[]
  for box in boxes:
   a,center,scale=pose.preprocess(stage,box)
   inputs.append(hashlib.sha256(a.tobytes()).hexdigest())
   pts,scores=pose.postprocess(pose.inference(a),center,scale)
   assert pts.shape==(1,133,2) and scores.shape==(1,133)
   pp=[np.round(v,2).tolist() if np.isfinite(v).all() and np.isfinite(s) and s>=.5 and 0<=v[0]<1232 and 0<=v[1]<687 else None for v,s in zip(pts[0],scores[0])]
   h=[q for q in pp[:5] if q is not None];valid=len(h)>=2 and distance(np.mean(h,0),[hx,hy])<=75
   candidates.append(dict(head_ok=bool(valid),points=pp))
  assert len(set(inputs))==3
  good=[c['points'] for c in candidates if c['head_ok']]
  points=[consensus([p[j] for p in good],15 if j>=17 else 25) for j in range(133)]
  chains=[]
  for pair in (((5,7,9),(6,8,10)),((11,13,15),(12,14,16))):
   if any(points[c[0]] is None for c in pair):chains.extend([[None]*3]*2);continue
   for c in sorted(pair,key=lambda c:points[c[0]][0]):
    chain=[];valid=True
    for j in c:
     valid=valid and points[j] is not None;chain.append(points[j] if valid else None)
    chains.append(chain)
  q=[v for c in mr['agreed'] for v in c[:3]];p=sum(chains,[]);cross=[]
  for j in range(0,12,3):
   valid=True
   for u,v in zip(p[j:j+3],q[j:j+3]):
    valid=valid and u is not None and v is not None and distance(u,v)<=25
    cross.append(np.round(np.mean([u,v],0),2).tolist() if valid else None)
  row=dict(frame=f,keyframe=r['keyframe'],input_hashes=inputs,boxes=boxes,valid_heads=len(good),points=points,body=p,cross=cross)
  if f in REF:
   sl=slice(0,6) if f==270 else slice(6,12)
   row['errors']={k:[round(distance(u,v),2) if u is not None else None for u,v in zip(row[k][sl],REF[f])] for k in ('body','cross')}
  rows.append(row);print(f,flush=True)
 cap.release()
 stats=dict(frames=len(rows),inferences=len(rows)*3,distinct_input_frames=sum(len(set(r['input_hashes']))==3 for r in rows),prior_identical_output_frames=sum(r['candidates'][0]['points']==r['candidates'][1]['points'] for r in d['rows']),body=sum(v is not None for r in rows for v in r['body']),cross=sum(v is not None for r in rows for v in r['cross']),feet=sum(v is not None for r in rows for v in r['points'][17:23]),hands=sum(v is not None for r in rows for v in r['points'][91:133]))
 result=dict(status='diagnostic_only_no_promotion',source_sha256=SOURCE,model_sha256=MODEL,stats=stats,rows=rows,limitations=['Distinct inputs of same model are not independent ground truth.','Head position guide and screen-chain order do not prove identity or physical laterality.','Distal candidates not ownership validated; no complete reference gate or rig promotion.'])
 Path(out).write_text(json.dumps(result,separators=(',',':')));print(json.dumps(dict(stats=stats,errors=[(r['frame'],r['errors']) for r in rows if 'errors' in r])))
if __name__=='__main__':
 p=argparse.ArgumentParser()
 for k in ('source','old','mpfile','model','out'):p.add_argument('--'+k,required=True)
 run(**vars(p.parse_args()))
