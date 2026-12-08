"""Independent DWPose whole-body candidate diagnostic; no game promotion."""
import argparse, hashlib, json, math
from pathlib import Path
import cv2
import numpy as np
SOURCE='7d874fb1b11dab4e45e1a8327aa60fc87486dfc936a2cea4f1149db4ed5f5feb'
# Stage-local approximate head guides and bounding boxes, not joint reference inputs.
GUIDES={0:(696,140,20,625),270:(710,190,40,650),350:(310,155,75,665),480:(300,130,20,625),660:(260,178,75,675),1043:(420,165,80,675)}
CHAINS=((5,7,9),(6,8,10),(11,13,15),(12,14,16))
REF={270:[[663,232],[651,235],[598,224],[748,233],[682,298],[642,239]],660:[[244,360],[193,437],[100,538],[313,357],[316,460],[350,616]]}
def digest(p):
    with open(p,'rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def point(p,s):
    return [round(float(v),2) for v in p] if np.isfinite(p).all() and np.isfinite(s) and s>=.5 and 0<=p[0]<1232 and 0<=p[1]<687 else None
def ordered(p):
    out=[]
    for pair in (CHAINS[:2],CHAINS[2:]):
        if any(p[c[0]] is None for c in pair):out.extend([None]*6);continue
        for c in sorted(pair,key=lambda c:p[c[0]][0]):out.extend([p[j] for j in c])
    return out
def accepted(a,b):
    out=[]
    for j in range(0,12,3):
        good=True
        for p,q in zip(a[j:j+3],b[j:j+3]):
            good=good and p is not None and q is not None and math.dist(p,q)<=25
            out.append([round((p[0]+q[0])/2,2),round((p[1]+q[1])/2,2)] if good else None)
    return out
def grade(p,ref):
    e=[None if u is None else round(math.dist(u,v),2) for u,v in zip(p,ref)]
    return dict(errors=e,pass_gate=len(e)==len(ref) and all(x is not None and x<=35 for x in e))
def self_test():
    a=[[100+i,200] for i in range(12)];b=[p.copy() for p in a];b[1]=[900,200]
    c=accepted(a,b);assert c[0]==a[0] and c[1:3]==[None,None] and c[3:]==a[3:]
    assert not grade(c[:6],a[:6])['pass_gate'];assert grade(a[:6],a[:6])['pass_gate']
    assert point([1232,0],.9) is None and point([2,2],.49) is None
    assert point([2,2],.5)==[2.,2.]
    p=[None]*133;assert ordered(p)==[None]*12
    print('6 synthetic gate assertions passed; no model inference')
def run(source,model,model_sha,output):
    assert digest(source)==SOURCE and digest(model)==model_sha
    from rtmlib import RTMPose
    cv2.setNumThreads(1)
    pose=RTMPose(onnx_model=str(model),model_input_size=(192,256),backend='onnxruntime',device='cpu')
    cap=cv2.VideoCapture(str(source));rows=[]
    try:
        assert round(cap.get(cv2.CAP_PROP_FRAME_COUNT))==1236 and abs(cap.get(cv2.CAP_PROP_FPS)-30)<.001
        for key,(hx,hy,top,bottom) in GUIDES.items():
            for f in range(max(0,key-2),key+3):
                if (f<350)!=(key<350):continue
                cap.set(cv2.CAP_PROP_POS_FRAMES,f);ok,im=cap.read();assert ok and im.shape[:2]==(1372,1232)
                stage=im[220:907];boxes=[[max(0,hx-w),top,min(1232,hx+w),bottom] for w in (125,180)]
                pts,scores=pose(stage,bboxes=boxes);assert pts.shape==(2,133,2) and scores.shape==(2,133)
                candidates=[]
                for ps,ss in zip(pts,scores):
                    p=[point(v,s) for v,s in zip(ps,ss)];head=[p[j] for j in range(5) if p[j] is not None]
                    head_ok=len(head)>=2 and math.dist(np.mean(head,axis=0),[hx,hy])<=75
                    candidates.append(dict(head_ok=bool(head_ok),points=p,scores=[round(float(s),4) if np.isfinite(s) else None for s in ss]))
                a,b=candidates;ag=accepted(ordered(a['points']),ordered(b['points'])) if a['head_ok'] and b['head_ok'] else [None]*12
                # COCO WholeBody 17:23 feet, 91:133 hands. Keep raw candidates only.
                row=dict(frame=f,keyframe=key,boxes=boxes,candidates=candidates,agreed_chain=ag,distal_status='raw_unverified_ownership')
                if f in REF:row['gate']=grade(ag[:6] if f==270 else ag[6:],REF[f])
                rows.append(row)
    finally:cap.release()
    stats=dict(frames=len(rows),pose_inferences=2*len(rows),agreed_points=sum(p is not None for r in rows for p in r['agreed_chain']))
    out=dict(status='diagnostic_only_no_promotion',source_sha256=SOURCE,model_sha256=model_sha,stats=stats,rows=rows,limitations=['Top-down DWPose; rough head guidance does not prove identity.','Confidence threshold is heuristic, score is not a calibrated probability.','Two crops share one model; prior approximate manual references score candidates only.','Distal points remain raw; no hand ownership, physical laterality, depth, rig or temporal accuracy validation.'])
    Path(output).write_text(json.dumps(out,separators=(',',':')));print(json.dumps(dict(stats=stats,gates=[dict(frame=r['frame'],**r['gate']) for r in rows if 'gate' in r])))
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--self-test',action='store_true')
    for x in ('source','model','model-sha','output'):p.add_argument('--'+x)
    a=p.parse_args()
    if a.self_test:self_test()
    elif all((a.source,a.model,a.model_sha,a.output)):run(a.source,a.model,a.model_sha,a.output)
    else:p.error('source, model, model-sha, output required')
