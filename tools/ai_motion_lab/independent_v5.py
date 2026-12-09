"""Independent RTMPose 2D evidence; never fabricate 3D joints or overwrite V4."""
import argparse, json, os
from pathlib import Path
import cv2
import numpy as np
import onnxruntime as ort
from extract_video import digest,probe
from refine_hands import make_slots
MEAN=np.array([123.675,116.28,103.53],np.float32)
STD=np.array([58.395,57.12,57.375],np.float32)
COCO_MAP={5:11,6:12,7:13,8:14,9:15,10:16,11:23,12:24,13:25,14:26,15:27,16:28}
PALM=[0,5,9,13,17]
def read(p):return [json.loads(l) for l in p.open()]
def load(source,v3,v4):
    m=json.loads((v4/'pipeline-report.json').read_text())
    if digest(source)!=m['source_sha256']:raise ValueError('source hash mismatch')
    for root,hashes in ((v3,m['baseline_sha256']),(v4,m['files_sha256'])):
        for n,s in hashes.items():
            if digest(root/n)!=s:raise ValueError('baseline hash '+n)
    stream,ts=probe(source);base=read(v4/'preview.jsonl');raw=read(v3/'roi-observations.jsonl');retry=read(v4/'retry-observations.jsonl')
    if len(base)!=len(ts) or any(r['frame']!=i or abs(r['source_pts_seconds']-ts[i])>1e-5 for i,r in enumerate(base)):raise ValueError('timestamps')
    raw_by={r['frame']:r for r in raw};retry_by={r['frame']:r for r in retry}
    if len(raw_by)!=len(raw) or set(raw_by)!=set(retry_by):raise ValueError('raw/retry coverage')
    hands={}
    for r in raw:
        i=r['frame']
        for h in r['refined_hands']+retry_by[i]['additions']:hands[i,h['owner_track_id'],h['owner_pose_side']]=h
        for h in retry_by[i]['alternates']:
            tid=h['owner_track_id'];side=h['owner_pose_side']
            c=next((c for c in base[i]['motion_candidates'] if c['track_id']==tid),{})
            if any(x['side']==side and x.get('v4_observation')=='alternate_reinference_candidate' for x in c.get('hand_geometry_separate_model_space',[])):hands[i,tid,side]=h
    ht=set();bt=set();missing=set()
    for r in raw:
        i=r['frame']
        for c in base[i]['motion_candidates']:
            tid=c['track_id']
            if c.get('v4_track_evidence',{}).get('status')=='spatial_jump_review':bt.add((i,tid))
            for h in c['hand_geometry_separate_model_space']:
                if h.get('rotation_continuity_status')=='large_change_review':ht.add((i,tid,h['side']))
        for slot in r['missing_hand_slots']:
            k=(i,slot['track_id'],slot['side'])
            if k not in hands:missing.add(k)
    return m,base,raw_by,hands,ht,bt,missing,int(stream['width']),int(stream['height'])
class Model:
    def __init__(self,path,w,h,n):
        opt=ort.SessionOptions();opt.intra_op_num_threads=1;opt.inter_op_num_threads=1
        self.s=ort.InferenceSession(str(path),sess_options=opt,providers=['CPUExecutionProvider']);self.w=w;self.h=h;self.n=n
        if self.s.get_providers()!=['CPUExecutionProvider']:raise ValueError('CPU provider required')
    def infer(self,frame,box,pad=1.25,rgb=False):
        x,y,X,Y=map(float,box);cx=(x+X)/2;cy=(y+Y)/2
        width=max(2.,X-x,(Y-y)*self.w/self.h)*pad;height=width*self.h/self.w;left=cx-width/2;top=cy-height/2
        affine=np.array([[self.w/width,0,-left*self.w/width],[0,self.h/height,-top*self.h/height]],np.float32)
        tile=cv2.warpAffine(frame,affine,(self.w,self.h),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT)
        if rgb:tile=tile[:,:,::-1]
        z=((tile.astype(np.float32)-MEAN)/STD).transpose(2,0,1)[None].copy();sx,sy=self.s.run(None,{self.s.get_inputs()[0].name:z})
        if sx.shape!=(1,self.n,self.w*2) or sy.shape!=(1,self.n,self.h*2) or not np.isfinite(sx).all() or not np.isfinite(sy).all():raise ValueError('SimCC output shape')
        p=np.column_stack([sx[0].argmax(1)/2/self.w*width+left,sy[0].argmax(1)/2/self.h*height+top]);score=np.minimum(sx[0].max(1),sy[0].max(1));return p,score

def points(h,w,height):return np.array([p['xyz'][:2] if p is not None else [float('nan')]*2 for p in h['normalized']])*[w,height]
def vecangle(a,b):
    d=np.linalg.norm(a)*np.linalg.norm(b)
    return None if not np.isfinite(d) or d<1e-6 else float(np.degrees(np.arccos(np.clip(np.dot(a,b)/d,-1,1))))
def hand_box(slot,old,w,h):
    if old is not None:
        p=points(old,w,h);p=p[np.isfinite(p).all(1)]
        if len(p)>=10:
            lo=p.min(0);hi=p.max(0);c=(lo+hi)/2;r=max(9.,max(hi-lo)/2);return [*(c-r),*(c+r)]
    center=slot['wrist']+.28*(slot['wrist']-slot['elbow']);r=max(12.,.68*slot['radius']);return [*(center-r),*(center+r)]
def hand_evidence(model,frame,slot,slots,old,w,h):
    box=hand_box(slot,old,w,h);p,s=model.infer(frame,box,1.25);q,t=model.infer(frame,box,1.50)
    valid=(s>=.35)&(t>=.35);scale=float(np.linalg.norm(p[9]-p[0]));scale2=float(np.linalg.norm(q[9]-q[0]));err=float(np.median(np.linalg.norm(p[valid]-q[valid],axis=1)))/max(scale,scale2,1) if valid.any() else None
    wrist=float(np.linalg.norm(p[0]-slot['wrist'])/slot['radius']);rivals=[float(np.linalg.norm(p[0]-x['wrist'])/max(1,x['radius'])) for x in slots if (x['track_id'],x['side'])!=(slot['track_id'],slot['side'])]
    in_frame=bool(np.all((p[:,0]>=0)&(p[:,0]<w)&(p[:,1]>=0)&(p[:,1]<h)))
    good=bool(valid.sum()>=15 and valid[PALM].all() and 5<=scale<=slot['radius']*1.4 and .6<=scale2/scale<=1.6 and err is not None and err<=.25 and wrist<=.38 and (not rivals or min(rivals)-wrist>=.12) and in_frame)
    r={'track_id':slot['track_id'],'side':slot['side'],'status':'independent_2d_candidate' if good else 'unconfirmed','quality':{'shared_points':int(valid.sum()),'mean_score':float(s.mean()),'median_scale_agreement':err,'wrist_distance_ratio':wrist,'palm_pixels':scale},'points_xy':p.tolist(),'simcc_scores':s.tolist(),'second_scale_xy':q.tolist(),'second_scale_scores':t.tolist()}
    if old is not None:
        a=points(old,w,h);v=(s>=.35)&np.isfinite(a).all(1);scale=max(1,float(np.linalg.norm(a[9]-a[0])))
        r['mediapipe_comparison']={'common_points':int(v.sum()),'normalized_median_distance':float(np.median(np.linalg.norm(p[v]-a[v],axis=1))/scale) if v.any() else None,'palm_image_direction_difference_deg':vecangle(p[9]-p[0],a[9]-a[0])}
    return r


def hand_evidence_v8_rgb(model,frame,slot,slots,old,w,h):
    """Opt-in paired RGB ROI evidence. No thresholds relaxed; no missing MP reference promoted."""
    box=hand_box(slot,old,w,h)
    p,s=model.infer(frame,box,1.5,rgb=True)
    q,t=model.infer(frame,box,1.75,rgb=True)
    valid=(s>=.35)&(t>=.35)
    scale=float(np.linalg.norm(p[9]-p[0]));scale2=float(np.linalg.norm(q[9]-q[0]))
    err=float(np.median(np.linalg.norm(p[valid]-q[valid],axis=1)))/max(scale,scale2,1) if valid.any() else None
    def owner(x):
        d=float(np.linalg.norm(x-slot['wrist'])/max(1.,slot['radius']))
        rivals=[float(np.linalg.norm(x-v['wrist'])/max(1.,v['radius'])) for v in slots if (v['track_id'],v['side'])!=(slot['track_id'],slot['side'])]
        return bool(d<=.38 and (not rivals or min(rivals)-d>=.12)),d
    g1,d1=owner(p[0]);g2,d2=owner(q[0])
    in_frame=bool(np.all((p>=0)&(p<[w,h])) and np.all((q>=0)&(q<[w,h])))
    referr=None
    if old is not None:
        a=points(old,w,h)
        if np.isfinite(a).all():
            referr=float(np.median(np.maximum(np.linalg.norm(p-a,axis=1),np.linalg.norm(q-a,axis=1)))/max(1.,float(np.linalg.norm(a[9]-a[0]))))
    good=bool(g1 and g2 and in_frame and 5<=scale<=1.4*slot['radius'] and .6<=scale2/scale<=1.6 and valid.sum()>=15 and valid[PALM].all() and err is not None and err<=.25 and referr is not None and referr<=.25)
    return {'track_id':slot['track_id'],'side':slot['side'],'status':'independent_2d_candidate' if good else 'unconfirmed','quality':{'shared_points':int(valid.sum()),'mean_score':float(s.mean()),'median_scale_agreement':err,'wrist_distance_ratio':d1,'second_wrist_distance_ratio':d2,'palm_pixels':scale,'both_owner_gate':g1 and g2,'reference_median_error':referr},'points_xy':p.tolist(),'simcc_scores':s.tolist(),'second_scale_xy':q.tolist(),'second_scale_scores':t.tolist(),'rgb_roi_pads':[1.5,1.75],'physical_depth_verified':False}

def body_evidence(model,frame,pose,w,h):
    a=points(pose,w,h);box=pose.get('source_roi_xyxy')
    if not box:
        v=a[np.isfinite(a).all(1)];box=[*v.min(0),*v.max(0)]
    p,s=model.infer(frame,box,1.0);torso=[5,6,11,12];mp=a[[COCO_MAP[i] for i in torso]];rt=p[torso];scale=max(1,float(np.linalg.norm(mp[:2].mean(0)-mp[2:].mean(0))))
    common=[i for i in COCO_MAP if s[i]>=.35 and np.isfinite(a[COCO_MAP[i]]).all()]
    valid=bool(np.all(s[torso]>=.35) and np.isfinite(mp).all() and np.linalg.norm(rt[:2].mean(0)-rt[2:].mean(0))>5)
    return {'track_id':pose['track_id'],'status':'independent_2d_candidate' if valid else 'unconfirmed','points_xy':p.tolist(),'simcc_scores':s.tolist(),'torso_center_xy':rt.mean(0).tolist() if valid else None,'torso_scale_px':float(np.linalg.norm(rt[:2].mean(0)-rt[2:].mean(0))) if valid else None,'mp_torso_center_xy':mp.mean(0).tolist() if np.isfinite(mp).all() else None,'mp_torso_scale_px':scale,'common_body_points':len(common),'normalized_median_distance':float(np.median([np.linalg.norm(p[i]-a[COCO_MAP[i]]) for i in common])/scale) if common else None}

def infer(a):
    m,base,raw,hands,ht,bt,missing,w,h=load(a.source,a.v3,a.v4)
    if a.start>a.end or a.output.exists():raise ValueError('invalid chunk')
    hand_targets={k for i,t,s in ht for k in ((i,t,s),(i-1,t,s))};body_targets={k for i,t in bt for k in ((i,t),(i-1,t))};hand_targets|={k for j,k in enumerate(sorted(missing)) if j%a.missing_stride==0}
    cap=cv2.VideoCapture(str(a.source));cap.set(cv2.CAP_PROP_ORIENTATION_AUTO,0);cv2.setNumThreads(1)
    hm=Model(a.hand_model,256,256,21);bm=Model(a.body_model,192,256,17)
    tmp=a.output.with_suffix('.tmp');a.output.parent.mkdir(parents=True,exist_ok=True)
    with tmp.open('x') as f:
        for i in range(a.end+1):
            ok,frame=cap.read()
            if not ok or frame.shape[:2]!=(h,w):raise ValueError('decode')
            if i<a.start or i not in raw:continue
            row=raw[i];slots=make_slots(row,w,h);hs=[];bs=[]
            for slot in slots:
                k=(i,slot['track_id'],slot['side'])
                if k in hand_targets:hs.append(hand_evidence(hm,frame,slot,slots,hands.get(k),w,h))
            for p in row['poses']:
                if (i,p['track_id']) in body_targets:bs.append(body_evidence(bm,frame,p,w,h))
            f.write(json.dumps({'frame':i,'source_pts_seconds':base[i]['source_pts_seconds'],'shot_id':base[i]['shot_id'],'hands':hs,'bodies':bs},allow_nan=False,separators=(',',':'))+'\n');f.flush()
    cap.release()
    if digest(a.source)!=m['source_sha256']:raise ValueError('source changed')
    os.rename(tmp,a.output)
def main():
    p=argparse.ArgumentParser(description=__doc__)
    for k in ('source','v3','v4','hand-model','body-model','output'):p.add_argument('--'+k,type=Path,required=True)
    p.add_argument('--start',type=int,required=True);p.add_argument('--end',type=int,required=True);p.add_argument('--missing-stride',type=int,default=1);a=p.parse_args()
    if a.missing_stride<1:raise ValueError('stride')
    infer(a)
if __name__=='__main__':main()
