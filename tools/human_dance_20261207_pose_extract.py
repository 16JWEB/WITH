"""Stage 1B: conservative body pose candidates. Local authorized source only."""
import argparse, hashlib, json, math
from pathlib import Path
import numpy as np
from scipy.optimize import linear_sum_assignment

SOURCE = '7d874fb1b11dab4e45e1a8327aa60fc87486dfc936a2cea4f1149db4ed5f5feb'
MEMBERS = ('M1', 'M2', 'M3', 'M4')
N, W, H, CUT = 1236, 1232, 687, 350

def digest(path):
    with open(path,'rb') as f: return hashlib.file_digest(f,'sha256').hexdigest()

def assign(anchors, detections, radius=65., margin=18.):
    """Unique assignment; abstain on missing anchors and ambiguous matches."""
    ids = [m for m in MEMBERS if anchors.get(m) is not None]
    if not ids or not detections: return {}
    costs=np.array([[math.dist(anchors[m][:2],d) for d in detections] for m in ids])
    n=len(detections)
    extended=np.concatenate([costs,np.full((len(ids),len(ids)),radius)],axis=1)
    rr,cc=linear_sum_assignment(extended)
    result={}
    for i,j in zip(rr,cc):
        if j>=n or costs[i,j]>=radius: continue
        row=np.delete(costs[i],j); col=np.delete(costs[:,j],i)
        if (len(row) and row.min()-costs[i,j]<margin) or (len(col) and col.min()-costs[i,j]<margin): continue
        result[ids[i]]=int(j)
    return result

def load_anchors(path):
    raw=json.loads(Path(path).read_text(encoding='utf-8'))
    if raw.get('source_sha256')!=SOURCE or raw.get('cut_frame')!=CUT or raw.get('fps')!=30: raise ValueError('anchor provenance mismatch')
    tracks=raw['head_candidates']
    if set(tracks)!=set(MEMBERS) or any(len(t)!=N for t in tracks.values()): raise ValueError('anchor shape')
    for t in tracks.values():
        for p in t:
            if p is not None and (len(p)!=3 or not (0<=p[0]<W and 0<=p[1]<H) or p[2] not in ('manual_coarse','bidirectional_flow_candidate')): raise ValueError('invalid anchor')
    return tracks

def extract(source, anchors, model, output):
    import cv2
    import mediapipe as mp
    if digest(source)!=SOURCE: raise ValueError('wrong source video')
    tracks=load_anchors(anchors)
    model_sha=digest(model)
    opts=mp.tasks.vision.PoseLandmarkerOptions(base_options=mp.tasks.BaseOptions(model_asset_path=str(model)),running_mode=mp.tasks.vision.RunningMode.IMAGE,num_poses=8,min_pose_detection_confidence=.5,min_pose_presence_confidence=.5)
    cap=cv2.VideoCapture(str(source)); frames={m:[] for m in MEMBERS}; f=0
    try:
        with mp.tasks.vision.PoseLandmarker.create_from_options(opts) as detector:
            while True:
                ok,im=cap.read()
                if not ok: break
                if f>=N or im.shape[:2]!=(1372,W): raise ValueError('source frame shape/count mismatch')
                crop=im[220:907,:]; rgb=cv2.cvtColor(crop,cv2.COLOR_BGR2RGB)
                result=detector.detect(mp.Image(image_format=mp.ImageFormat.SRGB,data=rgb))
                heads=[]; bodies=[]
                for pose in result.pose_landmarks:
                    def valid(p): return (p.visibility or 0)>=.55 and (p.presence or 0)>=.55 and 0<=p.x<1 and 0<=p.y<1
                    face=[pose[i] for i in (0,2,5,7,8) if valid(pose[i])]
                    if len(face)<2: continue
                    head=(float(np.mean([p.x for p in face])*W),float(np.mean([p.y for p in face])*H))
                    # Reject non-blue torso candidates conservatively; lighting can cause abstentions.
                    shoulders=[pose[i] for i in (11,12)]; hips=[pose[i] for i in (23,24)]
                    if not all(valid(p) for p in shoulders+hips): continue
                    x=int(np.mean([p.x for p in shoulders+hips])*W); y=int((.7*np.mean([p.y for p in shoulders])+.3*np.mean([p.y for p in hips]))*H)
                    patch=crop[max(0,y-18):min(H,y+19),max(0,x-18):min(W,x+19)]
                    if not patch.size: continue
                    hsv=cv2.cvtColor(patch,cv2.COLOR_BGR2HSV)
                    blue=float(np.mean((hsv[:,:,0]>=80)&(hsv[:,:,0]<=135)&(hsv[:,:,1]>=55)))
                    if blue<.08: continue
                    points=[[round(p.x*W,2),round(p.y*H,2),round(float(p.visibility),3),round(float(p.presence),3)] if valid(p) else None for p in pose]
                    heads.append(head); bodies.append({'joints':points,'blue_fraction':round(blue,3)})
                matched=assign({m:tracks[m][f] for m in MEMBERS},heads)
                for m in MEMBERS:
                    row=None if m not in matched else dict(bodies[matched[m]],anchor_kind=tracks[m][f][2],identity_status='candidate_unverified')
                    frames[m].append(row)
                f+=1
                if f%100==0: print(f'frames {f}/{N}',flush=True)
    finally: cap.release()
    if f!=N: raise ValueError(f'expected {N}, decoded {f}')
    coverage={m:sum(r is not None for r in rows) for m,rows in frames.items()}
    data={'status':'model_body_candidates_not_validated_motion','source_sha256':SOURCE,'model_sha256':model_sha,'fps':30,'cut_frame':CUT,'crop':[0,220,W,H],'coordinate_convention':'MediaPipe landmark indices on mirrored source; anatomical laterality not confirmed; no physical motion across edit','primary':'M3','tracks':frames,'coverage':coverage,'limitations':['identity and pose require visual review','missing anchors/occlusions remain null','no detailed hand/finger angles or calibrated depth','no solo replacement applied; original tracks separate','not a playable animation']}
    Path(output).write_text(json.dumps(data,separators=(',',':')),encoding='utf-8'); print(json.dumps(coverage))

def self_test(anchors=None):
    assert assign({'M1':[10,10],'M3':[200,20]},[(200,20),(10,10)])=={'M1':1,'M3':0}
    assert assign({'M3':[10,10]},[(10,10),(15,10)])=={}
    assert assign({'M1':[10,10],'M3':[12,10]},[(11,10)])=={}
    assert assign({'M3':None},[(10,10)])=={}
    assert assign({'M3':[10,10]},[(100,100)])=={}
    print('5 synthetic assignment checks passed')
    if anchors:
        t=load_anchors(anchors); total=0; matched=0
        for f in range(N):
            a={m:t[m][f] for m in MEMBERS}; expected=[m for m in reversed(MEMBERS) if a[m] is not None]
            d=[a[m][:2] for m in expected]; r=assign(a,d); total+=len(d); matched+=len(r)
            assert len(set(r.values()))==len(r) and all(expected[j]==m for m,j in r.items())
        print(f'actual anchor data, simulated detections only: {matched}/{total} correctly assigned, no false assignments')

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--source');p.add_argument('--anchors');p.add_argument('--model');p.add_argument('--output');p.add_argument('--self-test',action='store_true');a=p.parse_args()
    if a.self_test:self_test(a.anchors)
    elif all((a.source,a.anchors,a.model,a.output)):extract(a.source,a.anchors,a.model,a.output)
    else:p.error('source, anchors, model, output required')
