"""Independent PeCLR monocular 3D hand evidence. No calibrated depth or overwrite."""
import argparse,json,math
from pathlib import Path
import cv2,numpy as np,onnxruntime as ort
from scipy.spatial.transform import Rotation
from independent_v5 import load,hand_box,points
from extract_video import digest
from refine_hands import make_slots

class PeCLR:
    def __init__(self,path):
        opt=ort.SessionOptions();opt.intra_op_num_threads=2;opt.inter_op_num_threads=1
        self.s=ort.InferenceSession(str(path),sess_options=opt,providers=['CPUExecutionProvider'])
    def infer(self,frame,box,pad,mirror=False,rgb=True):
        x,y,X,Y=box;c=np.array([(x+X)/2,(y+Y)/2]);edge=max(10.,X-x,Y-y)*pad
        A=np.column_stack((np.eye(2)*224/edge,112-c*224/edge)).astype(np.float32)
        crop=cv2.warpAffine(frame,A,(224,224))
        if mirror:crop=cv2.flip(crop,1)
        im=crop[:,:,::-1] if rgb else crop
        z=((im.astype(np.float32)/255-[.485,.456,.406])/[.229,.224,.225]).transpose(2,0,1)[None].astype(np.float32)
        p,q=self.s.run(None,{self.s.get_inputs()[0].name:z})
        if p.shape!=(1,21,3) or q.shape!=(1,21,2) or not np.isfinite(p).all() or not np.isfinite(q).all():raise ValueError('PeCLR output')
        xy=q[0].copy()
        if mirror:xy[:,0]=223-xy[:,0]
        return p[0],cv2.transform(xy[None],cv2.invertAffineTransform(A))[0]

def unit(a):
    n=np.linalg.norm(a);return a/n if n>1e-7 else None

def normalized(p):
    s=np.linalg.norm(p[9]-p[0]);return (p-p[0])/s if s>1e-6 else None

def palm_q(p):
    x=unit(p[5]-p[17]);y=unit(p[9]-p[0]);
    if x is None or y is None:return None
    y=unit(y-x*np.dot(x,y))
    if y is None:return None
    return Rotation.from_matrix(np.column_stack((x,y,np.cross(x,y)))).as_quat()

def angle(a,b):return float(np.degrees(2*np.arccos(np.clip(abs(np.dot(a,b)),0,1)))) if a is not None and b is not None else None

def finger_flex(p):
    out=[]
    for i in (1,5,9,13,17):
        c=p[[0,i,i+1,i+2,i+3]]
        for j in (1,2,3):
            a=unit(c[j-1]-c[j]);b=unit(c[j+1]-c[j]);out.append(float(np.degrees(np.arccos(np.clip(np.dot(a,b),-1,1)))) if a is not None and b is not None else None)
    return out

def local_shape_review(p,old):
    """Compare intrinsic palm-frame geometry, not camera-space orientation."""
    if old is None:return None
    m=np.asarray([x['xyz'] if x is not None else [np.nan]*3 for x in old['model_world']],dtype=float)
    def local(x):
        if not np.isfinite(x[[0,5,9,17]]).all():return None
        n=normalized(x);q=palm_q(x)
        return n@Rotation.from_quat(q).as_matrix() if n is not None and q is not None else None
    a,b=local(p),local(m)
    if a is None or b is None:return None
    valid=np.isfinite(a).all(1)&np.isfinite(b).all(1)
    return {'joint_relative_palm_depth_error':[float(abs(a[i,2]-b[i,2])) if valid[i] else None for i in range(21)],'valid_joints':int(valid.sum()),'camera_rotation_comparable':False,'physical_depth_verified':False}

def joint_review(u,v,p,q,old,rtm,w,h,scale):
    """Per-joint image agreement; scores are gates, not calibrated probabilities."""
    mp=points(old,w,h) if old is not None else None
    rp=np.asarray(rtm['points_xy']) if rtm is not None else None
    rq=np.asarray(rtm['second_scale_xy']) if rtm is not None else None
    mask=(np.asarray(rtm['simcc_scores'])>=.35)&(np.asarray(rtm['second_scale_scores'])>=.35) if rtm is not None else np.zeros(21,bool)
    a,b=normalized(p),normalized(q)
    rows=[]
    for i in range(21):
        crop=float(np.linalg.norm(u[i]-v[i])/scale)
        m=float(np.linalg.norm(u[i]-mp[i])/scale) if mp is not None and np.isfinite(mp[i]).all() else None
        r=float(max(np.linalg.norm(u[i]-rp[i]),np.linalg.norm(u[i]-rq[i]))/scale) if mask[i] and np.isfinite(rp[i]).all() and np.isfinite(rq[i]).all() else None
        errors=[x for x in (m,r) if x is not None]
        status='disagreement' if crop>.20 or any(x>.25 for x in errors) else ('three_model_2d_agreement' if len(errors)==2 else 'two_model_2d_agreement' if errors else 'uncorroborated')
        dz=float(abs(a[i,2]-b[i,2])) if a is not None and b is not None else None
        rows.append({'joint':i,'status':status,'crop_2d_error':crop,'mediapipe_2d_error':m,'rtmpose_2d_error':r,'peclr_relative_depth_scale_error':dz,'physical_depth_verified':False})
    return rows

def mirror_candidates(model,frame,box,slot,slots,old,w,h):
    """Diagnostic candidates only; reflected model-local 3D is not promoted."""
    ref=points(old,w,h) if old is not None else None
    rows=[]
    for mirror in (False,True):
        for rgb in (True,False):
            for pad in (1.3,1.55):
                _,xy=model.infer(frame,box,pad,mirror=mirror,rgb=rgb)
                wrist=float(np.linalg.norm(xy[0]-slot['wrist'])/max(1.,slot['radius']))
                rivals=[float(np.linalg.norm(xy[0]-x['wrist'])/max(1.,x['radius'])) for x in slots if (x['track_id'],x['side'])!=(slot['track_id'],slot['side'])]
                valid=np.isfinite(ref).all(1) if ref is not None else np.zeros(21,bool)
                err=float(np.median(np.linalg.norm(xy[valid]-ref[valid],axis=1))/max(1.,np.linalg.norm(ref[9]-ref[0]))) if valid.sum()>=15 and valid[0] and valid[9] else None
                rows.append(dict(mirror=mirror,rgb=rgb,pad=pad,wrist_ratio=wrist,owner_gate=bool(wrist<=.38 and (not rivals or min(rivals)-wrist>=.12)),median_reference_error=err,xy_source=xy.tolist(),physical_depth_verified=False))
    return rows

def select_v8_candidate(rows):
    """Return only a reference-supported 2D diagnostic, never replace raw 3D."""
    eligible=[r for r in rows if r['owner_gate'] and r['median_reference_error'] is not None and r['median_reference_error']<=.25]
    baseline=next((r for r in rows if not r['mirror'] and r['rgb'] and r['pad']==1.3),None)
    if not eligible or baseline is None:return None
    best=min(eligible,key=lambda r:(r['median_reference_error'],r['wrist_ratio']))
    if baseline['median_reference_error'] is None or baseline['median_reference_error']-best['median_reference_error']<.05:return None
    return dict(best,diagnostic_only=True,physical_depth_verified=False)

def evidence(model,frame,box,slot,slots,old,rtm,w,h):
    p,u=model.infer(frame,box,1.3);q,v=model.infer(frame,box,1.55);a=normalized(p);b=normalized(q);s=float(np.linalg.norm(u[9]-u[0]));s2=float(np.linalg.norm(v[9]-v[0]));scale=max(s,s2,1.)
    err2=float(np.median(np.linalg.norm(u-v,axis=1))/scale);err3=float(np.median(np.linalg.norm(a-b,axis=1))) if a is not None and b is not None else None
    wrist=float(np.linalg.norm(u[0]-slot['wrist'])/slot['radius']);rivals=[float(np.linalg.norm(u[0]-x['wrist'])/x['radius']) for x in slots if (x['track_id'],x['side'])!=(slot['track_id'],slot['side'])]
    rotation=angle(palm_q(p),palm_q(q));mp_err=None;rtm_err=None;flex_mae=None
    if old is not None:
        z=points(old,w,h);valid=np.isfinite(z).all(1);mp_err=float(np.median(np.linalg.norm(u[valid]-z[valid],axis=1))/max(1,float(np.linalg.norm(z[9]-z[0])))) if valid.sum()>=15 else None
        o=np.asarray([x['xyz'] if x is not None else [np.nan]*3 for x in old['model_world']]);f0=finger_flex(p);f1=finger_flex(o)
        dif=[abs(i-j) for i,j in zip(f0,f1) if i is not None and j is not None and np.isfinite(i+j)];flex_mae=float(np.median(dif)) if dif else None
    if rtm is not None:
        r=np.asarray(rtm['points_xy']);valid=(np.asarray(rtm['simcc_scores'])>=.35)&(np.asarray(rtm['second_scale_scores'])>=.35)
        if valid.sum()>=5:rtm_err=float(np.median(np.linalg.norm(u[valid]-r[valid],axis=1))/max(1,float(rtm['quality']['palm_pixels'])))
    corroboration=mp_err is not None and mp_err<=.25 if old is not None else rtm_err is not None and rtm_err<=.25
    good=bool(5<=s<=1.4*slot['radius'] and .65<=s2/s<=1.55 and err2<=.20 and err3 is not None and err3<=.18 and rotation is not None and rotation<=25 and wrist<=.38 and (not rivals or min(rivals)-wrist>=.12) and np.all((u[:,0]>=0)&(u[:,0]<w)&(u[:,1]>=0)&(u[:,1]<h)) and corroboration)
    joints=joint_review(u,v,p,q,old,rtm,w,h,scale)
    good=good and all(joints[i]['status'] in ('three_model_2d_agreement','two_model_2d_agreement') for i in (0,5,9,13,17)) and sum(j['status']=='disagreement' for j in joints)<=3
    return {'joint_review_v7':joints,'intrinsic_shape_review_v7':local_shape_review(p,old),'physical_rotation_verified':False,'track_id':slot['track_id'],'side':slot['side'],'status':'corroborated_model_local_candidate' if good else 'unconfirmed','xyz_model':p.tolist(),'xy_source':u.tolist(),'second_xyz_model':q.tolist(),'second_xy_source':v.tolist(),'quality':{'scale_agreement_2d':err2,'scale_agreement_3d_root_normalized':err3,'scale_palm_rotation_deg':rotation,'wrist_distance_ratio':wrist,'palm_pixels':s,'mediapipe_2d_median_distance':mp_err,'rtmpose_2d_median_distance':rtm_err,'finger_flex_median_disagreement_deg':flex_mae},'root_relative_depth_normalized':a[:,2].tolist() if a is not None else None,'palm_quaternion_model_xyzw':palm_q(p).tolist() if palm_q(p) is not None else None,'finger_flex_deg':finger_flex(p)}

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for k in ('source','v3','v4','v5','model','output'):p.add_argument('--'+k,type=Path,required=True)
    p.add_argument('--v8-diagnostics',action='store_true');p.add_argument('--model-sha256',required=True);p.add_argument('--start',type=int,default=0);p.add_argument('--end',type=int,default=1000000);a=p.parse_args()
    if a.output.exists() or digest(a.model)!=a.model_sha256:raise ValueError('output/model')
    m,base,raw,hands,flags,bt,missing,w,h=load(a.source,a.v3,a.v4)
    m5=json.loads((a.v5/'pipeline-report.json').read_text());assert m5['source_sha256']==m['source_sha256']
    for n,s in m5['files_sha256'].items():
        if digest(a.v5/n)!=s:raise ValueError('V5 hash '+n)
    rtm={(r['frame'],x['track_id'],x['side']):x for r in map(json.loads,(a.v5/'independent-observations.jsonl').open()) for x in r['hands']}
    keys={k for i,t,s in flags for k in ((i,t,s),(i-1,t,s))};missing_targets={k for k in missing if k in rtm and rtm[k]['quality']['shared_points']>=5 and rtm[k]['quality']['median_scale_agreement'] is not None and rtm[k]['quality']['median_scale_agreement']<=.25 and rtm[k]['quality']['wrist_distance_ratio']<=.38 and rtm[k]['quality']['palm_pixels']>=5};keys|=missing_targets
    keys={k for k in keys if a.start<=k[0]<=a.end};missing_targets &= keys
    if not keys:raise ValueError('no selected targets')
    cv2.setNumThreads(1);model=PeCLR(a.model);cap=cv2.VideoCapture(str(a.source));cap.set(cv2.CAP_PROP_ORIENTATION_AUTO,0);out=[];done=set()
    try:
        for i in range(max(k[0] for k in keys)+1):
            ok,f=cap.read()
            if not ok or f.shape[:2]!=(h,w):raise ValueError('decode')
            if i not in raw or not any(k[0]==i for k in keys):continue
            slots=make_slots(raw[i],w,h);rows=[]
            for s in slots:
                k=(i,s['track_id'],s['side'])
                if k not in keys:continue
                old=hands.get(k);box=hand_box(s,old,w,h);r=rtm.get(k)
                if old is None and r is not None:
                    xy=np.asarray(r['points_xy']);center=(xy[0]+xy[9])/2;rad=max(12.,1.35*r['quality']['palm_pixels']);box=[*(center-rad),*(center+rad)]
                row=evidence(model,f,box,s,slots,old,r,w,h)
                if a.v8_diagnostics:
                    candidates=mirror_candidates(model,f,box,s,slots,old,w,h)
                    row['v8_candidates']=candidates
                    row['v8_selected_2d_diagnostic']=select_v8_candidate(candidates)
                rows.append(row);done.add(k)
            out.append({'frame':i,'shot_id':base[i]['shot_id'],'source_pts_seconds':base[i]['source_pts_seconds'],'hands':rows});print('frame',i,'count',len(done),flush=True)
    finally:cap.release()
    if digest(a.source)!=m['source_sha256']:raise ValueError('source changed')
    a.output.parent.mkdir(parents=True,exist_ok=True);tmp=a.output.with_suffix('.tmp')
    with tmp.open('x') as f:
        for r in out:f.write(json.dumps(r,allow_nan=False,separators=(',',':'))+'\n')
    tmp.rename(a.output);print(json.dumps({'targets':len(keys),'attempted':len(done),'missing_targets':len(missing_targets),'corroborated':sum(h['status']=='corroborated_model_local_candidate' for r in out for h in r['hands'])}))
if __name__=='__main__':main()
