"""Local video feature diagnostic. Screen features, not validated anatomical joints."""
import argparse, hashlib, json, math
from pathlib import Path
import cv2, numpy as np
SOURCE='7d874fb1b11dab4e45e1a8327aa60fc87486dfc936a2cea4f1149db4ed5f5feb'
# New approximate visual labels on original frame crops. Endpoints are input, middle is held out.
# Horizontal cuff is a visible feature, physical arm ownership/laterality remains unverified.
WINDOWS=[dict(start=267,end=273,hold=270,features={
 'horizontal_glove_cuff':[[617,230],[615,232],[612,234]],
 'crossed_elbow':[None,None,None], 'under_arm_wrist':[None,None,None]}),
 dict(start=657,end=663,hold=660,features={
 'screen_left_knee_boot_top':[[199,449],[194,439],[195,444]],
 'screen_right_knee_boot_top':[[309,469],[314,466],[311,466]],
 'screen_right_ankle_boot':[[348,605],[350,608],[351,609]],
 'extended_ankle':[None,None,None], 'extended_toe':[None,None,None], 'support_toe':[None,None,None]})]
def digest(p):
 with open(p,'rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def locate(a,b,p,r=10,search=30):
 x,y=map(round,p);h,w=a.shape
 if x-r<0 or y-r<0 or x+r>=w or y+r>=h:return None
 template=a[y-r:y+r+1,x-r:x+r+1]
 if template.std()<8:return None
 l=max(0,x-r-search);t=max(0,y-r-search);R=min(w,x+r+search+1);B=min(h,y+r+search+1)
 response=cv2.matchTemplate(b[t:B,l:R],template,cv2.TM_CCOEFF_NORMED)
 _,score,_,loc=cv2.minMaxLoc(response);u,v=loc
 second=response.copy();second[max(0,v-5):v+6,max(0,u-5):u+6]=-1
 margin=score-float(second.max())
 if score<.72 or margin<.035:return None
 return [l+u+r,t+v+r],float(score),margin
def track(a,b,p):
 z=locate(a,b,p)
 if z is None:return None
 q,score,margin=z;back=locate(b,a,q)
 if back is None or math.dist(back[0],p)>3:return None
 return dict(xy=q,score=round(score,4),margin=round(margin,4),cycle_error=round(math.dist(back[0],p),2))
def run(source,out,overlay):
 if digest(source)!=SOURCE:raise ValueError('source hash mismatch')
 cv2.setNumThreads(1);cap=cv2.VideoCapture(source);frames={};wanted={f for win in WINDOWS for f in range(win['start'],win['end']+1)}
 for f in sorted(wanted):
  cap.set(cv2.CAP_PROP_POS_FRAMES,f);ok,im=cap.read();assert ok and im.shape[:2]==(1372,1232);frames[f]=im[220:907].copy()
 cap.release();gray={f:cv2.cvtColor(im,cv2.COLOR_BGR2GRAY) for f,im in frames.items()}
 rows=[];holds=[];panels=[]
 for win in WINDOWS:
  a,b,m=win['start'],win['end'],win['hold'];pts={}
  for f in range(a,b+1):
   row={'frame':f,'features':{}}
   for name,(p,ref,q) in win['features'].items():
    z=None
    if p is not None and q is not None:
     if f in (a,b):z=dict(xy=p if f==a else q,provenance='approximate_manual_endpoint')
     else:
      u,v=track(gray[a],gray[f],p),track(gray[b],gray[f],q)
      if u and v and math.dist(u['xy'],v['xy'])<=12:
       z=dict(xy=np.mean([u['xy'],v['xy']],axis=0).tolist(),provenance='two_endpoint_patch_candidate',forward=u,backward=v)
    row['features'][name]=z
    if f==m:
     err=round(math.dist(z['xy'],ref),2) if z and ref else None
     holds.append(dict(frame=f,feature=name,reference=ref,estimate=z['xy'] if z else None,error_px=err,status='unobservable' if ref is None else 'missing' if z is None else 'within_35px' if err<=35 else 'outside_35px'))
   rows.append(row)
   if f in (a,m,b):
    tile=frames[f].copy()
    for name,z in row['features'].items():
     if z:cv2.circle(tile,tuple(map(round,z['xy'])),5,(20,240,70),2,cv2.LINE_AA)
     if f==m and win['features'][name][1] is not None:cv2.drawMarker(tile,tuple(win['features'][name][1]),(30,140,255),cv2.MARKER_CROSS,12,2)
    x0,x1=(540,820) if a<350 else (35,420); y0,y1=(150,350) if a<350 else (320,687)
    tile=cv2.resize(tile[y0:y1,x0:x1],(420,360));cv2.putText(tile,f'{f}  green=track orange=reference',(7,24),0,.52,(255,255,255),2);panels.append(tile)
  
 stats={'decoded_sample_frames':len(frames),'manual_endpoint_points':sum(z is not None and z['provenance']=='approximate_manual_endpoint' for r in rows for z in r['features'].values()),'tracked_points':sum(z is not None and z['provenance']=='two_endpoint_patch_candidate' for r in rows for z in r['features'].values()),'missing':sum(z is None for r in rows for z in r['features'].values()),'held_out':{k:sum(h['status']==k for h in holds) for k in ['within_35px','outside_35px','missing','unobservable']}}
 data=dict(status='diagnostic_only_no_promotion',source_sha256=SOURCE,windows=WINDOWS,stats=stats,heldout=holds,rows=rows,limitations=['Approximate visual screen feature labels, not independent calibrated anatomy; physical limb identity not proven.','Template correlation can follow background or overlapping performer; no model or anatomical inference.','Unobservable joints left null, no extrapolation, full motion and rig not validated.'])
 Path(out).write_text(json.dumps(data,indent=2)+'\n');assert cv2.imwrite(overlay,np.vstack([np.hstack(panels[:3]),np.hstack(panels[3:])]))
 print(json.dumps({'stats':stats,'heldout':holds},indent=2))
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('source');p.add_argument('output');p.add_argument('overlay');a=p.parse_args();run(a.source,a.output,a.overlay)
