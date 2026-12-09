#!/usr/bin/env python3
"""R21 independent local source inference; do not upload original footage.

Run with the user's 600x600 M3-only source, its hash-bound ROI JSON and locally
obtained MediaPipe pose/hand .task models. IMAGE mode intentionally detects
multiple people independently in every frame instead of tracking the first person.
The ROI is a human-reviewed identity candidate, not ground-truth pose.
Output JSONL contains measured model candidates, explicit rejection reasons,
and missing points; never fills gaps or writes release motion automatically.
"""
import argparse, hashlib, json, math
from pathlib import Path

def sha256(path):
    h=hashlib.sha256()
    with open(path,'rb') as f:
        for block in iter(lambda:f.read(1024*1024),b''): h.update(block)
    return h.hexdigest()

def dist(a,b):
    return math.hypot(a[0]-b[0],a[1]-b[1])

def rank_pose(candidates, head, waist, scale, uncertain=False):
    if uncertain: return None,'identity_review_required'
    scored=[]
    for i,points in enumerate(candidates):
        if len(points)!=33: continue
        ids=(0,11,12,23,24)
        if any(len(points[j])<3 or not all(math.isfinite(v) for v in points[j][:3]) or points[j][2]<.40 for j in ids): continue
        nose=points[0]
        # Waist reference is clothing waist, not exactly pelvis: tolerate y.
        hips=[(points[23][k]+points[24][k])/2 for k in range(2)]
        shoulders=[(points[11][k]+points[12][k])/2 for k in range(2)]
        torso=max(10,dist(hips,shoulders))
        projected_waist=[hips[k]+.22*(shoulders[k]-hips[k]) for k in range(2)]
        h=dist(nose,head); w=dist(projected_waist,waist)
        if h>.48*scale or w>.55*scale or not .35*scale<torso<1.2*scale: continue
        scored.append((.6*h+.4*w,i))
    scored.sort()
    if not scored:return None,'no_supported_candidate'
    if len(scored)>1 and scored[1][0]-scored[0][0]<.12*scale:return None,'ambiguous_person'
    return scored[0][1],'model_candidate'

def test():
    p=[[300,150,1] for _ in range(33)]
    p[11]=[270,190,1];p[12]=[330,190,1]
    p[23]=[280,300,1];p[24]=[320,300,1]
    other=[[x+140,y,c] for x,y,c in p]
    assert rank_pose([other,p],[300,150],[300,276],150)==(1,'model_candidate')
    assert rank_pose([p,p],[300,150],[300,276],150)[1]=='ambiguous_person'
    assert rank_pose([p],[300,150],[300,276],150,True)[0] is None
    assert rank_pose([other],[300,150],[300,276],150)[0] is None

def run(args):
    import cv2
    import mediapipe as mp
    import numpy as np
    from mediapipe.tasks import python
    from mediapipe.tasks.python import vision
    roi=json.loads(Path(args.roi).read_text(encoding='utf-8'))
    if roi.get('schema')!='WITH_M3_R21_SOURCE_ROI_V1' or sha256(args.video)!=roi.get('source_sha256'):
        raise ValueError('ROI and source hash mismatch')
    rows=roi['frames']
    if len(rows)!=1236 or roi.get('image_size')!=[600,600] or [r['frame'] for r in rows]!=list(range(1236)):
        raise ValueError('invalid source timeline')
    cap=cv2.VideoCapture(args.video)
    if abs(cap.get(cv2.CAP_PROP_FPS)-30)>.01:raise ValueError('30 FPS required')
    po=vision.PoseLandmarkerOptions(base_options=python.BaseOptions(model_asset_path=args.pose),running_mode=vision.RunningMode.IMAGE,num_poses=4,min_pose_detection_confidence=.5,min_pose_presence_confidence=.5,output_segmentation_masks=True)
    ho=vision.HandLandmarkerOptions(base_options=python.BaseOptions(model_asset_path=args.hand),running_mode=vision.RunningMode.IMAGE,num_hands=2,min_hand_detection_confidence=.5,min_hand_presence_confidence=.5)
    meta={'schema':'WITH_M3_R21_INDEPENDENT_MODEL_CANDIDATES_V1','source_sha256':roi['source_sha256'],'pose_model_sha256':sha256(args.pose),'hand_model_sha256':sha256(args.hand),'fps':30,'source_frames':1236,'donor_exception_review':roi.get('donor_exception_review'),'coordinates':'source pixels; model z not measured depth','warning':'provisional model candidates; identity, occlusion and depth require review'}
    out=Path(args.output)
    if out.exists():raise FileExistsError('choose a new output file; do not overwrite evidence')
    with vision.PoseLandmarker.create_from_options(po) as pose, vision.HandLandmarker.create_from_options(ho) as hand, out.open('x',encoding='utf-8') as sink:
        sink.write(json.dumps(meta)+'\n')
        for f,row in enumerate(rows):
            ok,im=cap.read()
            if not ok or im.shape[:2]!=(600,600):raise ValueError(f'invalid video frame {f}')
            rgb=cv2.cvtColor(im,cv2.COLOR_BGR2RGB)
            result=pose.detect(mp.Image(image_format=mp.ImageFormat.SRGB,data=rgb))
            allp=[[[p.x*600,p.y*600,min(p.visibility or 0,p.presence or 0)] for p in pp] for pp in result.pose_landmarks]
            head,waist=row['points']; scale=max(50,dist(head,waist))
            i,reason=rank_pose(allp,head,waist,scale,row.get('identity_uncertain',False))
            record={'frame':f,'status':reason,'candidate_count':len(allp),'roi_status':row['status'],'pose':None,'hands':[],'mask':None}
            if i is not None:
                landmarks=result.pose_landmarks[i]
                record['pose']=[[p.x*600,p.y*600,p.z*600,p.visibility,p.presence] for p in landmarks]
                # A segmentation mask is a model foreground candidate, not anatomy.
                if result.segmentation_masks and i<len(result.segmentation_masks):
                    mask=result.segmentation_masks[i].numpy_view()>.5
                    yy,xx=np.where(mask)
                    if len(xx):record['mask']={'bbox_normalized':[float(xx.min()/mask.shape[1]),float(yy.min()/mask.shape[0]),float((xx.max()+1)/mask.shape[1]),float((yy.max()+1)/mask.shape[0])],'area_fraction':float(mask.mean())}
                for side,j,otherj in [('left',15,16),('right',16,15)]:
                    w=allp[i][j]; other=allp[i][otherj]
                    if w[2]<.5:continue
                    radius=int(max(45,min(105,.55*scale)))
                    x0=max(0,int(w[0])-radius);y0=max(0,int(w[1])-radius);x1=min(600,int(w[0])+radius);y1=min(600,int(w[1])+radius)
                    if x1-x0<20 or y1-y0<20:continue
                    crop=np.ascontiguousarray(rgb[y0:y1,x0:x1])
                    hr=hand.detect(mp.Image(image_format=mp.ImageFormat.SRGB,data=crop))
                    choices=[]
                    for pp in hr.hand_landmarks:
                        if len(pp)!=21:continue
                        q=[[x0+p.x*(x1-x0),y0+p.y*(y1-y0),p.z*(x1-x0)] for p in pp]
                        err=dist(q[0],w)
                        if err<min(28,.23*scale) and (other[2]<.5 or err+8<dist(q[0],other)):choices.append((err,q))
                    choices.sort(key=lambda v:v[0])
                    if not choices or len(choices)>1 and choices[1][0]-choices[0][0]<8:continue
                    err,q=choices[0];record['hands'].append({'side':side,'wrist_error_px':err,'points':q,'source':'independent_hand_model_candidate'})
            sink.write(json.dumps(record,allow_nan=False,separators=(',',':'))+'\n')
            if f%30==0:sink.flush()
    cap.release()

if __name__=='__main__':
    test()
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--self-test',action='store_true')
    for k in ['video','roi','pose','hand','output']:p.add_argument('--'+k)
    a=p.parse_args()
    if a.self_test:print('identity selection: four fixtures passed')
    elif all(getattr(a,k) for k in ['video','roi','pose','hand','output']):run(a)
    else:p.error('provide video, roi, pose, hand and output or --self-test')
