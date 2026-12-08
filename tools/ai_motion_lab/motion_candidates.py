"""Stage 5: conservative, shot-local motion candidates; never overwrite observations."""
import argparse
import copy
import hashlib
import json
import math
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation

# Directed chains. Pelvis/shoulder anchors remain independent; no global root inferred.
EDGES=((23,25),(25,27),(27,29),(29,31),(24,26),(26,28),(28,30),(30,32),(11,13),(13,15),(12,14),(14,16))
SIDES={"left":(27,29,31),"right":(28,30,32)}

def vector(p,conf=False):
    if p is None:return None
    if conf and min(p.get("visibility") or 0,p.get("presence") or 0)<.5:return None
    v=np.asarray(p["xyz"],dtype=float)
    return v if v.shape==(3,) and np.isfinite(v).all() else None

def unit(v):
    n=np.linalg.norm(v)
    return v/n if np.isfinite(n) and n>1e-8 else None

def torso_basis(p):
    if any(p[i] is None for i in (11,12,23,24)):return None
    x=unit((p[12]-p[11])+(p[24]-p[23]))
    up=(p[11]+p[12]-p[23]-p[24])/2
    if x is None:return None
    y=unit(up-np.dot(up,x)*x)
    if y is None:return None
    z=unit(np.cross(x,y))
    if z is None:return None
    return np.column_stack((x,y,z))

def quat(matrix):
    return None if matrix is None else Rotation.from_matrix(matrix).as_quat().tolist()

def lerp(a,b,t):return a+(b-a)*t

def smooth_point(a,b,c,dt0,dt1,limit=.045):
    # Only remove a bounded high-frequency residual, not a sustained velocity.
    if any(v is None for v in (a,b,c)) or not 0<dt0<=.10 or not 0<dt1<=.10:return b,False
    expected=lerp(a,c,dt0/(dt0+dt1))
    residual=expected-b
    magnitude=float(np.linalg.norm(residual))
    if magnitude>limit*3:return b,False
    if magnitude<1e-8:return b,False
    return b+residual*min(.45,limit/magnitude),True

def extract(pose):
    # confidence taken from image landmark, not assumed for model world coordinates
    return [vector(q) if vector(n,True) is not None else None
            for q,n in zip(pose["model_world"],pose["normalized"])]

def segments(rows):
    tracks={}
    for i,row in enumerate(rows):
        seen=set()
        for p in row["poses"]:
            tid=p.get("track_id")
            if not tid:continue
            key=(row["shot_id"],tid)
            if key in seen:raise ValueError("Duplicate track in frame")
            seen.add(key)
            tracks.setdefault(key,[]).append((i,row["relative_seconds"],p))
    for seq in tracks.values():
        part=[]
        for item in seq:
            if part and (item[0]!=part[-1][0]+1 or not 0<item[1]-part[-1][1]<=.10):
                yield part;part=[]
            part.append(item)
        if part:yield part

def bone_targets(raw):
    result={}
    for a,b in EDGES:
        lengths=[float(np.linalg.norm(p[b]-p[a])) for p in raw if p[a] is not None and p[b] is not None]
        if len(lengths)>=3 and min(lengths)>1e-6:result[(a,b)]=float(np.median(lengths))
    return result

def constrain(p,raw,targets):
    # Candidate projection only when deviation and displacement are bounded.
    out=[None if x is None else x.copy() for x in p];count=0
    for a,b in EDGES:
        if (a,b) not in targets or any(x is None for x in (out[a],out[b],raw[b])):continue
        d=out[b]-out[a];length=float(np.linalg.norm(d));target=targets[a,b]
        if length<1e-8 or abs(length-target)>.25*target:continue
        candidate=out[a]+d*target/length
        if np.linalg.norm(candidate-raw[b])<=.06:
            count+=int(abs(length-target)>1e-7);out[b]=candidate
    return out,count

def image_foot(pose,side,w,h):
    ids=SIDES[side]
    p=[vector(pose["normalized"][i],True) for i in ids]
    if any(x is None for x in p):return None
    return np.array([x[:2] for x in p])*[w,h]

def contact_candidates(seq,w,h,floor_y):
    # Only an explicitly supplied image-floor reference enables contact suggestions.
    # No camera calibration: no world floor or root lock is asserted.
    result=[{} for _ in seq]
    for side in SIDES:
        foot=[image_foot(p,side,w,h) for _,_,p in seq]
        stable=[False]*len(seq)
        for i in range(1,len(seq)):
            if floor_y is None or foot[i] is None or foot[i-1] is None:continue
            dt=seq[i][1]-seq[i-1][1]
            speed=np.max(np.linalg.norm(foot[i]-foot[i-1],axis=1))/dt
            near=abs(max(foot[i][1:,1])-floor_y*h)<=.025*h
            stable[i]=near and speed<=.10*h
        anchor=None
        for i in range(len(seq)):
            active=stable[i] and (i+1<len(seq) and stable[i+1] or i>0 and stable[i-1])
            if not active:anchor=None
            if active and anchor is None:anchor=foot[i].copy()
            shift=None
            if active:
                delta=anchor.mean(axis=0)-foot[i].mean(axis=0)
                if np.linalg.norm(delta)<=.025*h:shift=(delta/[w,h]).tolist()
                else:active=False;anchor=None
            result[i][side]={"status":"image_contact_candidate" if active else ("floor_reference_missing" if floor_y is None else "unconfirmed"),
                             "image_anchor_delta_xy":shift}
    return result

def process(rows,w,h,floor_y=None):
    out=copy.deepcopy(rows)
    for i,row in enumerate(out):
        row["motion_candidates"]=[]
        if row["frame"]!=i or not math.isfinite(row["relative_seconds"]):raise ValueError("Invalid frame")
        if i and row["relative_seconds"]<out[i-1]["relative_seconds"]:raise ValueError("Non-monotonic time")
    for seq in segments(rows):
        raw=[extract(p) for _,_,p in seq]
        targets=bone_targets(raw)
        contacts=contact_candidates(seq,w,h,floor_y)
        previous_q=None
        for j,(i,t,pose) in enumerate(seq):
            cur=raw[j];candidate=[];changes=0
            for k,b in enumerate(cur):
                if j==0 or j==len(seq)-1:v,changed=b,False
                else:v,changed=smooth_point(raw[j-1][k],b,raw[j+1][k],t-seq[j-1][1],seq[j+1][1]-t)
                candidate.append(v);changes+=int(changed)
            corrected,bones=constrain(candidate,cur,targets)
            basis=torso_basis(corrected);q=quat(basis)
            if q is not None and previous_q is not None and np.dot(q,previous_q)<0:q=(-np.array(q)).tolist()
            previous_q=q
            directions={}
            for a,b in EDGES:
                u=None if corrected[a] is None or corrected[b] is None else unit(corrected[b]-corrected[a])
                directions[f"{a}-{b}"]=None if u is None else u.tolist()
            hands=[{"side":h["owner_pose_side"],"palm_basis":h.get("model_palm_basis"),"finger_angles_deg":h.get("finger_interior_angles_deg")}
                   for h in rows[i].get("refined_hands",[]) if h.get("owner_track_id")==pose["track_id"]]
            out[i]["motion_candidates"].append({"track_id":pose["track_id"],"coordinate_space":"pose_model_local_uncalibrated",
                "model_local_xyz":[None if p is None else p.tolist() for p in corrected],
                "torso_quaternion_xyzw":q,"bone_direction_vectors":directions,
                "smoothed_landmarks":changes,"bone_length_adjustments":bones,
                "feet":contacts[j],"hand_geometry_separate_model_space":hands,
                "global_root_xyz":None,"global_floor_calibrated":False})
    return out

def digest(path):
    with path.open("rb") as f:return hashlib.file_digest(f,"sha256").hexdigest()

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for k in ("input","manifest","output"):p.add_argument("--"+k,type=Path,required=True)
    p.add_argument("--floor-y",type=float,help="Optional manually specified normalized image floor, static camera only")
    a=p.parse_args()
    if a.floor_y is not None and not 0<=a.floor_y<=1:p.error("floor-y must be 0..1")
    m=json.loads(a.manifest.read_text())
    rows=[json.loads(l) for l in a.input.read_text().splitlines()]
    if len(rows)!=m["counts"]["frames"]:raise ValueError("Frame count mismatch")
    result=process(rows,m["width"],m["height"],a.floor_y)
    a.output.parent.mkdir(parents=True,exist_ok=True)
    with a.output.open("x") as f:
        for row in result:f.write(json.dumps(row,allow_nan=False,separators=(",",":"))+"\n")
    print(json.dumps({"frames":len(result),"input_sha256":digest(a.input),"source_sha256":m["source_sha256"],
        "candidates":sum(len(r["motion_candidates"]) for r in result),
        "smoothed_points":sum(c["smoothed_landmarks"] for r in result for c in r["motion_candidates"]),
        "bone_adjustments":sum(c["bone_length_adjustments"] for r in result for c in r["motion_candidates"]),
        "scope":"model-local rotation/relative depth; no calibrated world trajectory; image floor contact candidates only"}))
if __name__=="__main__":main()
