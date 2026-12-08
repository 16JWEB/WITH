"""Opening-window four-member observation, not validated choreography or full identity tracking."""
import argparse, hashlib, json, math
from pathlib import Path
import cv2, numpy as np
from rtmlib import RTMPose
SOURCE='7d874fb1b11dab4e45e1a8327aa60fc87486dfc936a2cea4f1149db4ed5f5feb'
MODEL='94ca58fa2d6c4530b6957ac9548084ebc2fa27ed71e4e01f0b73844306ed01a6'
# Source frame 0 head seeds, fixed ROIs only for manually reviewed opening window.
SEEDS={'M1':380,'M2':540,'M3':696,'M4':865}
def sha(p):
 with open(p,'rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def run(source,model,out):
 if (sha(source),sha(model))!=(SOURCE,MODEL):raise ValueError('input hash mismatch')
 cv2.setNumThreads(1)
 pose=RTMPose(onnx_model=str(model),model_input_size=(192,256),backend='onnxruntime',device='cpu')
 cap=cv2.VideoCapture(str(source)); counts={k:{'frames':0,'body_points':0,'hand_points':0,'foot_points':0} for k in SEEDS}
 with Path(out).open('x',encoding='utf8') as fp:
  for f in range(30):
   ok,im=cap.read()
   if not ok or im.shape[:2]!=(1372,1232):raise ValueError('frame decode failed')
   stage=im[220:907]; row={'frame':f,'source_seconds':f/30,'members':{}}
   for member,hx in SEEDS.items():
    boxes=[[max(0,hx-w),25,min(1232,hx+w),660] for w in (120,165)]
    points,scores=pose(stage,bboxes=boxes)
    if points.shape!=(2,133,2):raise ValueError('unexpected pose shape')
    valid=np.isfinite(points).all(axis=2)&np.isfinite(scores)&(scores>=.5)&(points[:,:,0]>=0)&(points[:,:,0]<1232)&(points[:,:,1]>=0)&(points[:,:,1]<687)
    head=[]
    for i in range(2):
     face=points[i,:5][valid[i,:5]]
     head.append(len(face)>=2 and abs(float(face[:,0].mean())-hx)<=60)
    agreed=valid.all(axis=0)&(np.linalg.norm(points[0]-points[1],axis=1)<=np.array([25]*17+[15]*116))&all(head)
    obs=[{'xy':[float(p[0]),float(p[1]+220)],'confidence_min':float(min(scores[:,j])),'crop_delta_px':float(np.linalg.norm(points[0,j]-points[1,j]))} if agreed[j] else None for j,p in enumerate(points.mean(axis=0))]
    row['members'][member]={'identity_status':'opening_seed_candidate_not_verified','points':obs,'head_gate':head}
    c=counts[member];c['frames']+=bool(all(head));c['body_points']+=int(agreed[:17].sum());c['foot_points']+=int(agreed[17:23].sum());c['hand_points']+=int(agreed[91:133].sum())
   fp.write(json.dumps(row,allow_nan=False,separators=(',',':'))+'\n')
   if f%10==0:print('frame',f,flush=True)
 cap.release()
 if sha(source)!=SOURCE:raise ValueError('source changed')
 print(json.dumps({'source_sha256':SOURCE,'model_sha256':MODEL,'frames':30,'inferences':240,'counts':counts,'output_sha256':sha(out),'status':'diagnostic_only'},indent=2))
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__)
 for k in ('source','model','output'):p.add_argument('--'+k,required=True)
 a=p.parse_args();run(a.source,a.model,a.output)
