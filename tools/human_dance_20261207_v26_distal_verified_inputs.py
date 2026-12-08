"""Distal evidence after distinct DWPose affine verification. No release."""
import argparse,hashlib,json,math
from pathlib import Path
import cv2,numpy as np,mediapipe as mp
SOURCE='7d874fb1b11dab4e45e1a8327aa60fc87486dfc936a2cea4f1149db4ed5f5feb'
MP='a57b4c230b18d9e5773652c7aa4c760cb52c3c6b26b1e84745e5d2972591d65b'
POSE='4eaa5eb7a98365221087693fcc286334cf0858e2eb6e15b506aa4a7ecdcec4ad'
HAND='fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1'
def sha(p):
 with open(p,'rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def dist(a,b):return math.dist(a,b)
def mean(a,b):return [(x+y)/2 for x,y in zip(a,b)]
def angle(a,b):
 a,b=np.asarray(a),np.asarray(b)
 if np.linalg.norm(a)*np.linalg.norm(b)<1e-6:return None
 return float(np.degrees(np.arccos(np.clip(np.dot(a,b)/(np.linalg.norm(a)*np.linalg.norm(b)),-1,1))))
def img(a):return mp.Image(image_format=mp.ImageFormat.SRGB,data=cv2.cvtColor(a,cv2.COLOR_BGR2RGB))
def run(source,dw,dwsha,mpfile,pose,hand,out,overlay):
 assert tuple(map(sha,(source,dw,mpfile,pose,hand)))==(SOURCE,dwsha,MP,POSE,HAND)
 d,m=[json.loads(Path(q).read_text()) for q in (dw,mpfile)]
 assert d['source_sha256']==m['source_sha256']==SOURCE
 assert [r['frame'] for r in d['rows']]==[r['frame'] for r in m['rows']]
 cv2.setNumThreads(1);cap=cv2.VideoCapture(source);rows=[];panels=[];hn=0;pn=0
 po=mp.tasks.vision.PoseLandmarkerOptions(base_options=mp.tasks.BaseOptions(model_asset_path=pose),running_mode=mp.tasks.vision.RunningMode.IMAGE,num_poses=8)
 ho=mp.tasks.vision.HandLandmarkerOptions(base_options=mp.tasks.BaseOptions(model_asset_path=hand),running_mode=mp.tasks.vision.RunningMode.IMAGE,num_hands=4)
 with mp.tasks.vision.PoseLandmarker.create_from_options(po) as pd,mp.tasks.vision.HandLandmarker.create_from_options(ho) as hd:
  for r,mr in zip(d['rows'],m['rows']):
   assert len(set(r['input_hashes']))==3
   f=r['frame'];cap.set(1,f);ok,im=cap.read();assert ok and im.shape[:2]==(1372,1232);stage=im[220:907].copy();p=r['points'];row=dict(frame=f,keyframe=r['keyframe'],feet=[],hands=[])
   for side in range(2):
    if any(p[j] is None for j in (11,12)):continue
    s=sorted((0,1),key=lambda j:p[11+j][0])[side];ank=p[15+s];big,small,heel=p[17+3*s:20+3*s];mpc=mr['agreed'][2+side]
    item=dict(screen_chain=side,status='missing_or_rejected')
    if all(q is not None for q in [ank,big,small,heel]+mpc[2:]) and r['cross'][8+side*3] is not None:
     toe=mean(big,small);ma,mh,mt=mpc[2:];ae,he,te=dist(ank,ma),dist(heel,mh),dist(toe,mt);ang=angle(np.subtract(toe,heel),np.subtract(mt,mh))
     item.update(ankle_error=ae,heel_error=he,toe_proxy_error=te,angle_deg=ang)
     if ae<=25 and he<=20 and te<=20 and ang is not None and ang<=30:item.update(status='local_cross_model_candidate',ankle=mean(ank,ma),heel=mean(heel,mh),toe=mean(toe,mt))
    row['feet'].append(item)
   hsides=[s for s in range(2) if all(q is not None for q in p[91+s*21:112+s*21])]
   if hsides:
    pn+=1;people=[]
    for ps in pd.detect(img(stage)).pose_landmarks:
     q=[[v.x*1232,v.y*687] if v.visibility>=.55 and v.presence>=.55 and 0<=v.x<1 and 0<=v.y<1 else None for v in ps];h=[q[j] for j in (0,2,5,7,8) if q[j] is not None]
     if len(h)>=2:people.append((np.mean(h,0).tolist(),q))
    head=[q for q in p[:5] if q is not None];rank=sorted((dist(np.mean(head,0),h),i) for i,(h,q) in enumerate(people)) if len(head)>=2 else []
    target=None;others=[]
    if rank and rank[0][0]<=45 and (len(rank)==1 or rank[1][0]-rank[0][0]>=20):
     target=people[rank[0][1]][1];others=[q for i,(h,q) in enumerate(people) if i!=rank[0][1]]
    for s in hsides:
     hp=p[91+s*21:112+s*21];w=p[9+s];xs,ys=np.asarray(hp).T;pad=35;l=max(0,int(xs.min()-pad));t=max(0,int(ys.min()-pad));R=min(1232,int(xs.max()+pad+1));B=min(687,int(ys.max()+pad+1));hn+=1
     hlist=[]
     for h in hd.detect(img(stage[t:B,l:R])).hand_landmarks:
      q=[[l+v.x*(R-l),t+v.y*(B-t)] for v in h]
      if len(q)==21 and all(l<=u[0]<R and t<=u[1]<B for u in q):hlist.append(q)
     item=dict(model_side=s,status='unverified',detections=len(hlist),ownership=False)
     ranked=sorted((dist(hp[0],q[0]),i) for i,q in enumerate(hlist))
     if ranked and ranked[0][0]<=25 and (len(ranked)==1 or ranked[1][0]-ranked[0][0]>=15):
      q=hlist[ranked[0][1]];err=[dist(u,v) for u,v in zip(hp,q)];item.update(mean_error=float(np.mean(err)),max_error=max(err),wrist_error=err[0])
      if max(err)<=20 and np.mean(err)<=12:item.update(status='local_point_agreement',points=[mean(u,v) for u,v in zip(hp,q)])
      if w is not None and all(p[j] is not None for j in (5,6)) and target is not None and all(target[j] is not None for j in (11,12,15,16)):
       side=sorted((0,1),key=lambda j:p[5+j][0]).index(s);ts=sorted((0,1),key=lambda j:target[11+j][0]);tw=target[15+ts[side]];ow=target[15+ts[1-side]];rivals=[v for person in others for v in person[15:17] if v is not None]
       item['ownership']=bool(r['cross'][side*3+2] is not None and dist(w,tw)<=25 and dist(w,hp[0])<=25 and sum(all(person[j] is not None for j in (15,16)) for person in others)>=2 and all(dist(q[0],v)-dist(q[0],tw)>=15 for v in [ow]+rivals))
     row['hands'].append(item)
   rows.append(row)
   if f==r['keyframe']:
    hx=round((r['boxes'][0][0]+r['boxes'][0][2])/2);l=max(0,hx-240);R=min(1232,hx+240)
    for z in row['feet']:
     if z['status']=='local_cross_model_candidate':
      cv2.line(stage,tuple(map(round,z['heel'])),tuple(map(round,z['toe'])),(20,230,80),3)
      for k in ('ankle','heel','toe'):cv2.circle(stage,tuple(map(round,z[k])),4,(20,230,80),-1)
    for z in row['hands']:
     if z['status']=='local_point_agreement':
      for q in z['points']:cv2.circle(stage,tuple(map(round,q)),3,(0,170,255),-1)
    tile=cv2.resize(stage[:,l:R],(300,420));cv2.putText(tile,f'{f}: local candidates, not release',(4,20),0,.42,(255,255,255),1);panels.append(tile)
 cap.release()
 stats=dict(frames=len(rows),new_hand_inferences=hn,new_full_pose_inferences=pn,hand_detections=sum(z['detections'] for r in rows for z in r['hands']),local_hand_point_agreement=sum(z['status']=='local_point_agreement' for r in rows for z in r['hands']),local_hand_and_ownership=sum(z['status']=='local_point_agreement' and z['ownership'] for r in rows for z in r['hands']),foot_candidates=sum(z['status']=='local_cross_model_candidate' for r in rows for z in r['feet']))
 data=dict(status='diagnostic_only_no_promotion',source_sha256=SOURCE,dw_sha256=dwsha,stats=stats,rows=rows,limitations=['Hand crop follows DWPose candidate; not independent target identity proof.','Toe midpoint proxy, not anatomical correspondence. No full chain reference gate, physical laterality or 3D orientation.','Do not apply to rig.'])
 Path(out).write_text(json.dumps(data,separators=(',',':')));assert cv2.imwrite(overlay,np.vstack([np.hstack(panels[:3]),np.hstack(panels[3:])]))
 print(json.dumps(stats))
if __name__=='__main__':
 p=argparse.ArgumentParser()
 for k in ('source','dw','dwsha','mpfile','pose','hand','out','overlay'):p.add_argument('--'+k,required=True)
 run(**vars(p.parse_args()))
