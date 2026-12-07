"""Real-source multi-crop diagnostic; no game motion release."""
import argparse,json,math
from pathlib import Path
import cv2,numpy as np
import human_dance_20261207_pose_v2 as v
REF={270:[[[663,232],[651,235],[598,224]],[[748,233],[682,298],[642,239]]],660:[[[244,360],[193,437],[100,538]],[[313,357],[316,460],[350,616]]]}
FRAMES=[0,264,267,270,273,276,349,350,654,657,660,663,666]
def extract(mp,det,stage,head,half):
 x,y=head;x0=max(0,int(x-half));x1=min(v.W,int(x+half));y0=max(0,int(y-200));crop=stage[y0:v.H,x0:x1]
 res=det.detect(mp.Image(image_format=mp.ImageFormat.SRGB,data=cv2.cvtColor(crop,cv2.COLOR_BGR2RGB)));cand=[]
 for i,p in enumerate(res.pose_landmarks):
  c=v.candidate(p,res.pose_world_landmarks[i] if i<len(res.pose_world_landmarks) else None,crop,x0,y0)
  if c is not None:cand.append(c)
 idx,_=v.select({'M3':head},cand);return cand[idx]['points'] if idx is not None else [None]*33

def consensus(cands):
 out=[];spread=[]
 for j in range(33):
  ps=[c[j] for c in cands if c[j]]
  if len(ps)<2:out.append(None);spread.append(None);continue
  d=max(math.dist(a['xy'],b['xy']) for a in ps for b in ps);spread.append(round(d,2));out.append({'xy':np.mean([p['xy'] for p in ps],axis=0).round(2).tolist()} if d<=30 else None)
 return out,spread

def compare(pts,f):
 chains=[(11,13,15),(12,14,16)] if f==270 else [(23,25,27),(24,26,28)]
 es=[]
 for cs in [chains,chains[::-1]]:
  e=[None if pts[j] is None else round(math.dist(pts[j]['xy'],xy),2) for ch,ref in zip(cs,REF[f]) for j,xy in zip(ch,ref)];es.append(e)
 return min(es,key=lambda e:sum(200 if x is None else x for x in e))

def draw(stage,pts,color):
 im=stage.copy()
 for i,j in v.EDGES:
  if pts[i] and pts[j]:cv2.line(im,tuple(map(round,pts[i]['xy'])),tuple(map(round,pts[j]['xy'])),color,3,cv2.LINE_AA)
 for p in pts:
  if p:cv2.circle(im,tuple(map(round,p['xy'])),4,color,-1)
 return im

def run(source,base,model,output,overlay):
 assert v.digest(source)==v.SOURCE
 b=json.loads(Path(base).read_text());assert b['source_sha256']==v.SOURCE and len(b['M3'])==v.N
 cv2.setNumThreads(1);mp,det=v.detector(model);cap=cv2.VideoCapture(str(source));rows=[];panels=[]
 try:
  for f in FRAMES:
   cap.set(cv2.CAP_PROP_POS_FRAMES,f);ok,im=cap.read();assert ok and im.shape[:2]==(1372,v.W)
   stage=im[220:907];head=b['M3'][f][0]
   if head is None:rows.append({'frame':f,'status':'missing_head_guide'});continue
   head=head['xy'];cs=[extract(mp,det,stage,head,h) for h in (310,235,390)];pts,sp=consensus(cs)
   row={'frame':f,'accepted_crops':sum(any(p is not None for p in c) for c in cs),'baseline_points':sum(p is not None for p in cs[0]),'agreement_points':sum(p is not None for p in pts),'disagreed_points':sum(s is not None and s>30 for s in sp),'max_spread_px':max((s for s in sp if s is not None),default=None)}
   if f in REF:
    row['baseline_error_px']=compare(cs[0],f);row['consensus_error_px']=compare(pts,f);row['release_gate']=all(e is not None and e<=35 for e in row['consensus_error_px'])
    manual=stage.copy()
    for ch in REF[f]:
     for p,q in zip(ch,ch[1:]):cv2.line(manual,tuple(p),tuple(q),(30,100,255),4,cv2.LINE_AA)
     for p in ch:cv2.circle(manual,tuple(p),5,(30,100,255),-1)
    x0,x1=max(0,int(head[0]-240)),min(v.W,int(head[0]+240));imgs=[]
    for img,label in [(draw(stage,cs[0],(60,210,80)),'Original model'),(draw(stage,pts,(0,200,255)),'Multi-crop agreement'),(manual,'Manual review reference')]:
     tile=cv2.resize(img[:,x0:x1],(350,500));cv2.putText(tile,label,(8,28),0,.55,(255,255,255),2,cv2.LINE_AA);imgs.append(tile)
    panels.append(np.hstack(imgs))
   rows.append(row);print(json.dumps(row),flush=True)
 finally:cap.release();det.close()
 data={'status':'diagnostic_only_not_release','source_sha256':v.SOURCE,'model_sha256':v.digest(model),'baseline_sha256':v.digest(base),'frames':rows,'manual_references':REF,'limitations':['M3 guide provisional; competing member guides absent','Blue torso filter not a guarantee of limb association','Approximate screen-space references, not independent ground truth; both chain permutations compared','Consensus rejects divergence but shared model errors can remain','No full-video inference, anatomical side verification, retargeting or game release']}
 Path(output).write_text(json.dumps(data,indent=2));assert cv2.imwrite(str(overlay),np.vstack(panels))
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--source',required=True);p.add_argument('--baseline',required=True);p.add_argument('--model',required=True);p.add_argument('--output',required=True);p.add_argument('--overlay',required=True);a=p.parse_args();run(a.source,a.baseline,a.model,a.output,a.overlay)
