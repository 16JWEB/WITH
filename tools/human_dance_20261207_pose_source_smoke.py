"""Source-only regression diagnostic; never modifies existing candidate tracks."""
import argparse, json, math
from pathlib import Path
import cv2
import numpy as np
import human_dance_20261207_pose_v2 as v

# Approximate review references, indexed by model side only for this camera view.
# These are not proof of anatomical laterality.
REF={270:{14:[652,235],13:[665,299],16:[590,224],15:[642,239]},660:{26:[192,431],28:[103,538]}}

def run(source,baseline,model,output):
    if v.digest(source)!=v.SOURCE: raise ValueError('wrong source')
    b=json.loads(Path(baseline).read_text()); assert b['source_sha256']==v.SOURCE and len(b['M3'])==v.N
    cv2.setNumThreads(1); mp,det=v.detector(model); cap=cv2.VideoCapture(str(source)); rows=[]
    try:
        for f in (0,270,349,350,660):
            cap.set(cv2.CAP_PROP_POS_FRAMES,f); ok,im=cap.read(); assert ok and im.shape[:2]==(1372,v.W)
            stage=im[220:907]; head=b['M3'][f][0]['xy']; x0,y0,x1,y1=v.roi(head); crop=stage[y0:y1,x0:x1]
            res=det.detect(mp.Image(image_format=mp.ImageFormat.SRGB,data=cv2.cvtColor(crop,cv2.COLOR_BGR2RGB)))
            cand=[]
            for i,p in enumerate(res.pose_landmarks):
                c=v.candidate(p,res.pose_world_landmarks[i] if i<len(res.pose_world_landmarks) else None,crop,x0,y0)
                if c is not None:cand.append(c)
            idx,reason=v.select({'M3':head},cand); c=None if idx is None else cand[idx]
            errors={str(j):None if not c or not c['points'][j] else round(math.dist(c['points'][j]['xy'],xy),2) for j,xy in REF.get(f,{}).items()}
            rows.append(dict(frame=f,detected=len(res.pose_landmarks),accepted=c is not None,reason=reason,landmarks=sum(p is not None for p in c['points']) if c else 0,reference_error_px=errors,review_required=any(e is None or e>20 for e in errors.values())))
    finally:cap.release();det.close()
    data=dict(status='source_smoke_only',source_sha256=v.SOURCE,model_sha256=v.digest(model),baseline_sha256=v.digest(baseline),frames=rows,limitations=['Approximate 2D references, not ground truth','M3-only provisional head guide; competing member guides absent','No full-video inference, no release or motion retarget'])
    Path(output).write_text(json.dumps(data,indent=2));print(json.dumps(data))
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--source',required=True);p.add_argument('--baseline',required=True);p.add_argument('--model',required=True);p.add_argument('--output',required=True);a=p.parse_args();run(a.source,a.baseline,a.model,a.output)
