"""Hard-cut candidates and clothing-only cross-shot linking; no face recognition."""
import argparse
import hashlib
import json
from pathlib import Path
import cv2
import numpy as np
from associate_tracks import Tracker, associate, xy

def digest(path):
    with path.open("rb") as f:return hashlib.file_digest(f,"sha256").hexdigest()

def scene_features(frame):
    small=cv2.resize(frame,(96,64),interpolation=cv2.INTER_AREA)
    hsv=cv2.cvtColor(small,cv2.COLOR_BGR2HSV)
    h=cv2.calcHist([hsv],[0,1,2],None,[12,4,4],[0,180,0,256,0,256]).flatten()
    return small.astype(np.float32)/255,h/max(h.sum(),1)

def cut_score(prev,cur):
    pixel=float(np.mean(np.abs(prev[0]-cur[0])))
    hist=float(cv2.compareHist(prev[1],cur[1],cv2.HISTCMP_BHATTACHARYYA))
    return pixel,hist

def is_cut(pixel,hist):return pixel>=.24 and hist>=.42

def clothing(frame,pose):
    h,w=frame.shape[:2]
    a=[xy(pose["normalized"][i],True) for i in (11,12,24,23)]
    if any(p is None or not np.all((p>=0)&(p<=1)) for p in a):return None
    a=np.array(a)*[w-1,h-1]
    center=a.mean(axis=0);a=center+.72*(a-center)
    mask=np.zeros((h,w),np.uint8)
    cv2.fillConvexPoly(mask,np.rint(a).astype(np.int32),255)
    if cv2.countNonZero(mask)<120:return None
    hsv=cv2.cvtColor(frame,cv2.COLOR_BGR2HSV)
    hist=cv2.calcHist([hsv],[0,1,2],mask,[12,4,4],[0,180,0,256,0,256]).flatten()
    return hist/max(hist.sum(),1)

class ClothingLinks:
    def __init__(self):
        self.profiles={};self.links={};self.next_id=1
    def step(self,row,frame):
        poses=[p for p in row["poses"] if p["track_id"]]
        desc=[clothing(frame,p) for p in poses]
        shot=row["shot_id"]
        used={self.links[p["track_id"]] for p in poses if p["track_id"] in self.links}
        prev=[k for k,v in self.profiles.items() if v["shot"]==shot-1 and v["samples"]>=3 and k not in used]
        # Also exclude candidates already claimed by another track in this shot.
        prev=[k for k in prev if k not in {v for tid,v in self.links.items() if tid.startswith(f"S{shot:03d}-")}]
        new=[j for j,p in enumerate(poses) if p["track_id"] not in self.links and desc[j] is not None]
        cost=np.full((len(prev),len(new)),np.inf)
        for i,k in enumerate(prev):
            for j,n in enumerate(new):
                cost[i,j]=cv2.compareHist(self.profiles[k]["hist"],desc[n],cv2.HISTCMP_BHATTACHARYYA)
        matched=associate(cost,.25,.13)
        for j,n in enumerate(new):
            p=poses[n];tid=p["track_id"]
            if j in matched:k=prev[matched[j]];status="clothing_similarity_candidate"
            elif any(cost[i,j]<=.25 for i in range(len(prev))):
                p["member_link_status"]="ambiguous_clothing";continue
            else:
                k=f"C{self.next_id:04d}";self.next_id+=1;status="new_clothing_group"
            self.links[tid]=k
            p["member_link_status"]=status
        for p,d in zip(poses,desc):
            k=self.links.get(p["track_id"])
            p["member_candidate_id"]=k
            p.setdefault("member_link_status","within_track" if k else "no_safe_clothing_link")
            if k and d is not None:
                old=self.profiles.get(k)
                if old is None or old["shot"]!=shot:self.profiles[k]={"hist":d,"shot":shot,"samples":1}
                else:
                    old["hist"]=(.8*old["hist"]+.2*d).astype(np.float32);old["samples"]+=1
        for p in row["poses"]:
            p.setdefault("member_candidate_id",None);p.setdefault("member_link_status","untracked")
        return row

def run(a):
    if a.output.exists():raise FileExistsError(a.output)
    manifest=json.loads(a.manifest.read_text())
    if manifest["source_sha256"]!=digest(a.source):raise ValueError("Source mismatch")
    rows=[json.loads(x) for x in a.input.read_text().splitlines()]
    if len(rows)!=manifest["counts"]["frames"]:raise ValueError("Frame count mismatch")
    cap=cv2.VideoCapture(str(a.source));cap.set(cv2.CAP_PROP_ORIENTATION_AUTO,0)
    if not cap.isOpened():raise RuntimeError("Source decode failed")
    prev=None;tracker=Tracker();link=ClothingLinks();result=[];cuts=[]
    try:
        for i,row in enumerate(rows):
            ok,im=cap.read()
            if not ok or row["frame"]!=i or im.shape[:2]!=(manifest["height"],manifest["width"]):raise ValueError("Frame mismatch")
            feat=scene_features(im);pixel,hist=cut_score(prev,feat) if prev else (0.,0.)
            cut=is_cut(pixel,hist) or i in a.cut_frame
            if cut:cuts.append(i)
            out=link.step(tracker.step(row,cut),im)
            out["cut_evidence"]={"pixel_difference":pixel,"histogram_distance":hist,"manual":i in a.cut_frame}
            result.append(out);prev=feat
        if cap.read()[0]:raise ValueError("Unprocessed source frame")
    finally:cap.release()
    if digest(a.source)!=manifest["source_sha256"]:raise ValueError("Source changed")
    a.output.parent.mkdir(parents=True,exist_ok=True)
    with a.output.open("x") as f:
        for row in result:f.write(json.dumps(row,allow_nan=False,separators=(",",":"))+"\n")
    print(json.dumps({"frames":len(result),"cut_candidates":cuts,"scope":"hard-cut heuristic and provisional clothing groups; no guaranteed cross-shot identity"}))

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for k in ("source","manifest","input","output"):p.add_argument("--"+k,type=Path,required=True)
    p.add_argument("--cut-frame",type=int,action="append",default=[])
    run(p.parse_args())
if __name__=="__main__":main()
