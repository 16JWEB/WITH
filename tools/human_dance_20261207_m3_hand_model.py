"""Independent hand-model diagnostic for M3, not approval of occluded fingers."""
import argparse,hashlib,json
from pathlib import Path
import cv2,numpy as np,mediapipe as mp
from mediapipe.tasks.python import BaseOptions,vision
SOURCE="7d874fb1b11dab4e45e1a8327aa60fc87486dfc936a2cea4f1149db4ed5f5feb"
POSE="5134a3aad27a58b93da0088d431f366da362b44e3ccfbe3462b3827a839011b1"
HAND="fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1"
PRIOR="de24a355508bb9f7c63481170f36b7705ea49e448bf079756a2adfa809cb44db"
FIX="b8a46a248c930847ea8988ee8dd157244af6f7e528cf0dc72d6f7ae44db9dbed"
FRAMES=(160,161,162,169)
def sha(p):
 with open(p,"rb") as f:return hashlib.file_digest(f,"sha256").hexdigest()
def tile(im,box,size):
 x,y,X,Y=map(int,box);h,w=im.shape[:2];ax,ay,bx,by=max(0,x),max(0,y),min(w,X),min(h,Y)
 crop=cv2.copyMakeBorder(im[ay:by,ax:bx],ay-y,Y-by,ax-x,X-bx,cv2.BORDER_CONSTANT)
 return mp.Image(image_format=mp.ImageFormat.SRGB,data=cv2.cvtColor(cv2.resize(crop,(size,size)),cv2.COLOR_BGR2RGB))
def coords(landmarks,box):
 x,y,X,Y=box
 return np.array([[x+p.x*(X-x),y+p.y*(Y-y)] for p in landmarks],dtype=float)
def run(a):
 if tuple(map(sha,(a.source,a.pose,a.hand,a.prior,a.fix)))!=(SOURCE,POSE,HAND,PRIOR,FIX):raise ValueError("input hash mismatch")
 prior={r["frame"]:r for r in json.loads(Path(a.prior).read_text())["rows"]}
 fix=json.loads(Path(a.fix).read_text());cv2.setNumThreads(1)
 cap=cv2.VideoCapture(a.source);rows=[];pc=hc=0
 with vision.PoseLandmarker.create_from_options(vision.PoseLandmarkerOptions(base_options=BaseOptions(model_asset_path=a.pose),running_mode=vision.RunningMode.IMAGE,num_poses=2,min_pose_detection_confidence=.4,min_pose_presence_confidence=.4)) as pd, vision.HandLandmarker.create_from_options(vision.HandLandmarkerOptions(base_options=BaseOptions(model_asset_path=a.hand),running_mode=vision.RunningMode.IMAGE,num_hands=2,min_hand_detection_confidence=.3,min_hand_presence_confidence=.3)) as hd:
  for f in FRAMES:
   cap.set(cv2.CAP_PROP_POS_FRAMES,f);ok,im=cap.read()
   if not ok or im.shape[:2]!=(1372,1232):raise ValueError("decode")
   rival={};missing=[]
   for member,x in (("M1",380),("M2",540),("M4",890)):
    wrists={15:[],16:[]}
    for w in (105,145,185):
     box=(x-w,320,x+w,850);res=pd.detect(tile(im,box,384));pc+=1
     for ps in res.pose_landmarks:
      p=coords(ps,box)
      if np.linalg.norm(p[0]-[x,402])>80:continue
      for j in wrists:
       if ps[j].visibility>=.5 and ps[j].presence>=.5 and np.isfinite(p[j]).all():wrists[j].append(p[j])
    for j,pts in wrists.items():
     pairs=[(u,v) for i,u in enumerate(pts) for v in pts[i+1:] if np.linalg.norm(u-v)<=15]
     key=f"{member}:{j}"
     if not pairs:missing.append(key)
     rival[key]=[p.tolist() for p in pts]
   p=prior[f]["points"];chains=[np.array([p[j]["xy"] for j in (0,1,2)]),np.array([p[j]["xy"] for j in (4,5,6)])]
   if f==161:chains[0]=np.array(fix["chain"])
   hands=[]
   for k,c in enumerate(chains):
    w=c[2];e=c[1];center=w+.18*(w-e);candidates=[]
    for r in (28,42,60,85):
     for variant,mid in enumerate((w,center)):
      x,y=np.rint(mid).astype(int);box=(x-r,y-r,x+r,y+r)
      result=hd.detect(tile(im,box,384));hc+=1
      for j,land in enumerate(result.hand_landmarks):
       q=coords(land,box)
       if len(q)!=21 or not np.isfinite(q).all():continue
       d=float(np.linalg.norm(q[0]-w));rd=min(float(np.linalg.norm(q[0]-v)) for v in [chains[1-k][2]]+[v for vs in rival.values() for v in vs])
       candidates.append({"radius":r,"variant":variant,"wrist_distance_px":d,"rival_margin_px":rd-d,"points":q.tolist(),"handedness_model":[[t.category_name,float(t.score)] for t in result.handedness[j]]})
    eligible=[v for v in candidates if v["wrist_distance_px"]<=20 and v["rival_margin_px"]>=15]
    pairs=[(u,v) for i,u in enumerate(eligible) for v in eligible[i+1:] if u["radius"]!=v["radius"] and np.max(np.linalg.norm(np.array(u["points"])-v["points"],axis=1))<=12]
    hands.append({"screen_side":k,"wrist":w.tolist(),"detections":candidates,"eligible_count":len(eligible),"crop_pairs":len(pairs),"owner_status":"proximity_candidate_unverified" if pairs and not missing else "withheld","finger_status":"not_visually_verified"})
   rows.append({"frame":f,"rival_missing":missing,"rival_wrist_candidates":rival,"hands":hands,"approved":False})
 cap.release()
 if sha(a.source)!=SOURCE:raise ValueError("source changed")
 report={"status":"diagnostic_only","pose_calls":pc,"hand_calls":hc,"approved_frames":0,"rows":rows}
 with Path(a.output).open("x") as f:json.dump(report,f,allow_nan=False,indent=2)
 print(json.dumps({"pose_calls":pc,"hand_calls":hc,"frames":[{"frame":r["frame"],"missing_rivals":r["rival_missing"],"hands":[[len(h["detections"]),h["eligible_count"],h["crop_pairs"],h["owner_status"]] for h in r["hands"]]} for r in rows]},indent=2))
if __name__=="__main__":
 p=argparse.ArgumentParser()
 for k in ("source","pose","hand","prior","fix","output"):p.add_argument("--"+k,required=True)
 run(p.parse_args())
