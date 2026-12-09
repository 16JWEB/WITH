"""Offline bidirectional optical-flow evidence for short hand gaps and body jumps.
Never overwrite a measured landmark or export estimated 3D as observation.
"""
import argparse, hashlib, json, math
from pathlib import Path
from collections import Counter, defaultdict
import cv2
import numpy as np

def sha(p):
    with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def read(p):return [json.loads(l) for l in p.open()]
def report(p):return json.loads((p/'pipeline-report.json').read_text())
def verify(p,m,names):
    for name in names:
        value=m['files_sha256'][name]
        if sha(p/name)!=value:raise ValueError('hash mismatch: '+name)
def xy(p,w,h):return np.array([q['xyz'][:2] if q is not None else [np.nan]*2 for q in p['normalized']],np.float32)*np.array([w,h],np.float32)
def lk(a,b,p):
    p=np.asarray(p,np.float32).reshape(-1,1,2)
    q,s,_=cv2.calcOpticalFlowPyrLK(a,b,p,None,winSize=(15,15),maxLevel=2,criteria=(cv2.TERM_CRITERIA_EPS|cv2.TERM_CRITERIA_COUNT,30,.01))
    if q is None:return p[:,0],np.zeros(len(p),bool)
    z,t,_=cv2.calcOpticalFlowPyrLK(b,a,q,None,winSize=(15,15),maxLevel=2,criteria=(cv2.TERM_CRITERIA_EPS|cv2.TERM_CRITERIA_COUNT,30,.01))
    if z is None:return q[:,0],np.zeros(len(p),bool)
    ok=(s[:,0]>0)&(t[:,0]>0)&(np.linalg.norm(z[:,0]-p[:,0],axis=1)<=1.5)&np.isfinite(q[:,0]).all(1)
    return q[:,0],ok

def track(frames,p,reverse=False):
    if reverse:frames=frames[::-1]
    seq=[p];valid=[np.isfinite(p).all(1)];q=p.copy()
    for a,b in zip(frames,frames[1:]):
        q,k=lk(a,b,q);valid.append(valid[-1]&k);seq.append(q)
    return (seq[::-1],valid[::-1]) if reverse else (seq,valid)

def hand_gap(frames,a,b,wrists,radii):
    if not np.isfinite(a).all() or not np.isfinite(b).all():return None
    scale=min(np.linalg.norm(a[9]-a[0]),np.linalg.norm(b[9]-b[0]))
    if scale<8:return None
    x,u=track(frames,a);y,v=track(frames,b,True)
    good=np.logical_and.reduce(u+v)
    err=np.max(np.stack([np.linalg.norm(c-d,axis=1) for c,d in zip(x,y)]),axis=0)
    good &= err<=max(1.5,.20*scale)
    # Nearby fingertips in low-res images are not independent evidence.
    if good.sum()<15 or not good[[0,5,9,13,17]].all():return None
    out=[]
    for i in range(1,len(frames)-1):
        q=(x[i]+y[i])/2
        if np.linalg.norm(q[0]-wrists[i-1])>min(radii[i-1]*.30,1.25*scale):return None
        h,w=frames[i].shape
        ok=good&(q[:,0]>=0)&(q[:,0]<w)&(q[:,1]>=0)&(q[:,1]<h)
        if ok.sum()<15 or not ok[[0,5,9,13,17]].all():return None
        out.append({'xy_source':[q[j].tolist() if ok[j] else None for j in range(21)],'valid_points':int(ok.sum()),'median_bidirectional_error_px':float(np.median(err[ok])),'endpoint_palm_min_px':float(scale)})
    return out

def body_pair(a,b,p,q):
    if not np.isfinite(p).all() or not np.isfinite(q).all():return None
    s=max(10.,float(np.linalg.norm(p[:2].mean(0)-p[2:].mean(0))))
    z,ok=lk(a,b,p)
    if ok.sum()<3:return None
    d=np.linalg.norm(z[ok]-q[ok],axis=1)/s
    motion=np.linalg.norm(np.median(z[ok]-p[ok],axis=0))/s
    return {'flow_torso_points':int(ok.sum()),'flow_vs_pose_median_error':float(np.median(d)),'flow_motion_ratio':float(motion),'status':'2d_pose_motion_supported' if np.median(d)<=.12 else '2d_pose_disagreement_review'}

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for k in ('source','v3','v5','v6','output'):p.add_argument('--'+k,type=Path,required=True)
    a=p.parse_args();m3,m5,m6=map(report,(a.v3,a.v5,a.v6));s=sha(a.source)
    if a.output.exists() or any(m['source_sha256']!=s for m in (m3,m5,m6)):raise ValueError('output/source')
    for d,m,names in ((a.v3,m3,('roi-observations.jsonl',)),(a.v5,m5,('preview.jsonl',)),(a.v6,m6,('person-observations.jsonl',))):verify(d,m,names)
    if sha(a.v5/'preview.jsonl')!=m6['baseline_v5_preview_sha256']:raise ValueError('V5 baseline')
    raw={r['frame']:r for r in read(a.v3/'roi-observations.jsonl')};base=read(a.v5/'preview.jsonl');person=read(a.v6/'person-observations.jsonl')
    if not base or any(r['frame']!=i for i,r in enumerate(base)) or set(raw)!={r['frame'] for r in person}:raise ValueError('coverage')
    for r in person:
        i=r['frame'];b=base[i]
        if any(r[k]!=b[k] for k in ('shot_id','source_pts_seconds')) or any(raw[i][k]!=b[k] for k in ('shot_id','source_pts_seconds','relative_seconds')):raise ValueError('timing mismatch')
    links={(r['frame'],x['track_id']):x['detector_track_id'] for r in person for x in r['lane_links']}
    hands={(i,h['owner_track_id'],h['owner_pose_side']):h for i,r in raw.items() for h in r['refined_hands']}
    present={(r['frame'],c['track_id'],h['side']):h for r in base for c in r['motion_candidates'] for h in c['hand_geometry_separate_model_space']}
    poses={(i,c['track_id']):c for i,r in raw.items() for c in r['poses']}
    gaps=defaultdict(list);stats=Counter();body=defaultdict(list)
    for i,t,side in hands:
        for delta in (2,3):
            j=i+delta
            if (j,t,side) not in hands or any((n,t,side) in present or (n,t) not in poses for n in range(i+1,j)) or j not in raw:continue
            if raw[i]['shot_id']!=raw[j]['shot_id'] or raw[j]['relative_seconds']-raw[i]['relative_seconds']>.15:continue
            stats['short_gaps']+=1
            if not links.get((i,t)) or any(links.get((n,t))!=links[i,t] for n in range(i,j+1)):continue
            gaps[j].append((i,t,side));stats['identity_gated_gaps']+=1
    for r in base:
        i=r['frame']
        for c in r['motion_candidates']:
            t=c['track_id']
            if c.get('v4_track_evidence',{}).get('status')=='spatial_jump_review':
                stats['body_warning_total']+=1
                if (i-1,t) in poses and (i,t) in poses:body[i].append(t)
    cv2.setNumThreads(1);cap=cv2.VideoCapture(str(a.source));cap.set(cv2.CAP_PROP_ORIENTATION_AUTO,0);history={};results=[];reviews=[]
    try:
        for i,b in enumerate(base):
            ok,f=cap.read()
            if not ok:raise ValueError('decode')
            h,w=f.shape[:2];history[i]=cv2.cvtColor(f,cv2.COLOR_BGR2GRAY);history.pop(i-4,None)
            for t in body.get(i,[]):
                p0=xy(poses[i-1,t],w,h)[[11,12,23,24]];p1=xy(poses[i,t],w,h)[[11,12,23,24]]
                e=body_pair(history[i-1],history[i],p0,p1);status=e['status'] if e else 'insufficient';stats['body_'+status]+=1
                reviews.append({'frame':i,'track_id':t,'status':status,'independent_same_id':bool(links.get((i,t)) and links.get((i-1,t))==links[i,t]),'evidence':e})
            for start,t,side in gaps.get(i,[]):
                a0=xy(hands[start,t,side],w,h);b0=xy(hands[i,t,side],w,h);wr=[];rad=[];valid=True
                wrist,elbow=(15,13) if side=='pose_left' else (16,14)
                for j in range(start+1,i):
                    pose=poses[j,t];pts=pose['normalized'];q=xy(pose,w,h)
                    if any(pts[k] is None or min(pts[k].get('visibility') or 0,pts[k].get('presence') or 0)<.5 for k in (wrist,elbow)) or not np.isfinite(q[[wrist,elbow]]).all():valid=False;break
                    wr.append(q[wrist]);rad.append(max(32.,np.linalg.norm(q[wrist]-q[elbow])*1.15))
                if not valid:continue
                e=hand_gap([history[j] for j in range(start,i+1)],a0,b0,wr,rad)
                stats['pixel_gap_attempts']+=1
                if not e:continue
                stats['accepted_gap_candidates']+=1
                for j,x in enumerate(e,start+1):
                    # Do not treat tracked image pixels as measured AI 3D joints.
                    results.append({'frame':j,'source_pts_seconds':base[j]['source_pts_seconds'],'shot_id':base[j]['shot_id'],'track_id':t,'side':side,'detector_track_id':links[j,t],'bracket_frames':[start,i],'status':'bidirectional_2d_tracking_candidate','xyz_model':None,'physical_rotation_verified':False,**x})
        if cap.read()[0]:raise ValueError('extra frame')
    finally:cap.release()
    if sha(a.source)!=s:raise ValueError('source changed')
    ids=[(r['frame'],r['track_id'],r['side']) for r in results]
    if len(ids)!=len(set(ids)) or any(k in present for k in ids):raise ValueError('overwrite/duplicate')
    stats['new_2d_hand_frame_candidates']=len(results);stats['new_2d_joint_candidates']=sum(x['valid_points'] for x in results)
    a.output.mkdir(parents=True,exist_ok=False)
    for n,rs in [('hand-temporal-evidence.jsonl',results),('body-motion-review.jsonl',reviews)]:
        with (a.output/n).open('x') as f:
            for r in rs:f.write(json.dumps(r,allow_nan=False,separators=(',',':'))+'\n')
    m={'schema':'with-ai-motion-lab-v7-temporal-evidence','source_sha256':s,'baseline_v5_preview_sha256':sha(a.v5/'preview.jsonl'),'frames_decoded':len(base),'stats':dict(stats),'files_sha256':{f.name:sha(f) for f in a.output.iterdir()},'limitations':['Only short bracketed gaps with independent same-track links.','Optical flow tracks pixels, not verified individual fingers or depth.','No missing 3D joints fabricated; replay unchanged.','Body disagreements remain review candidates.']}
    (a.output/'pipeline-report.json').write_text(json.dumps(m,indent=2));print(json.dumps(m,indent=2))
if __name__=='__main__':main()
