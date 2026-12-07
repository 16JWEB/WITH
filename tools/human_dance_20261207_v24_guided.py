import cv2,numpy as np,mediapipe as mp,hashlib,json,math,argparse
from pathlib import Path
SOURCE='7d874fb1b11dab4e45e1a8327aa60fc87486dfc936a2cea4f1149db4ed5f5feb'
POSE='4eaa5eb7a98365221087693fcc286334cf0858e2eb6e15b506aa4a7ecdcec4ad'; HAND='fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1'
K={0:([[650,205],[598,265],[642,280],[748,205],[791,260],[747,280],[671,327],[647,426],[600,555],[731,328],[749,425],[786,552]],[6,8,9,11]),270:([[663,232],[651,235],[598,224],[748,233],[682,298],[642,239],[678,365],[642,469],[578,610],[729,366],[735,471],[782,606]],[1,4,6,9,8,11]),350:([[251.95,213.07],[201.27,272.4],[254.57,307.85],[346.98,204.79],[399.15,258.88],[358.5,303.7],[276.76,348.34],[247.99,468.72],[208.36,574.75],[339.09,347.91],[367.28,464.17],[398.53,568.19]],[]),480:([[248,197],[201,248],[204,306],[350,185],[411,139],[475,86],[280,328],[284,434],[287,556],[330,328],[323,428],[323,559]],[6,8,9]),660:([[235,225],[235,300],[252,257],[320,218],[316,270],[278,220],[244,360],[193,437],[100,538],[313,357],[316,460],[350,616]],[6,8,9]),1043:([[386,222],[356,290],[387,245],[449,229],[435,307],[383,303],[355,348],[365,466],[365,613],[413,349],[409,455],[417,612]],[6,9])}
ENDS={264:[[663,232],[650,229],[612,211],[747,231],[678,294],[642,239]],276:[[660,234],[650,233],[602,226],[747,235],[679,300],[643,246]],654:[[236,360],[197,447],None,[310,360],[307,455],[336,612]],666:[[247,361],[207,445],None,[311,362],[310,452],[342,614]]}
def digest(p):
 with open(p,'rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def same(a,b):return (a<350)==(b<350)
def inside(p):return np.isfinite(p).all() and 0<=p[0]<1232 and 0<=p[1]<687
def flow(gray,f,g,p):
 if p is None or not same(f,g):return None
 q=np.array(p,dtype=np.float32);s=1 if g>f else -1
 for i in range(f,g,s):
  a=(q+np.array([(x,y) for x in (-6,0,6) for y in (-6,0,6)],np.float32)).reshape(-1,1,2)
  cfg=dict(winSize=(25,25),maxLevel=2,criteria=(cv2.TERM_CRITERIA_EPS|cv2.TERM_CRITERIA_COUNT,25,.02))
  b,ok,e=cv2.calcOpticalFlowPyrLK(gray[i],gray[i+s],a,None,**cfg)
  if b is None:return None
  back,ok2,_=cv2.calcOpticalFlowPyrLK(gray[i+s],gray[i],b,None,**cfg)
  if back is None:return None
  d=(b-a).reshape(-1,2);mask=(ok.ravel()>0)&(ok2.ravel()>0)&(e.ravel()<22)&(np.linalg.norm((back-a).reshape(-1,2),axis=1)<1.5)&(np.linalg.norm(d,axis=1)<35)
  if mask.sum()<5:return None
  med=np.median(d[mask],axis=0);mask &= np.linalg.norm(d-med,axis=1)<=4
  if mask.sum()<5:return None
  q+=np.median(d[mask],axis=0)
  if not inside(q):return None
 return q.tolist()
def run(source,pose,hand,output,overlay):
 assert digest(source)==SOURCE and digest(pose)==POSE and digest(hand)==HAND
 cv2.setNumThreads(1);needed=set(range(264,277))|set(range(654,667))|{g for f in K for g in range(max(0,f-2),f+3) if same(f,g)};cap=cv2.VideoCapture(source);frames={};n=0
 while True:
  ok,im=cap.read()
  if not ok:break
  assert im.shape[:2]==(1372,1232)
  if n in needed:frames[n]=im[220:907].copy()
  n+=1
 cap.release();assert n==1236 and set(frames)==needed
 gray={f:cv2.cvtColor(im,cv2.COLOR_BGR2GRAY) for f,im in frames.items()};held=[]
 for a,b,offset in [(264,276,0),(654,666,6)]:
  f=(a+b)//2;pts=[];agree=[]
  for p,q in zip(ENDS[a],ENDS[b]):
   u=flow(gray,a,f,p);v=flow(gray,b,f,q);d=None if u is None or v is None else math.dist(u,v);agree.append(d);pts.append(((np.array(u)+v)/2).tolist() if d is not None and d<=25 else None)
  errs=[None if p is None else round(math.dist(p,q),2) for p,q in zip(pts,K[f][0][offset:offset+6])];held.append(dict(frame=f,points=pts,agreement=agree,errors=errs,passed=all(e is not None and e<=35 for e in errs)))
 po=mp.tasks.vision.PoseLandmarkerOptions(base_options=mp.tasks.BaseOptions(model_asset_path=pose),running_mode=mp.tasks.vision.RunningMode.IMAGE,num_poses=4)
 ho=mp.tasks.vision.HandLandmarkerOptions(base_options=mp.tasks.BaseOptions(model_asset_path=hand),running_mode=mp.tasks.vision.RunningMode.IMAGE,num_hands=4)
 rows=[];panels=[];hand_n=hand_detected=0;img=lambda c:mp.Image(image_format=mp.ImageFormat.SRGB,data=cv2.cvtColor(c,cv2.COLOR_BGR2RGB))
 with mp.tasks.vision.PoseLandmarker.create_from_options(po) as pd,mp.tasks.vision.HandLandmarker.create_from_options(ho) as hd:
  for f,(ref,uncertain) in K.items():
   seed=[None if j in uncertain else p for j,p in enumerate(ref)];cx=(ref[0][0]+ref[3][0])/2;x0=max(0,int(cx-330));x1=min(1232,int(cx+330))
   for g in range(max(0,f-2),f+3):
    if not same(f,g):continue
    guide=[flow(gray,f,g,p) for p in seed];im=frames[g];crop=im[:,x0:x1];cs=[]
    for p in pd.detect(img(crop)).pose_landmarks:
     xy=lambda j:[p[j].x*(x1-x0)+x0,p[j].y*687];chains=sorted([(11,13,15),(12,14,16)],key=lambda c:xy(c[0])[0])+sorted([(23,25,27),(24,26,28)],key=lambda c:xy(c[0])[0]);pts=[xy(j) if p[j].visibility>=.55 and p[j].presence>=.55 and inside(xy(j)) else None for c in chains for j in c]
     if all(guide[j] is not None and pts[j] is not None for j in (0,3)):
      d=max(math.dist(guide[j],pts[j]) for j in (0,3))
      if d<=35:cs.append((d,pts))
    cs.sort(key=lambda a:a[0]);raw=cs[0][1] if cs and (len(cs)==1 or cs[1][0]-cs[0][0]>=12) else [None]*12
    out=[];kind=[]
    for p,q in zip(raw,guide):
     if q is None:out.append(None);kind.append('unverified')
     elif p is not None and math.dist(p,q)<=20:out.append(p);kind.append('model_agrees_with_guide')
     else:out.append(q);kind.append(('prior_AI_seed' if f==350 else 'manual_seed') if g==f else 'short_flow_candidate')
    hands=[]
    if out[2] is not None and out[5] is not None:
     hand_n+=1;hs=[];wrists=[out[2],out[5]]
     for hp in hd.detect(img(crop)).hand_landmarks:
      hand_detected+=1;pts=[[z.x*(x1-x0)+x0,z.y*687] for z in hp]
      if all(inside(p) for p in pts):hs.append(pts)
     for j,w in enumerate(wrists):
      ds=sorted((math.dist(w,p[0]),i) for i,p in enumerate(hs))
      if not ds:continue
      d,i=ds[0]
      if d<=25 and math.dist(wrists[1-j],hs[i][0])-d>=15 and (len(ds)==1 or ds[1][0]-d>=15):hands.append(dict(screen_chain=j,distance_px=round(d,2),points=hs[i],status='unverified_candidate'))
    rows.append(dict(keyframe=f,frame=g,raw=raw,guide=guide,corrected=out,provenance=kind,hands=hands))
    if g==f:
     tiles=[]
     for ps,label in [(raw,'AI'),(out,'Guided candidate'),(seed,'Seed, not test')]:
      c=im.copy()
      for i in range(0,12,3):
       for j in (i,i+1):
        if ps[j] is not None and ps[j+1] is not None:cv2.line(c,tuple(map(round,ps[j])),tuple(map(round,ps[j+1])),(30,240,90),3,cv2.LINE_AA)
      for p in ps:
       if p is not None:cv2.circle(c,tuple(map(round,p)),4,(20,200,255),-1)
      t=cv2.resize(c[:,x0:x1],(320,340));cv2.putText(t,f'{f}: {label}',(6,22),0,.53,(255,255,255),2,cv2.LINE_AA);tiles.append(t)
     panels.append(np.hstack(tiles))
 stats=dict(decoded_frames=n,pose_inferences=len(rows),raw_points=sum(p is not None for r in rows for p in r['raw']),guided_points=sum(p is not None for r in rows for p in r['corrected']),missing=sum(p is None for r in rows for p in r['corrected']),hand_inferences=hand_n,hand_detections=hand_detected,hand_candidates=sum(len(r['hands']) for r in rows))
 for k in ['model_agrees_with_guide','manual_seed','prior_AI_seed','short_flow_candidate']:stats[k]=sum(t==k for r in rows for t in r['provenance'])
 data=dict(status='diagnostic_only_no_release',source_sha256=SOURCE,pose_sha256=POSE,hand_sha256=HAND,stats=stats,heldout=held,rows=rows,limitations=['Seed-guided output not independently verified. Frame 350 prior AI, not manual ground truth.','Neighbor wrist identity not verified; hand candidates only, no finger angles.','Short flow can drift. No full track or 3D playback.'])
 Path(output).write_text(json.dumps(data,separators=(',',':')));assert cv2.imwrite(overlay,np.vstack(panels));print(json.dumps(dict(stats=stats,heldout=held),indent=2))
if __name__=='__main__':
 p=argparse.ArgumentParser();[p.add_argument('--'+x,required=True) for x in ('source','pose','hand','output','overlay')];a=p.parse_args();run(a.source,a.pose,a.hand,a.output,a.overlay)
