"""Private FIRESTARTER source inference, body-only first pass.
Reuse offline MediaPipe Full, retain timestamp and confidence; never upload source.
Run with local source, verified model, output directory outside checkout.
"""
import argparse, hashlib, json, subprocess, time
from pathlib import Path
import cv2
import mediapipe as mp
from mediapipe.tasks.python import BaseOptions, vision
CORE=[11,12,13,14,15,16,23,24,25,26,27,28,29,30,31,32]
EDGES=[(11,12),(11,13),(13,15),(12,14),(14,16),(11,23),(12,24),(23,24),(23,25),(25,27),(27,29),(29,31),(24,26),(26,28),(28,30),(30,32),(0,7),(0,8),(15,17),(15,19),(15,21),(16,18),(16,20),(16,22)]
def sha(p):
    with p.open('rb') as f: return hashlib.file_digest(f,'sha256').hexdigest()
def run(src,model,out,roi,expected_frames,expected_model_sha):
    if out.resolve().is_relative_to(Path(__file__).resolve().parents[2]): raise ValueError('private output outside repository required')
    if sha(model)!=expected_model_sha: raise ValueError('model hash mismatch')
    source_hash=sha(src)
    out.mkdir(parents=True,exist_ok=False);cv2.setNumThreads(1)
    pts=[float(x['best_effort_timestamp_time']) for x in json.loads(subprocess.check_output(['ffprobe','-v','error','-select_streams','v:0','-show_frames','-show_entries','frame=best_effort_timestamp_time','-of','json',str(src)]))['frames']]
    if len(pts)!=expected_frames or not all(y>x for x,y in zip(pts,pts[1:])): raise ValueError('source frame coverage')
    cap=cv2.VideoCapture(str(src));w,h=map(int,[cap.get(3),cap.get(4)]);fps=cap.get(5)
    x,y,X,Y=roi
    if not 0<=x<X<=w or not 0<=y<Y<=h: raise ValueError('invalid ROI')
    options=vision.PoseLandmarkerOptions(base_options=BaseOptions(model_asset_path=str(model)),running_mode=vision.RunningMode.IMAGE,num_poses=1)
    def infer(det,frame,box):
        x,y,X,Y=box
        r=det.detect(mp.Image(image_format=mp.ImageFormat.SRGB,data=cv2.cvtColor(frame[y:Y,x:X],cv2.COLOR_BGR2RGB)))
        if not r.pose_landmarks: return None
        n,m=r.pose_landmarks[0],r.pose_world_landmarks[0]
        if len(n)!=33 or len(m)!=33: raise ValueError('landmark count')
        return [dict(xy=[(x+v.x*(X-x))/w,(y+v.y*(Y-y))/h],model_z=v.z*(X-x)/w,visibility=v.visibility,presence=v.presence,world=[q.x,q.y,q.z]) for v,q in zip(n,m)]
    def score(p): return sum(min(p[i]['visibility'],p[i]['presence']) for i in CORE) if p else -1
    counts=dict(frames=0,pose_frames=0,core_visible=0,core_total=0,fallback=0)
    writer=cv2.VideoWriter(str(out/'overlay_raw.mp4'),cv2.VideoWriter_fourcc(*'mp4v'),fps,(w*2,h))
    if not writer.isOpened(): raise RuntimeError('cannot create overlay')
    start=time.monotonic();missing=[]
    try:
        with vision.PoseLandmarker.create_from_options(options) as det,(out/'pose.jsonl').open('w') as f:
            for i,t in enumerate(pts):
                ok,frame=cap.read()
                if not ok or frame.shape[:2]!=(h,w): raise ValueError('decode mismatch')
                box=roi;p=infer(det,frame,box)
                if score(p)<9:
                    alt=infer(det,frame,(0,0,w,h));counts['fallback']+=1
                    if score(alt)>score(p):p=alt;box=(0,0,w,h)
                counts['frames']+=1;counts['core_total']+=len(CORE);image=frame.copy()
                if p:
                    counts['pose_frames']+=1;counts['core_visible']+=sum(min(p[j]['visibility'],p[j]['presence'])>=.5 for j in CORE)
                    xy=[(round(v['xy'][0]*w),round(v['xy'][1]*h)) if min(v['visibility'],v['presence'])>=.5 else None for v in p]
                    for j,k in EDGES:
                        if xy[j] is not None and xy[k] is not None:cv2.line(image,xy[j],xy[k],(30,225,255),2,cv2.LINE_AA)
                    for v in xy:
                        if v is not None:cv2.circle(image,v,3,(30,255,80),-1,cv2.LINE_AA)
                else:missing.append(i)
                f.write(json.dumps(dict(frame=i,source_pts_seconds=t,relative_seconds=t-pts[0],roi=box,pose=p),allow_nan=False,separators=(',',':'))+'\n')
                cv2.putText(frame,'SOURCE',(10,35),0,.75,(255,255,255),2)
                cv2.putText(image,f'AI POSE {i:03d} | {t-pts[0]:.3f}s',(10,35),0,.68,(255,255,255),2)
                writer.write(cv2.hconcat([frame,image]))
            if cap.read()[0] or sha(src)!=source_hash:raise ValueError('source changed or unexpected frames')
    finally:cap.release();writer.release()
    report=dict(counts=counts,missing_frames=missing,elapsed_s=time.monotonic()-start,fps=fps,source_sha256=source_hash,model_sha256=sha(model),status='single_model_candidate',limitations=['33 body landmarks, not 21 finger landmarks','model depth is not calibrated 3D','no independent corroboration or retargeting'])
    (out/'report.json').write_text(json.dumps(report,indent=2));print(report)
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    for k in ('source','model','output'):p.add_argument('--'+k,type=Path,required=True)
    p.add_argument('--roi',nargs=4,type=int,required=True)
    p.add_argument('--frames',type=int,default=481)
    p.add_argument('--model-sha256',required=True)
    a=p.parse_args();run(a.source,a.model,a.output,tuple(a.roi),a.frames,a.model_sha256)
