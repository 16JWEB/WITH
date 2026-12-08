"""Source-bound preview observations. Candidate poses never become verified measurements."""
import argparse, hashlib, json, math
from pathlib import Path
import cv2, numpy as np
from rtmlib import RTMPose

SOURCE="7d874fb1b11dab4e45e1a8327aa60fc87486dfc936a2cea4f1149db4ed5f5feb"
MODEL="94ca58fa2d6c4530b6957ac9548084ebc2fa27ed71e4e01f0b73844306ed01a6"
MEMBERS=("M1","M2","M3","M4")

def sha(p):
    with open(p,"rb") as f:return hashlib.file_digest(f,"sha256").hexdigest()

def hidden_rotation(before,after,frame,member,side,joint,visibility,max_gap=30):
    """Only explicitly occluded fingers may be estimated; verified owned endpoints required."""
    if visibility!="reviewed_occluded" or not before or not after:return None
    key=(member,side,joint)
    if any((r.get("member"),r.get("side"),r.get("joint"))!=key or r.get("status")!="verified_observed" for r in (before,after)):return None
    a,b=before["frame"],after["frame"]
    if not a<frame<b or b-a>max_gap:return None
    q,r=(np.asarray(v["quat_xyzw"],float) for v in (before,after))
    if any(v.shape!=(4,) or not np.isfinite(v).all() or np.linalg.norm(v)<1e-8 for v in (q,r)):return None
    q=q/np.linalg.norm(q);r=r/np.linalg.norm(r)
    d=float(np.dot(q,r))
    if d<0:r=-r;d=-d
    d=float(np.clip(d,0,1));u=(frame-a)/(b-a);u=u*u*(3-2*u)
    if d>.9995:v=(1-u)*q+u*r
    else:
        t=math.acos(d);v=(math.sin((1-u)*t)*q+math.sin(u*t)*r)/math.sin(t)
    return {"frame":frame,"member":member,"side":side,"joint":joint,"quat_xyzw":(v/np.linalg.norm(v)).tolist(),"status":"inferred_occluded","evidence_frames":[a,b],"verified_measurement":False}

def self_test():
    a={"frame":0,"member":"M3","side":"L","joint":"index1","quat_xyzw":[0,0,0,1],"status":"verified_observed"}
    b={**a,"frame":10,"quat_xyzw":[0,0,1,0]}
    def trial(x=a,y=b,vis="reviewed_occluded"):return hidden_rotation(x,y,5,"M3","L","index1",vis)
    v=trial();assert v["status"]=="inferred_occluded" and not v["verified_measurement"] and abs(np.linalg.norm(v["quat_xyzw"])-1)<1e-9
    assert trial(vis="visible")==None and trial(vis="unknown")==None
    assert trial(y={**b,"member":"M2"})==None and trial(y={**b,"status":"candidate"})==None
    assert trial(y={**b,"frame":40})==None and trial(y=None)==None
    print("PASS occlusion policy: 7 checks")

def run(a):
    if (sha(a.source),sha(a.model))!=(SOURCE,MODEL):raise ValueError("source/model hash mismatch")
    anchors=json.loads(Path(a.anchors).read_text())
    if anchors["source_sha256"]!=SOURCE:raise ValueError("anchor source mismatch")
    keyframes=sorted(anchors["keyframes"],key=lambda r:r["frame"]);start,end=a.start,a.end
    if not keyframes[0]["frame"]<=start<end<=keyframes[-1]["frame"]+1 or end>1236:raise ValueError("unreviewed window")
    kf=[r["frame"] for r in keyframes]
    def prediction(f,m):return np.array([np.interp(f,kf,[r["members"][m][axis] for r in keyframes]) for axis in (0,1)])
    cv2.setNumThreads(1);pose=RTMPose(onnx_model=a.model,model_input_size=(192,256),backend="onnxruntime",device="cpu")
    cap=cv2.VideoCapture(a.source);cap.set(cv2.CAP_PROP_POS_FRAMES,start);stats={m:{"candidate_frames":0,"withheld_frames":0,"body_points":0,"hand_points":0,"foot_points":0} for m in MEMBERS};calls=0
    with Path(a.output).open("x",encoding="utf8") as fp:
        for f in range(start,end):
            ok,im=cap.read()
            if not ok or im.shape[:2]!=(1372,1232):raise ValueError("decode mismatch")
            centers={m:prediction(f,m) for m in MEMBERS};stage=im[220:907]
            boxes=[[max(0,x-w),max(0,y-220-150),min(1232,x+w),670] for x,y in centers.values() for w in (120,165)]
            points,scores=pose(stage,bboxes=boxes);calls+=len(boxes)
            if points.shape!=(8,133,2):raise ValueError("pose shape")
            points[:,:,1]+=220;proposals={}
            for k,m in enumerate(MEMBERS):
                p=points[2*k:2*k+2];s=scores[2*k:2*k+2]
                valid=np.isfinite(p).all(axis=2)&np.isfinite(s)&(s>=.5)&(p[:,:,0]>=0)&(p[:,:,0]<1232)&(p[:,:,1]>=220)&(p[:,:,1]<907)
                heads=[p[i,:5][valid[i,:5]] for i in range(2)]
                if any(len(h)<2 for h in heads):continue
                head=np.mean([h.mean(axis=0) for h in heads],axis=0)
                d=float(np.linalg.norm(head-centers[m]));rival=min(float(np.linalg.norm(head-v)) for j,v in centers.items() if j!=m)
                if d>65 or rival-d<30:continue
                delta=np.linalg.norm(p[0]-p[1],axis=1);agree=valid.all(axis=0)&(delta<=np.array([25]*17+[15]*116))
                if agree[5:13].sum()<4:continue
                pts=[{"xy":v.tolist(),"confidence_min":float(min(s[:,j])),"crop_delta_px":float(delta[j]),"status":"model_candidate"} if agree[j] else None for j,v in enumerate(p.mean(axis=0))]
                proposals[m]=(head,pts)
            conflict={m for m,(h,_) in proposals.items() if any(j!=m and np.linalg.norm(h-g)<65 for j,(g,_) in proposals.items())}
            row={"frame":f,"time_ticks":4*f,"clock_hz":120,"members":{}}
            for m in MEMBERS:
                accepted=m in proposals and m not in conflict;pts=proposals[m][1] if accepted else [None]*133
                c=stats[m];c["candidate_frames" if accepted else "withheld_frames"]+=1
                c["body_points"]+=sum(p is not None for p in pts[:17]);c["foot_points"]+=sum(p is not None for p in pts[17:23]);c["hand_points"]+=sum(p is not None for p in pts[91:133])
                row["members"][m]={"identity_status":"reviewed_roi_candidate_not_verified" if accepted else "withheld","points":pts,"hands_status":"ownership_and_visibility_unverified","inferred_rotations":[],"approved":False}
            fp.write(json.dumps(row,allow_nan=False,separators=(",",":"))+"\n")
            if f%15==0:print("frame",f,flush=True)
    cap.release()
    if sha(a.source)!=SOURCE:raise ValueError("source changed")
    report={"status":"admin_diagnostic_only","source_sha256":SOURCE,"model_sha256":MODEL,"anchors_sha256":sha(a.anchors),"output_sha256":sha(a.output),"frame_range":[start,end-1],"inferences":calls,"members":stats,"verified_pose_frames":0,"inferred_rotations":0}
    print(json.dumps(report,indent=2),flush=True)

if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--self-test",action="store_true")
    for k in ("source","model","anchors","output"):p.add_argument("--"+k)
    p.add_argument("--start",type=int,default=180);p.add_argument("--end",type=int,default=300)
    a=p.parse_args()
    if a.self_test:self_test()
    else:run(a)
