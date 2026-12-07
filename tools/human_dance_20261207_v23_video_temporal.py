import cv2,numpy as np,mediapipe as mp,hashlib,json,math,argparse
from pathlib import Path
SOURCE='7d874fb1b11dab4e45e1a8327aa60fc87486dfc936a2cea4f1149db4ed5f5feb'
POSE='4eaa5eb7a98365221087693fcc286334cf0858e2eb6e15b506aa4a7ecdcec4ad'
REF={270:[[663,232],[651,235],[598,224],[748,233],[682,298],[642,239]],660:[[244,360],[193,437],[100,538],[313,357],[316,460],[350,616]]}
def digest(p):
 with open(p,'rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def run(source,model,output):
 assert digest(source)==SOURCE and digest(model)==POSE
 cv2.setNumThreads(1);cap=cv2.VideoCapture(source);rows=[]
 for a,b,hx,chains in [(258,282,695,[(11,13,15),(12,14,16)]),(648,672,260,[(23,25,27),(24,26,28)])]:
  x=max(0,hx-310);X=min(1232,hx+310);cap.set(1,a)
  opts=mp.tasks.vision.PoseLandmarkerOptions(base_options=mp.tasks.BaseOptions(model_asset_path=model),running_mode=mp.tasks.vision.RunningMode.VIDEO,num_poses=4,min_pose_detection_confidence=.5,min_pose_presence_confidence=.5,min_tracking_confidence=.6)
  with mp.tasks.vision.PoseLandmarker.create_from_options(opts) as det:
   prev=None
   for f in range(a,b+1):
    ok,im=cap.read();assert ok and im.shape[:2]==(1372,1232);crop=im[220:907,x:X];res=det.detect_for_video(mp.Image(image_format=mp.ImageFormat.SRGB,data=cv2.cvtColor(crop,cv2.COLOR_BGR2RGB)),round((f-a)*1000/30));cs=[]
    for p in res.pose_landmarks:
     xy=lambda j:[p[j].x*(X-x)+x,p[j].y*687];h=np.mean([xy(j) for j in [0,2,5,7,8]],axis=0)
     if abs(h[0]-hx)>65 or abs(h[1]-180)>85:continue
     if prev is not None and math.dist(h,prev)>40:continue
     cs.append((h,p))
    row={'frame':f,'points':[None]*6,'status':'ambiguous_or_missing'}
    if len(cs)==1:
     h,p=cs[0];prev=h;idx=sorted(chains,key=lambda ch:p[ch[0]].x);points=[]
     for chain in idx:
      good=True
      for j in chain:
       q=p[j];good=good and q.visibility>=.55 and q.presence>=.55 and 0<=q.x<1 and 0<=q.y<1
       points.append([round(q.x*(X-x)+x,2),round(q.y*687,2)] if good else None)
     row.update(points=points,status='model_video_candidate')
    else:prev=None
    if f in REF:
     row['errors']=[None if p is None else round(math.dist(p,q),2) for p,q in zip(row['points'],REF[f])];row['pass']=all(e is not None and e<=35 for e in row['errors'])
    rows.append(row)
 cap.release();out={'status':'diagnostic_only','source_sha256':SOURCE,'pose_model_sha256':POSE,'rows':rows,'counts':{'inferences':len(rows),'accepted_frames':sum(r['status']=='model_video_candidate' for r in rows),'points':sum(p is not None for r in rows for p in r['points'])},'limitations':['Same model shared errors possible; coarse head guide not independent identity validation.','Screen order, not physical laterality. No full track or game motion.']};Path(output).write_text(json.dumps(out,indent=2));print(json.dumps({'counts':out['counts'],'reference':[r for r in rows if 'errors' in r]}))
if __name__=='__main__':
 p=argparse.ArgumentParser();[p.add_argument('--'+x,required=True) for x in ['source','model','output']];a=p.parse_args();run(a.source,a.model,a.output)
