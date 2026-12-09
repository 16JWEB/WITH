"""Stage 2: all decoded frames, raw candidate landmarks; no identity or game motion."""
import argparse
import hashlib
import json
import math
import os
import subprocess
import tempfile
import time
from pathlib import Path
from fractions import Fraction

POSE_EDGES=((11,12),(11,13),(13,15),(12,14),(14,16),(11,23),(12,24),(23,24),(23,25),(25,27),(27,29),(29,31),(24,26),(26,28),(28,30),(30,32))
HAND_EDGES=tuple((i,i+1) for start in (1,5,9,13,17) for i in range(start,start+3))+tuple((0,i) for i in (1,5,9,13,17))+((5,9),(9,13),(13,17))

def digest(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f,"sha256").hexdigest()

def probe(path):
    raw=subprocess.check_output(["ffprobe","-v","error","-select_streams","v:0","-show_streams","-show_frames","-show_entries","stream=width,height,avg_frame_rate:frame=best_effort_timestamp_time","-of","json",str(path)])
    data=json.loads(raw)
    stream=data["streams"][0]
    ts=[float(f["best_effort_timestamp_time"]) for f in data["frames"]]
    if not ts or not all(math.isfinite(t) for t in ts) or any(b<a for a,b in zip(ts,ts[1:])):
        raise ValueError("Missing or non-monotonic source presentation timestamps")
    return stream,ts

def finite(v):
    return float(v) if v is not None and math.isfinite(v) else None

def points(seq, count, pose=False):
    if len(seq)!=count:
        raise ValueError("Unexpected landmark count")
    out=[]
    for p in seq:
        xyz=[finite(getattr(p,k,None)) for k in ("x","y","z")]
        row={"xyz":xyz}
        if pose:
            row.update(visibility=finite(getattr(p,"visibility",None)),presence=finite(getattr(p,"presence",None)))
        out.append(row if all(v is not None for v in xyz) else None)
    return out

def pose_regions(w,h,tiled):
    regions=[(0,0,w,h)]
    if tiled:
        side=min(w,h)
        def starts(length):
            if length<=side:return [0]
            n=math.ceil((length-side)/(side*.8))
            return [round(i*(length-side)/n) for i in range(n+1)]
        for y in starts(h):
            for x in starts(w):
                box=(x,y,x+side,y+side)
                if box not in regions:regions.append(box)
    return regions

def remap_pose(pts,box,w,h):
    x,y,x1,y1=box;cw=x1-x;ch=y1-y
    for p in pts:
        if p is not None:
            a,b,z=p["xyz"]
            p["xyz"]=[(x+a*cw)/w,(y+b*ch)/h,z*cw/w]
    return pts

def torso_signature(c,w,h):
    import numpy as np
    p=c["normalized"]
    if any(p[i] is None or min(p[i].get("visibility") or 0,p[i].get("presence") or 0)<.5 for i in (11,12,23,24)):return None
    a=np.array([p[i]["xyz"][:2] for i in (11,12,23,24)])*[w,h]
    center=a.mean(axis=0);scale=max(1.,float(np.linalg.norm(a-center,axis=1).max()*2))
    return a,center,scale

def merge_poses(candidates,w,h,max_people):
    import numpy as np
    # Prefer confident torso observations, suppress only geometrically agreeing duplicates.
    def quality(c):
        return sum((p.get("visibility") or 0)*(p.get("presence") or 0) for p in c["normalized"] if p)
    accepted=[]
    for c in sorted(candidates,key=quality,reverse=True):
        sig=torso_signature(c,w,h)
        duplicate=False
        for old in accepted:
            t=torso_signature(old,w,h)
            if sig is None or t is None:continue
            a,center,scale=sig;b,bc,bs=t
            if np.linalg.norm(center-bc)<.22*max(scale,bs) and np.mean(np.linalg.norm(a-b,axis=1))<.30*max(scale,bs) and .5<=scale/bs<=2:
                duplicate=True;break
        if not duplicate:accepted.append(c)
    accepted=accepted[:max_people]
    for i,c in enumerate(accepted):c["candidate_index"]=i
    return accepted

def wrist_support(c):
    """Count visible elbow/wrist pairs without fabricating a hidden landmark."""
    p=c['normalized']
    return sum(all(p[i] is not None and min(p[i].get('visibility') or 0,p[i].get('presence') or 0)>=.5 for i in pair)
               for pair in ((13,15),(14,16)))

def merge_wrist_roi(full,crops,w,h,max_people):
    """Conservative V8 supplemental ROI selection; retain full-frame candidates unless a torso-matched crop adds visible wrists."""
    import numpy as np
    selected=list(full)
    for q in crops:
        a=torso_signature(q,w,h)
        if a is None:continue
        matches=[]
        for j,v in enumerate(selected):
            b=torso_signature(v,w,h)
            if b is None:continue
            s=max(a[2],b[2])
            if .5<=a[2]/b[2]<=2 and np.linalg.norm(a[1]-b[1])<.22*s and np.linalg.norm(a[0]-b[0],axis=1).mean()<.30*s:
                matches.append(j)
        if len(matches)>1:continue
        if matches:
            j=matches[0]
            if wrist_support(q)>wrist_support(selected[j]):selected[j]=q
        elif len(selected)<max_people:selected.append(q)
    for i,c in enumerate(selected):c['candidate_index']=i
    return selected[:max_people]

def detect_poses(det,mp,cv2,frame,max_people,tiled,wrist_tiles=False):
    h,w=frame.shape[:2];candidates=[]
    full_count=0
    for box in pose_regions(w,h,tiled or wrist_tiles):
        if wrist_tiles and box!=(0,0,w,h) and full_count>=3 and any(wrist_support(c) for c in candidates[:full_count]):continue
        x,y,x1,y1=box
        rgb=cv2.cvtColor(frame[y:y1,x:x1],cv2.COLOR_BGR2RGB)
        p=det.detect(mp.Image(image_format=mp.ImageFormat.SRGB,data=rgb))
        if len(p.pose_landmarks)!=len(p.pose_world_landmarks):raise ValueError("Incomplete pose result")
        for n,m in zip(p.pose_landmarks,p.pose_world_landmarks):
            c={"normalized":remap_pose(points(n,33,True),box,w,h),"model_world":points(m,33,True),"source_roi_xyxy":list(box)}
            # Cropped detections must have reliable torso support; full-frame raw behavior is preserved.
            if box!=(0,0,w,h) and torso_signature(c,w,h) is None:continue
            candidates.append(c)
        if box==(0,0,w,h):full_count=len(candidates)
    if wrist_tiles:return merge_wrist_roi(candidates[:full_count],candidates[full_count:],w,h,max_people)
    if tiled:return merge_poses(candidates,w,h,max_people)
    for i,c in enumerate(candidates):c["candidate_index"]=i
    return candidates

def draw(cv2, image, pts, edges, color, pose=False):
    h,w=image.shape[:2]
    def xy(p):
        if p is None or (pose and (p.get("visibility") is None or p["visibility"]<.5)):return None
        x,y,_=p["xyz"]
        return (round(x*(w-1)),round(y*(h-1))) if 0<=x<=1 and 0<=y<=1 else None
    coords=[xy(p) for p in pts]
    for i,j in edges:
        if coords[i] is not None and coords[j] is not None:
            cv2.line(image,coords[i],coords[j],color,2,cv2.LINE_AA)
    for p in coords:
        if p is not None:cv2.circle(image,p,3,color,-1,cv2.LINE_AA)

def run(a):
    import cv2
    import mediapipe as mp
    from mediapipe.tasks.python import BaseOptions,vision
    if a.output.exists():raise FileExistsError("Use a new output directory")
    source_hash=digest(a.source)
    if a.source_sha256 and source_hash!=a.source_sha256.lower():raise ValueError("Source SHA256 mismatch")
    stream,ts=probe(a.source)
    fps=float(Fraction(stream["avg_frame_rate"]))
    if not math.isfinite(fps) or fps<=0:raise ValueError("Invalid nominal FPS")
    a.output.parent.mkdir(parents=True,exist_ok=True)
    cap=cv2.VideoCapture(str(a.source))
    if not cap.isOpened():raise RuntimeError("Cannot open source")
    cap.set(cv2.CAP_PROP_ORIENTATION_AUTO,0)
    counts={"frames":0,"frames_with_pose":0,"frames_with_hand":0,"frames_without_pose":0,"frames_without_hand":0}
    start=time.perf_counter()
    writer=None
    def base(path):return BaseOptions(model_asset_path=str(path),delegate=BaseOptions.Delegate.CPU)
    try:
        with tempfile.TemporaryDirectory(prefix=".motion-",dir=a.output.parent) as tmp:
            root=Path(tmp)/"result";root.mkdir()
            with vision.PoseLandmarker.create_from_options(vision.PoseLandmarkerOptions(base_options=base(a.pose_model),running_mode=vision.RunningMode.IMAGE,num_poses=a.max_people)) as pose, vision.HandLandmarker.create_from_options(vision.HandLandmarkerOptions(base_options=base(a.hand_model),running_mode=vision.RunningMode.IMAGE,num_hands=2*a.max_people)) as hand, (root/"frames.jsonl").open("w",encoding="utf-8") as out:
                while True:
                    ok,bgr=cap.read()
                    if not ok:break
                    idx=counts["frames"]
                    if idx>=len(ts) or bgr.shape[:2]!=(stream["height"],stream["width"]):raise ValueError("Decode/probe mismatch")
                    h,w=bgr.shape[:2]
                    im=mp.Image(image_format=mp.ImageFormat.SRGB,data=cv2.cvtColor(bgr,cv2.COLOR_BGR2RGB))
                    poses=detect_poses(pose,mp,cv2,bgr,a.max_people,a.pose_tiles,a.pose_wrist_tiles);q=hand.detect(im)
                    if not len(q.hand_landmarks)==len(q.hand_world_landmarks)==len(q.handedness):raise ValueError("Incomplete hand result")
                    hands=[{"candidate_index":i,"normalized":points(n,21),"model_world":points(m,21),"handedness":[{"label":c.category_name,"score":finite(c.score)} for c in sides]} for i,(n,m,sides) in enumerate(zip(q.hand_landmarks,q.hand_world_landmarks,q.handedness))]
                    row={"frame":idx,"source_pts_seconds":ts[idx],"relative_seconds":ts[idx]-ts[0],"poses":poses,"hands":hands,"identity_status":"unassociated_frame_candidates"}
                    out.write(json.dumps(row,allow_nan=False,separators=(",",":"))+"\n")
                    counts["frames"]+=1
                    for k,det in (("pose",poses),("hand",hands)):
                        counts["frames_with_"+k if det else "frames_without_"+k]+=1
                    if a.overlay:
                        if writer is None:
                            writer=cv2.VideoWriter(str(root/"overlay.mp4"),cv2.VideoWriter_fourcc(*"mp4v"),fps,(w+(w%2),h+(h%2)))
                            if not writer.isOpened():raise RuntimeError("Cannot create overlay")
                        for i,p in enumerate(poses):draw(cv2,bgr,p["normalized"],POSE_EDGES,((40,220,80),(220,150,40),(120,80,240),(220,220,50),(60,160,240))[i%5],True)
                        for q in hands:draw(cv2,bgr,q["normalized"],HAND_EDGES,(255,90,200))
                        cv2.putText(bgr,f"{idx} / {ts[idx]-ts[0]:.3f}s  P:{len(poses)} H:{len(hands)}",(5,24),0,.55,(255,255,255),2,cv2.LINE_AA)
                        writer.write(cv2.copyMakeBorder(bgr,0,h%2,0,w%2,cv2.BORDER_CONSTANT))
                    if idx%100==0:print("frame",idx,flush=True)
            if writer:writer.release();writer=None
            if counts["frames"]!=len(ts):raise RuntimeError(f"Truncated decode: {counts['frames']}/{len(ts)}")
            if digest(a.source)!=source_hash:raise RuntimeError("Source changed during inference")
            report={"status":"raw_candidates_complete","source_sha256":source_hash,"pose_model_sha256":digest(a.pose_model),"hand_model_sha256":digest(a.hand_model),"width":stream["width"],"height":stream["height"],"nominal_fps":fps,"pose_tiles":a.pose_tiles,"pose_wrist_tiles":a.pose_wrist_tiles,"counts":counts,"elapsed_seconds":time.perf_counter()-start,"timestamp_source":"ffprobe best_effort_timestamp_time","limitations":["landmarks are model estimates, not calibrated world coordinates","handedness is model output; mirror status unknown","candidate order is not identity; hands are not assigned to bodies","no interpolation or invented missing detections","overlay uses constant nominal FPS, JSONL source timestamps are authoritative","no game motion validation"]}
            (root/"manifest.json").write_text(json.dumps(report,indent=2,allow_nan=False),encoding="utf-8")
            os.rename(root,a.output)
            print(json.dumps(report,indent=2))
    finally:
        cap.release()
        if writer:writer.release()

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for name in ("source","pose-model","hand-model","output"):p.add_argument("--"+name,type=Path,required=True)
    p.add_argument("--source-sha256")
    p.add_argument("--max-people",type=int,choices=range(1,9),default=5)
    p.add_argument("--pose-tiles",action="store_true",help="Supplement full-frame detection with overlapping square crops")
    p.add_argument("--pose-wrist-tiles",action="store_true",help="Optional conservative torso-matched tile recovery for visible elbow/wrist pairs")
    p.add_argument("--overlay",action="store_true")
    run(p.parse_args())

if __name__=="__main__":main()
