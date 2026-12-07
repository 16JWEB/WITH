"""V2-2 instance-mask experiment; never treat manual reference as AI output."""
import argparse,json,math
from pathlib import Path
import cv2,numpy as np
try:
 import human_dance_20261207_pose_v2 as v
except ImportError:
 import m3_pose_v2 as v
REF={270:[[[663,232],[651,235],[598,224]],[[748,233],[682,298],[642,239]]],660:[[[244,360],[193,437],[100,538]],[[313,357],[316,460],[350,616]]]}
FRAMES=[267,270,273,657,660,663]
def detect(mp,det,img,x,y,head):
 res=det.detect(mp.Image(image_format=mp.ImageFormat.SRGB,data=cv2.cvtColor(img,cv2.COLOR_BGR2RGB)))
 cs=[];ids=[]
 for i,p in enumerate(res.pose_landmarks):
  c=v.candidate(p,res.pose_world_landmarks[i] if i<len(res.pose_world_landmarks) else None,img,x,y)
  if c is not None:cs.append(c);ids.append(i)
 idx,_=v.select({'M3':head},cs)
 if idx is None:return None,None
 return cs[idx],res.segmentation_masks[ids[idx]].numpy_view().copy().squeeze() if res.segmentation_masks else None

def errors(c,f):
 p=c['points'] if c else [None]*33
 chains=[(11,13,15),(12,14,16)] if f==270 else [(23,25,27),(24,26,28)]
 es=[[None if p[j] is None else round(math.dist(p[j]['xy'],xy),2) for ch,ref in zip(chs,REF[f]) for j,xy in zip(ch,ref)] for chs in [chains,chains[::-1]]]
 return min(es,key=lambda e:sum(200 if x is None else x for x in e))
def draw(im,c):
 im=im.copy()
 if c:
  p=c['points']
  for i,j in v.EDGES:
   if p[i] and p[j]:cv2.line(im,tuple(map(round,p[i]['xy'])),tuple(map(round,p[j]['xy'])),(40,220,90),3,cv2.LINE_AA)
  for q in p:
   if q:cv2.circle(im,tuple(map(round,q['xy'])),4,(40,220,90),-1)
 return im

def run(source,baseline,model,output,overlay):
 assert v.digest(source)==v.SOURCE
 b=json.loads(Path(baseline).read_text());assert b['source_sha256']==v.SOURCE and len(b['M3'])==v.N
 import mediapipe as mp
 opt=mp.tasks.vision.PoseLandmarkerOptions(base_options=mp.tasks.BaseOptions(model_asset_path=str(model)),running_mode=mp.tasks.vision.RunningMode.IMAGE,num_poses=5,output_segmentation_masks=True)
 cap=cv2.VideoCapture(str(source));rows=[];panels=[];cv2.setNumThreads(1)
 with mp.tasks.vision.PoseLandmarker.create_from_options(opt) as det:
  for f in FRAMES:
   cap.set(cv2.CAP_PROP_POS_FRAMES,f);ok,im=cap.read();assert ok and im.shape[:2]==(1372,v.W)
   stage=im[220:907];head=b['M3'][f][0]
   if not head:rows.append({'frame':f,'reason':'missing guide'});continue
   head=head['xy'];x,y,X,Y=v.roi(head);crop=stage[y:Y,x:X];crop=cv2.copyMakeBorder(crop,0,0,0,(-crop.shape[1])%32,cv2.BORDER_CONSTANT,value=(80,80,80));base,mask=detect(mp,det,crop,x,y,head)
   masked=None;isolated=crop.copy();fraction=None
   if mask is not None:
    mask=cv2.resize(mask,(crop.shape[1],crop.shape[0]));fraction=float((mask>.35).mean());alpha=cv2.dilate(np.clip((mask-.10)/.45,0,1),np.ones((19,19),np.uint8))[:,:,None]
    isolated=np.uint8(np.clip(crop*alpha+np.full_like(crop,80)*(1-alpha),0,255));masked,_=detect(mp,det,isolated,x,y,head)
   row={'frame':f,'base_points':sum(p is not None for p in base['points']) if base else 0,'masked_points':sum(p is not None for p in masked['points']) if masked else 0,'mask_fraction':fraction}
   if f in REF:
    row['base_error_px']=errors(base,f);row['masked_error_px']=errors(masked,f);row['pass']=all(e is not None and e<=35 for e in row['masked_error_px'])
    manual=stage.copy()
    for ch in REF[f]:
     for a,c in zip(ch,ch[1:]):cv2.line(manual,tuple(a),tuple(c),(20,100,255),4,cv2.LINE_AA)
     for a in ch:cv2.circle(manual,tuple(a),5,(20,100,255),-1)
    iso=stage.copy();iso[y:Y,x:X]=isolated[:,:X-x];tiles=[]
    for img,label in [(draw(stage,base),'Original AI'),(iso,'Target mask'),(draw(stage,masked),'Masked AI'),(manual,'Manual reference')]:
     x0=max(0,int(head[0]-240));x1=min(v.W,int(head[0]+240));tile=cv2.resize(img[:,x0:x1],(320,460));cv2.putText(tile,label,(8,25),0,.53,(255,255,255),2,cv2.LINE_AA);tiles.append(tile)
    panels.append(np.hstack(tiles))
   rows.append(row);print(json.dumps(row),flush=True)
 cap.release();assert len(rows)==len(FRAMES)
 Path(output).write_text(json.dumps({'status':'diagnostic_only','source_sha256':v.SOURCE,'model_sha256':v.digest(model),'baseline_sha256':v.digest(baseline),'frames':rows,'manual_reference':REF,'limitations':['mask predicted by same model, not verified instance identity','manual reference approximate','no full sequence or anatomical depth validation']},indent=2));assert cv2.imwrite(str(overlay),np.vstack(panels))
if __name__=='__main__':
 p=argparse.ArgumentParser();[p.add_argument('--'+x,required=True) for x in ['source','baseline','model','output','overlay']];a=p.parse_args();run(a.source,a.baseline,a.model,a.output,a.overlay)
