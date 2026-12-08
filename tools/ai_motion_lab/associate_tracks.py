"""Stage 3 conservative within-shot association; no biometric identity claims."""
import argparse
import copy
import json
import math
from pathlib import Path
import numpy as np
from scipy.optimize import linear_sum_assignment

def xy(p, pose=False):
    if not p or not all(isinstance(v,(int,float)) and math.isfinite(v) for v in p["xyz"][:2]):return None
    if pose and (p.get("visibility") is None or p["visibility"]<.5 or p.get("presence") is None or p["presence"]<.5):return None
    return np.array(p["xyz"][:2],dtype=float)

def anchor(c):
    pts=c["normalized"]
    a=[xy(pts[i],True) for i in (11,12,23,24)]
    if sum(x is not None for x in a)<3:return None
    center=np.mean([x for x in a if x is not None],axis=0)
    scale=max(.04,max(np.linalg.norm(x-center) for x in a if x is not None)*2)
    return center,scale

def associate(cost,limit,margin):
    """Reject near ties in either direction; allow unmatched rows/columns."""
    n,m=cost.shape
    if not n or not m:return {}
    valid=np.isfinite(cost)&(cost<=limit)
    for i,j in zip(*np.where(valid.copy())):
        rivals=[cost[i,k] for k in range(m) if k!=j]+[cost[k,j] for k in range(n) if k!=i]
        if rivals and min(rivals)-cost[i,j]<margin:valid[i,j]=False
    padded=np.full((n,m+n),limit+1.)
    padded[:,:m]=np.where(valid,cost,1e6)
    r,c=linear_sum_assignment(padded)
    return {int(j):int(i) for i,j in zip(r,c) if j<m and valid[i,j]}

class Tracker:
    def __init__(self,max_gap=.20):
        self.active={};self.next_id=1;self.shot=0;self.max_gap=max_gap
    def step(self,row,cut=False):
        row=copy.deepcopy(row)
        t=row["relative_seconds"]
        if cut:self.active.clear();self.shot+=1
        self.active={k:v for k,v in self.active.items() if 0<=t-v["t"]<=self.max_gap}
        ids=sorted(self.active)
        poses=row["poses"];a=[anchor(c) for c in poses]
        costs=np.full((len(ids),len(poses)),np.inf)
        for i,k in enumerate(ids):
            old=self.active[k];dt=t-old["t"]
            predicted=old["center"]+old["velocity"]*dt
            for j,v in enumerate(a):
                if v is None:continue
                center,scale=v
                ratio=scale/old["scale"]
                if .5<=ratio<=2:
                    costs[i,j]=np.linalg.norm(center-predicted)/max(scale,old["scale"])+.2*abs(math.log(ratio))
        matches=associate(costs,.85,.15)
        for j,c in enumerate(poses):
            c["track_id"]=None;c["track_status"]="insufficient_torso"
            if a[j] is None:continue
            center,scale=a[j];vel=np.zeros(2)
            if j in matches:
                k=ids[matches[j]];old=self.active[k]
                dt=t-old["t"]
                if dt>0:vel=.5*old["velocity"]+.5*(center-old["center"])/dt
                c["track_status"]="matched_within_shot"
            elif any(costs[i,j]<=.85 for i in range(len(ids))):
                c["track_status"]="ambiguous_unassigned";continue
            else:
                k=f"S{self.shot:03d}-T{self.next_id:04d}";self.next_id+=1
                c["track_status"]="new_provisional"
            c["track_id"]=k
            self.active[k]={"center":center,"scale":scale,"velocity":vel,"t":t}
        slots=[]
        for j,c in enumerate(poses):
            if not c["track_id"]:continue
            for side,idx in (("pose_left",15),("pose_right",16)):
                wrist=xy(c["normalized"][idx],True)
                if wrist is not None:slots.append((j,side,wrist,a[j][1]))
        hands=row["hands"];cost=np.full((len(slots),len(hands)),np.inf)
        for i,(_,_,w,s) in enumerate(slots):
            for j,h in enumerate(hands):
                q=xy(h["normalized"][0])
                if q is not None:cost[i,j]=np.linalg.norm(w-q)/s
        matches=associate(cost,.45,.12)
        for j,h in enumerate(hands):
            h.update(owner_track_id=None,owner_pose_side=None,owner_status="unassigned")
            if j in matches:
                p,side,_,_=slots[matches[j]]
                h.update(owner_track_id=poses[p]["track_id"],owner_pose_side=side,owner_status="wrist_proximity_candidate")
        row.update(shot_id=self.shot,cut_before=cut,identity_status="provisional_within_shot_only")
        return row

def run(a):
    source=a.input
    if a.output.exists():raise FileExistsError(a.output)
    cuts=set(a.cut_frame)
    if any(x<=0 for x in cuts):raise ValueError("Cut frames must be positive")
    tracker=Tracker();rows=[];last=None
    for i,line in enumerate(source.open(encoding="utf-8")):
        row=json.loads(line);t=row["relative_seconds"]
        if row["frame"]!=i or not math.isfinite(t) or (last is not None and t<last):raise ValueError("Invalid frame sequence")
        rows.append(tracker.step(row,i in cuts));last=t
    if not rows or any(x>=len(rows) for x in cuts):raise ValueError("Invalid cuts or empty sequence")
    a.output.parent.mkdir(parents=True,exist_ok=True)
    with a.output.open("x",encoding="utf-8") as f:
        for row in rows:f.write(json.dumps(row,allow_nan=False,separators=(",",":"))+"\n")
    print(json.dumps({"frames":len(rows),"cuts":sorted(cuts),"tracks":len({p["track_id"] for r in rows for p in r["poses"] if p["track_id"]}),"assigned_hands":sum(h["owner_track_id"] is not None for r in rows for h in r["hands"]),"scope":"provisional within-shot association; cuts supplied by caller; no cross-shot identity"},indent=2))

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--input",type=Path,required=True);p.add_argument("--output",type=Path,required=True)
    p.add_argument("--cut-frame",type=int,action="append",default=[])
    run(p.parse_args())
if __name__=="__main__":main()
