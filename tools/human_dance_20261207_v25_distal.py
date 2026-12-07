"""V2-5: two-crop agreement and competitor wrist diagnostic, no release."""
import cv2,numpy as np,mediapipe as mp,json,math,hashlib,sys
from pathlib import Path
S='7d874fb1b11dab4e45e1a8327aa60fc87486dfc936a2cea4f1149db4ed5f5feb';P='4eaa5eb7a98365221087693fcc286334cf0858e2eb6e15b506aa4a7ecdcec4ad';H='fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1'
KEYS={0:696,270:695,350:314,480:300,660:260,1043:417}
REF={270:[[663,232],[651,235],[598,224],[748,233],[682,298],[642,239]],660:[[244,360],[193,437],[100,538],[313,357],[316,460],[350,616]]}
CH=[(11,13,15),(12,14,16),(23,25,27,29,31),(24,26,28,30,32)]
def sha(p):
 with open(p,'rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def image(a):return mp.Image(image_format=mp.ImageFormat.SRGB,data=cv2.cvtColor(a,cv2.COLOR_BGR2RGB))
def detect(det,a,x):
 out=[]
 for p in det.detect(image(a)).pose_landmarks:
  pts=[[round(q.x*a.shape[1]+x,2),round(q.y*687,2)] if q.visibility>=.55 and q.presence>=.55 and 0<=q.x<1 and 0<=q.y<1 else None for q in p]
  face=[pts[j] for j in (0,2,5,7,8) if pts[j] is not None]
  if len(face)>=2:out.append((np.mean(face,axis=0).tolist(),pts))
 return out
def choose(rows,hx):
 cs=sorted((abs(h[0]-hx),i) for i,(h,p) in enumerate(rows) if abs(h[0]-hx)<=70 and 50<=h[1]<=280)
 return cs[0][1] if cs and (len(cs)==1 or cs[1][0]-cs[0][0]>=20) else None
def chains(p):
 out=[]
 for pair in (CH[:2],CH[2:]):
  if any(p[c[0]] is None for c in pair):out.extend([[None]*len(c) for c in pair]);continue
  out.extend([[p[j] for j in c] for c in sorted(pair,key=lambda c:p[c[0]][0])])
 return out
def agree(a,b):
 out=[]
 for ac,bc in zip(a,b):
  c=[];ok=True
  for u,v in zip(ac,bc):
   ok=ok and u is not None and v is not None and math.dist(u,v)<=30
   c.append([round((u[0]+v[0])/2,2),round((u[1]+v[1])/2,2)] if ok else None)
  out.append(c)
 return out
def hands_for(hands,wrists,others):
 if any(w is None for w in wrists) or len(others)<2:return []
 competitors=[p for pair in others for p in pair];out=[]
 for side,w in enumerate(wrists):
  ds=sorted((math.dist(w,p[0]),i) for i,p in enumerate(hands))
  if not ds:continue
  d,i=ds[0];p=hands[i]
  if d<=25 and all(math.dist(o,p[0])-d>=15 for o in [wrists[1-side]]+competitors) and (len(ds)==1 or ds[1][0]-d>=15):out.append(dict(side=side,distance_px=round(d,2),points=p,status='candidate_only'))
 return out
def run(source,pose,hand,output,overlay,mode="full"):
 assert mode in ("full","narrow")
 assert (sha(source),sha(pose),sha(hand))==(S,P,H)
 cv2.setNumThreads(1);wanted={f:k for k in KEYS for f in range(max(0,k-2),k+3) if (f<350)==(k<350)};cap=cv2.VideoCapture(source);rows=[];panels=[]
 po=mp.tasks.vision.PoseLandmarkerOptions(base_options=mp.tasks.BaseOptions(model_asset_path=pose),running_mode=mp.tasks.vision.RunningMode.IMAGE,num_poses=8)
 ho=mp.tasks.vision.HandLandmarkerOptions(base_options=mp.tasks.BaseOptions(model_asset_path=hand),running_mode=mp.tasks.vision.RunningMode.IMAGE,num_hands=8)
 with mp.tasks.vision.PoseLandmarker.create_from_options(po) as pd,mp.tasks.vision.HandLandmarker.create_from_options(ho) as hd:
  for f,k in sorted(wanted.items()):
   cap.set(cv2.CAP_PROP_POS_FRAMES,f);ok,im=cap.read();assert ok and im.shape[:2]==(1372,1232)
   hx=KEYS[k];stage=im[220:907];x=max(0,hx-340);X=min(1232,hx+340);crop=stage[:,x:X]
   full=detect(pd,stage,0);roi=detect(pd,crop,x);fi=choose(full,hx);ri=choose(roi,hx);empty=[[None]*len(c) for c in CH]
   raw=chains(roi[ri][1]) if ri is not None else empty
   nx=max(0,hx-235);nX=min(1232,hx+235)
   check=full if mode=='full' else detect(pd,stage[:,nx:nX],nx)
   ci=choose(check,hx)
   agreed=agree(chains(check[ci][1]),raw) if ci is not None and ri is not None and math.dist(check[ci][0],roi[ri][0])<=30 else empty
   other=[[p[15],p[16]] for i,(h,p) in enumerate(full) if i!=fi and p[15] is not None and p[16] is not None] if fi is not None and ri is not None and math.dist(full[fi][0],roi[ri][0])<=30 else []
   hp=[]
   for h in hd.detect(image(crop)).hand_landmarks:
    pts=[[round(q.x*(X-x)+x,2),round(q.y*687,2)] for q in h]
    if all(0<=p[0]<1232 and 0<=p[1]<687 for p in pts):hp.append(pts)
   row=dict(frame=f,keyframe=k,roi=raw,agreed=agreed,competitors=len(other),detected_hands=len(hp),hands=hands_for(hp,[agreed[0][2],agreed[1][2]],other))
   if f in REF:
    pp=sum([c[:3] for c in (agreed[:2] if f==270 else agreed[2:])],[]);row['errors']=[None if p is None else round(math.dist(p,r),2) for p,r in zip(pp,REF[f])];row['pass']=all(e is not None and e<=35 for e in row['errors'])
   rows.append(row)
   if f==k:
    tiles=[]
    for cc,label in [(raw,'ROI model'),(agreed,'Two-crop agreement')]:
     a=stage.copy()
     for ch in cc:
      for p,q in zip(ch,ch[1:]):
       if p is not None and q is not None:cv2.line(a,tuple(map(round,p)),tuple(map(round,q)),(45,220,90),3)
      for p in ch:
       if p is not None:cv2.circle(a,tuple(map(round,p)),4,(0,220,255),-1)
     t=cv2.resize(a[:,x:X],(340,360));cv2.putText(t,f'{f} {label}',(6,23),0,.58,(255,255,255),2);tiles.append(t)
    panels.append(np.hstack(tiles))
   print(f,flush=True)
 cap.release();assert len(rows)==len(wanted)
 jumps=[];pairs=0
 for a,b in zip(rows,rows[1:]):
  if b['frame']!=a['frame']+1 or b['keyframe']!=a['keyframe']:continue
  for ci,(ca,cb) in enumerate(zip(a['agreed'],b['agreed'])):
   for j,(u,v) in enumerate(zip(ca,cb)):
    if u is not None and v is not None:
     pairs+=1
     if math.dist(u,v)>45:jumps.append([b['frame'],ci,j,round(math.dist(u,v),2)])
 stats=dict(pose_inferences=(2 if mode=="full" else 3)*len(rows),hand_inferences=len(rows),frames=len(rows),roi_points=sum(p is not None for r in rows for c in r['roi'] for p in c),agreed_points=sum(p is not None for r in rows for c in r['agreed'] for p in c),foot_heel_toe_points=sum(p is not None for r in rows for c in r['agreed'][2:] for p in c[3:]),detected_hands=sum(r['detected_hands'] for r in rows),associated_hands=sum(len(r['hands']) for r in rows),adjacent_pairs=pairs,flagged_jumps=len(jumps))
 out=dict(status='diagnostic_only_no_release',mode=mode,source_sha256=S,pose_sha256=P,hand_sha256=H,stats=stats,rows=rows,jumps=jumps,limitations=['Same model in two crops can share errors; coarse head guides not validated identity.','References used only for scoring, approximate prior manual annotations.','Competitor detection incomplete; no confirmed hand identity, anatomical side, finger rotations or occluded geometry.','No smoothing across gaps or cut, no retarget or playback.'])
 Path(output).write_text(json.dumps(out,separators=(',',':')));assert cv2.imwrite(overlay,np.vstack(panels));print(json.dumps(dict(stats=stats,heldout=[{k:r[k] for k in ('frame','errors','pass')} for r in rows if 'errors' in r],jumps=jumps),indent=2))
if __name__=='__main__':run(*sys.argv[1:])
