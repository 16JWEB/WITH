"""Stage 4: wrist-guided hand ROI inference, raw joint geometry, no invented fingers."""
import argparse
import copy
import json
import math
from pathlib import Path
import cv2
import numpy as np
from associate_tracks import xy, associate
from extract_video import digest, points, remap_pose

def unit(v):
    n=float(np.linalg.norm(v))
    return v/n if math.isfinite(n) and n>1e-8 else None

def angle(a,b):
    u,v=unit(a),unit(b)
    return None if u is None or v is None else float(np.degrees(np.arccos(np.clip(np.dot(u,v),-1,1))))

def geometry(world):
    def p(i):
        v=world[i]
        return None if v is None else np.array(v["xyz"],dtype=float)
    fingers={}
    for name,start in zip(("thumb","index","middle","ring","pinky"),(1,5,9,13,17)):
        chain=[0,start,start+1,start+2,start+3]
        values=[]
        for i,j,k in zip(chain,chain[1:],chain[2:]):
            a,b,c=p(i),p(j),p(k)
            values.append(None if any(x is None for x in (a,b,c)) else angle(a-b,c-b))
        fingers[name]=values
    wrist,index,middle,pinky=[p(i) for i in (0,5,9,17)]
    basis=None
    if all(v is not None for v in (wrist,index,middle,pinky)):
        x=unit(index-pinky);y=unit(middle-wrist)
        if x is not None and y is not None:
            z=unit(np.cross(x,y))
            if z is not None:
                y=unit(np.cross(z,x))
                basis={"indexward":x.tolist(),"fingerward":y.tolist(),"cross_normal":z.tolist()}
    return {"finger_interior_angles_deg":fingers,"model_palm_basis":basis,
            "basis_note":"hand model-local axes; cross normal is not verified physical palm-facing sign"}

def make_slots(row,w,h):
    slots=[]
    for pose in row["poses"]:
        if not pose.get("track_id"):continue
        for side,e,i in (("pose_left",13,15),("pose_right",14,16)):
            wrist=xy(pose["normalized"][i],True);elbow=xy(pose["normalized"][e],True)
            if wrist is None or elbow is None:continue
            wrist=wrist*[w,h];elbow=elbow*[w,h]
            if not (0<=wrist[0]<w and 0<=wrist[1]<h):continue
            length=float(np.linalg.norm(wrist-elbow))
            if length<6:continue
            slots.append({"track_id":pose["track_id"],"side":side,"wrist":wrist,"elbow":elbow,
                          "radius":int(np.clip(length*1.15,32,min(w,h)*.35))})
    return slots

def roi_image(frame,slot,factor):
    h,w=frame.shape[:2];r=max(16,round(slot["radius"]*factor))
    center=slot["wrist"]+.22*(slot["wrist"]-slot["elbow"])
    x,y=np.rint(center).astype(int)-r;x1,y1=x+2*r,y+2*r
    ax,ay,bx,by=max(0,x),max(0,y),min(w,x1),min(h,y1)
    if bx<=ax or by<=ay:return None
    tile=frame[ay:by,ax:bx]
    tile=cv2.copyMakeBorder(tile,ay-y,y1-by,ax-x,x1-bx,cv2.BORDER_CONSTANT)
    tile=cv2.resize(tile,(384,384),interpolation=cv2.INTER_LINEAR)
    return tile,(int(x),int(y),int(x1),int(y1))

def candidate_quality(c):
    return max((x["score"] or 0 for x in c.get("handedness",[])),default=0)

def merge(candidates,w,h):
    out=[]
    for c in sorted(candidates,key=candidate_quality,reverse=True):
        a=c["normalized"]
        if any(a[i] is None for i in (0,5,9,17)):continue
        p=np.array([a[i]["xyz"][:2] for i in (0,5,9,17)])*[w,h]
        scale=max(4.,float(np.linalg.norm(p[0]-p[2])))
        duplicate=False
        for other in out:
            b=other["normalized"]
            q=np.array([b[i]["xyz"][:2] for i in (0,5,9,17)])*[w,h]
            s=max(4.,float(np.linalg.norm(q[0]-q[2])))
            if np.linalg.norm(p[0]-q[0])<.35*max(scale,s) and np.mean(np.linalg.norm(p-q,axis=1))<.4*max(scale,s):
                duplicate=True;break
        if not duplicate:out.append(c)
    return out

def assign(slots,candidates,w,h):
    cost=np.full((len(slots),len(candidates)),np.inf)
    for i,s in enumerate(slots):
        for j,c in enumerate(candidates):
            q=xy(c["normalized"][0])
            if q is not None:cost[i,j]=np.linalg.norm(s["wrist"]-q*[w,h])/s["radius"]
    links=associate(cost,.55,.14)
    result=[]
    for j,c in enumerate(candidates):
        if j not in links:continue
        i=links[j];s=slots[i]
        c=copy.deepcopy(c)
        c.update(owner_track_id=s["track_id"],owner_pose_side=s["side"],
                 owner_status="roi_wrist_proximity_candidate",wrist_distance_ratio=float(cost[i,j]))
        c.update(geometry(c["model_world"]))
        wrist=xy(c["normalized"][0]);middle=xy(c["normalized"][9])
        c["image_forearm_hand_angle_deg"]=None
        if wrist is not None and middle is not None:
            c["image_forearm_hand_angle_deg"]=angle(s["wrist"]-s["elbow"],(middle-wrist)*[w,h])
        result.append(c)
    return result

def refine(frame,row,det,mp):
    h,w=frame.shape[:2];slots=make_slots(row,w,h)
    candidates=[]
    for raw in row["hands"]:
        c=copy.deepcopy(raw);c["inference_source"]="full_frame";candidates.append(c)
    for s in slots:
        for factor in (1.,1.5):
            roi=roi_image(frame,s,factor)
            if roi is None:continue
            tile,box=roi
            q=det.detect(mp.Image(image_format=mp.ImageFormat.SRGB,data=cv2.cvtColor(tile,cv2.COLOR_BGR2RGB)))
            if not len(q.hand_landmarks)==len(q.hand_world_landmarks)==len(q.handedness):raise ValueError("Incomplete hand inference")
            for n,m,side in zip(q.hand_landmarks,q.hand_world_landmarks,q.handedness):
                candidates.append({"normalized":remap_pose(points(n,21),box,w,h),"model_world":points(m,21),
                                   "handedness":[{"label":c.category_name,"score":float(c.score)} for c in side],
                                   "source_roi_xyxy":list(box),"inference_source":"wrist_roi"})
    result=assign(slots,merge(candidates,w,h),w,h)
    found={(x["owner_track_id"],x["owner_pose_side"]) for x in result}
    missing=[{"track_id":s["track_id"],"side":s["side"],"reason":"no_unambiguous_hand_candidate"} for s in slots if (s["track_id"],s["side"]) not in found]
    return result,missing

def run(a):
    import mediapipe as mp
    from mediapipe.tasks.python import BaseOptions,vision
    if a.output.exists():raise FileExistsError(a.output)
    manifest=json.loads(a.manifest.read_text())
    if digest(a.source)!=manifest["source_sha256"]:raise ValueError("Source mismatch")
    if digest(a.hand_model)!=manifest["hand_model_sha256"]:raise ValueError("Model mismatch")
    rows=[json.loads(l) for l in a.input.read_text().splitlines()]
    if len(rows)!=manifest["counts"]["frames"]:raise ValueError("Frame count mismatch")
    cap=cv2.VideoCapture(str(a.source));cap.set(cv2.CAP_PROP_ORIENTATION_AUTO,0)
    if not cap.isOpened():raise RuntimeError("Source decode failed")
    out=[]
    try:
        with vision.HandLandmarker.create_from_options(vision.HandLandmarkerOptions(base_options=BaseOptions(model_asset_path=str(a.hand_model),delegate=BaseOptions.Delegate.CPU),running_mode=vision.RunningMode.IMAGE,num_hands=2)) as det:
            for i,row in enumerate(rows):
                ok,im=cap.read()
                if not ok or row["frame"]!=i or im.shape[:2]!=(manifest["height"],manifest["width"]):raise ValueError("Frame mismatch")
                row=copy.deepcopy(row)
                row["refined_hands"],row["missing_hand_slots"]=refine(im,row,det,mp)
                out.append(row)
            if cap.read()[0]:raise ValueError("Unprocessed source frame")
    finally:cap.release()
    if digest(a.source)!=manifest["source_sha256"]:raise ValueError("Source changed")
    a.output.parent.mkdir(parents=True,exist_ok=True)
    with a.output.open("x") as f:
        for row in out:f.write(json.dumps(row,allow_nan=False,separators=(",",":"))+"\n")
    print(json.dumps({"frames":len(out),"refined_hands":sum(len(r["refined_hands"]) for r in out),"missing_slots":sum(len(r["missing_hand_slots"]) for r in out),"scope":"ROI and model-local estimates; no calibrated wrist twist or finger ground truth"}))

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for k in ("source","manifest","input","output","hand-model"):p.add_argument("--"+k,type=Path,required=True)
    run(p.parse_args())
if __name__=="__main__":main()
