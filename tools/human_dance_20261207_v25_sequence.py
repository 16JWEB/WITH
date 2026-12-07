import argparse, hashlib, json, math
from pathlib import Path
import cv2, numpy as np, mediapipe as mp
SOURCE='7d874fb1b11dab4e45e1a8327aa60fc87486dfc936a2cea4f1149db4ed5f5feb'
POSE='4eaa5eb7a98365221087693fcc286334cf0858e2eb6e15b506aa4a7ecdcec4ad'; HAND='fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1'
K={0:([[650,205],[598,265],[642,280],[748,205],[791,260],[747,280],[671,327],[647,426],[600,555],[731,328],[749,425],[786,552]],[6,8,9,11]),270:([[663,232],[651,235],[598,224],[748,233],[682,298],[642,239],[678,365],[642,469],[578,610],[729,366],[735,471],[782,606]],[1,4,6,9,8,11]),350:([[251.95,213.07],[201.27,272.4],[254.57,307.85],[346.98,204.79],[399.15,258.88],[358.5,303.7],[276.76,348.34],[247.99,468.72],[208.36,574.75],[339.09,347.91],[367.28,464.17],[398.53,568.19]],[]),480:([[248,197],[201,248],[204,306],[350,185],[411,139],[475,86],[280,328],[284,434],[287,556],[330,328],[323,428],[323,559]],[6,8,9]),660:([[235,225],[235,300],[252,257],[320,218],[316,270],[278,220],[244,360],[193,437],[100,538],[313,357],[316,460],[350,616]],[6,8,9]),1043:([[386,222],[356,290],[387,245],[449,229],[435,307],[383,303],[355,348],[365,466],[365,613],[413,349],[409,455],[417,612]],[6,9])}
N=1236; W=1232;H=687;CUT=350;R=4
HE=[(0,1),(1,2),(2,3),(3,4),(0,5),(5,6),(6,7),(7,8),(5,9),(9,10),(10,11),(11,12),(9,13),(13,14),(14,15),(15,16),(13,17),(0,17),(17,18),(18,19),(19,20)]
def digest(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def inside(p):return p is not None and len(p)==2 and all(math.isfinite(x) for x in p) and 0<=p[0]<W and 0<=p[1]<H
def shot(f):return f>=CUT
def flow(gray,f,g,p):
 q=np.array(p,np.float32); start=q.copy();d=1 if g>f else -1
 for i in range(f,g,d):
  a=(q+np.array([(x,y) for x in (-6,0,6) for y in (-6,0,6)],np.float32)).reshape(-1,1,2)
  cfg=dict(winSize=(25,25),maxLevel=2,criteria=(cv2.TERM_CRITERIA_EPS|cv2.TERM_CRITERIA_COUNT,25,.02))
  b,s,e=cv2.calcOpticalFlowPyrLK(gray[i],gray[i+d],a,None,**cfg)
  if b is None:return None
  back,s2,_=cv2.calcOpticalFlowPyrLK(gray[i+d],gray[i],b,None,**cfg)
  if back is None:return None
  v=(b-a).reshape(-1,2);ok=(s.ravel()>0)&(s2.ravel()>0)&(e.ravel()<20)&(np.linalg.norm((back-a).reshape(-1,2),axis=1)<1.4)&(np.linalg.norm(v,axis=1)<35)
  if ok.sum()<5:return None
  med=np.median(v[ok],axis=0);ok &= np.linalg.norm(v-med,axis=1)<=4
  if ok.sum()<5:return None
  q+=np.median(v[ok],axis=0)
  if not inside(q) or np.linalg.norm(q-start)>95:return None
 return q.tolist()
def run(source,pose,hand,output,overlay):
 assert digest(source)==SOURCE and digest(pose)==POSE and digest(hand)==HAND
 cv2.setNumThreads(1); needed={g for f in K for g in range(max(0,f-R),min(N,f+R+1)) if shot(g)==shot(f)}
 cap=cv2.VideoCapture(source);frames={};n=0
 while True:
  ok,im=cap.read()
  if not ok:break
  assert im.shape[:2]==(1372,W)
  if n in needed:frames[n]=im[220:907].copy()
  n+=1
 cap.release();assert n==N and set(frames)==needed
 gray={f:cv2.cvtColor(im,cv2.COLOR_BGR2GRAY) for f,im in frames.items()}
 po=mp.tasks.vision.PoseLandmarkerOptions(base_options=mp.tasks.BaseOptions(model_asset_path=pose),running_mode=mp.tasks.vision.RunningMode.IMAGE,num_poses=5)
 ho=mp.tasks.vision.HandLandmarkerOptions(base_options=mp.tasks.BaseOptions(model_asset_path=hand),running_mode=mp.tasks.vision.RunningMode.IMAGE,num_hands=5,min_hand_detection_confidence=.35,min_hand_presence_confidence=.35)
 rows=[];panels=[];img=lambda c:mp.Image(image_format=mp.ImageFormat.SRGB,data=cv2.cvtColor(c,cv2.COLOR_BGR2RGB))
 with mp.tasks.vision.PoseLandmarker.create_from_options(po) as pd,mp.tasks.vision.HandLandmarker.create_from_options(ho) as hd:
  for f,(ref,unc) in K.items():
   x0=max(0,int(min(p[0] for p in ref)-120));x1=min(W,int(max(p[0] for p in ref)+120));prev=None
   for g in sorted(k for k in needed if abs(k-f)<=R and shot(k)==shot(f)):
    im=frames[g];crop=im[:,x0:x1];cw=x1-x0
    guide=[None if j in unc else flow(gray,f,g,p) for j,p in enumerate(ref)]
    res=pd.detect(img(crop));cand=[];wrists=[]
    for i,p in enumerate(res.pose_landmarks):
     xy=lambda j:[p[j].x*cw+x0,p[j].y*H]
     good=lambda j:p[j].visibility>=.55 and p[j].presence>=.55 and inside(xy(j))
     chains=sorted([(11,13,15),(12,14,16)],key=lambda c:xy(c[0])[0])+sorted([(23,25,27),(24,26,28)],key=lambda c:xy(c[0])[0]);pts=[xy(j) if good(j) else None for ch in chains for j in ch]
     for k,ch in enumerate(chains[:2]):
      if good(ch[2]):wrists.append((i,k,xy(ch[2])))
     if all(guide[j] is not None and pts[j] is not None for j in (0,3)):
      d=max(math.dist(guide[j],pts[j]) for j in (0,3))
      if d<=35:cand.append((d,i,pts,chains,p))
    cand.sort(key=lambda a:a[0]);sel=cand[0] if cand and (len(cand)==1 or cand[1][0]-cand[0][0]>=12) else None
    raw=sel[2] if sel else [None]*12;out=[];kind=[]
    for j,(p,q) in enumerate(zip(raw,guide)):
     if g==f and f==350:out.append(ref[j]);kind.append('preserved_control');continue
     if q is None:out.append(None);kind.append('unverified');continue
     if p is not None and math.dist(p,q)<=18 and g!=f:out.append(p);kind.append('guide_agreement')
     else:out.append(q);kind.append('manual_seed' if g==f else 'short_flow')
    # Reject discontinuous additions; preserve anchors. Never assume depth from pixel length.
    if prev is not None and g!=f:
     for j,p in enumerate(out):
      if p is not None and prev[j] is not None and math.dist(p,prev[j])>48:out[j]=None;kind[j]='jump_rejected'
    prev=out
    feet=[];hands=[]
    if sel:
     _,owner,_,chains,p=sel
     for k,ch in enumerate(chains[2:]):
      ankle=out[8+3*k];idx=ch[2];heel=29 if idx==27 else 30;toe=31 if idx==27 else 32
      if ankle is None or raw[8+3*k] is None or math.dist(ankle,raw[8+3*k])>18:continue
      def xy(j):return [p[j].x*cw+x0,p[j].y*H]
      if all(p[j].visibility>=.65 and p[j].presence>=.65 and inside(xy(j)) and math.dist(ankle,xy(j))<=65 for j in [heel,toe]):feet.append(dict(chain=k,heel=xy(heel),toe=xy(toe),status='model_candidate'))
     hr=hd.detect(img(crop));det=[]
     for pts in hr.hand_landmarks:
      xy=[[z.x*cw+x0,z.y*H] for z in pts]
      if len(xy)==21 and all(inside(q) for q in xy):det.append(xy)
     for k in range(2):
      w=out[2+3*k];other=out[2+3*(1-k)]
      if w is None or other is None:continue
      ranks=sorted((math.dist(w,h[0]),i) for i,h in enumerate(det))
      if not ranks:continue
      d,i=ranks[0];p0=det[i][0]
      if d<=22 and math.dist(other,p0)-d>=15 and (len(ranks)==1 or ranks[1][0]-d>=15) and all(math.dist(q,p0)-d>=15 for o,s,q in wrists if o!=owner):hands.append(dict(chain=k,points=det[i],wrist_error_px=round(d,2),status='model_candidate'))
    rows.append(dict(keyframe=f,frame=g,raw=raw,points=out,kind=kind,feet=feet,hands=hands))
    if g in (f, f+R):
     pair=[]
     for pts,label in [(raw,'AI'),(out,'V2-5 candidate')]:
      tile=im.copy()
      for j in range(0,12,3):
       for a,b in [(j,j+1),(j+1,j+2)]:
        if pts[a] is not None and pts[b] is not None:cv2.line(tile,tuple(map(round,pts[a])),tuple(map(round,pts[b])),(30,220,80) if label=='AI' else (255,210,30),3)
      if label!='AI':
       for h in hands:
        for a,b in HE:cv2.line(tile,tuple(map(round,h['points'][a])),tuple(map(round,h['points'][b])),(0,200,255),2)
       for t in feet:cv2.line(tile,tuple(map(round,t['heel'])),tuple(map(round,t['toe'])),(0,200,255),3)
      tile=cv2.resize(tile[:,x0:x1],(340,420));cv2.putText(tile,f'{g}: {label}',(8,24),0,.55,(255,255,255),2);pair.append(tile)
     panels.append(np.hstack(pair))
 assert len(rows)==len(needed)
 stats={'decoded':n,'frames':len(rows),'raw':sum(p is not None for r in rows for p in r['raw']),'retained':sum(p is not None for r in rows for p in r['points']),'complete':sum(all(p is not None for p in r['points']) for r in rows),'hands':sum(len(r['hands']) for r in rows),'feet':sum(len(r['feet']) for r in rows)}
 for k in ('manual_seed','preserved_control','short_flow','guide_agreement','unverified','jump_rejected'):stats[k]=sum(x==k for r in rows for x in r['kind'])
 assert all(shot(r['keyframe'])==shot(r['frame']) and all(p is None or inside(p) for p in r['points']) for r in rows)
 assert next(r for r in rows if r['frame']==350)['points']==K[350][0]
 Path(output).write_text(json.dumps(dict(status='diagnostic_only',source_sha256=SOURCE,stats=stats,rows=rows),separators=(',',':')));assert cv2.imwrite(overlay,np.vstack(panels));print(json.dumps(stats))
if __name__=='__main__':
 p=argparse.ArgumentParser();[p.add_argument('--'+x,required=True) for x in ('source','pose','hand','output','overlay')];a=p.parse_args();run(a.source,a.pose,a.hand,a.output,a.overlay)
