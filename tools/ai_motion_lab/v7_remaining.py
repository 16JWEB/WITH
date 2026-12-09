"""Resume independent PeCLR evidence without modifying measured preview channels."""
import argparse,hashlib,json,os
from pathlib import Path
import cv2,numpy as np,onnxruntime as ort
from scipy.spatial.transform import Rotation
from refine_hands import make_slots

def sha(p):
    with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def read(p):return [json.loads(l) for l in p.open()]
def report(p):return json.loads((p/'pipeline-report.json').read_text())
def checked(p,m,n):
    if sha(p/n)!=m['files_sha256'][n]:raise ValueError('hash mismatch '+n)
    return read(p/n)
def norm(p):
    s=np.linalg.norm(p[9]-p[0]);return (p-p[0])/s if s>1e-7 else None
def palm(p):
    x=p[5]-p[17];y=p[9]-p[0];nx=np.linalg.norm(x)
    if nx<1e-7:return None
    x=x/nx;y-=x*np.dot(x,y);ny=np.linalg.norm(y)
    return Rotation.from_matrix(np.column_stack([x,y/ny,np.cross(x,y/ny)])).as_quat() if ny>1e-7 else None
class Model:
    def __init__(self,p):
        o=ort.SessionOptions();o.intra_op_num_threads=3;o.inter_op_num_threads=1
        self.s=ort.InferenceSession(str(p),sess_options=o,providers=['CPUExecutionProvider'])
    def run(self,f,c,e):
        A=np.column_stack((np.eye(2)*224/e,112-c*224/e)).astype(np.float32)
        im=cv2.warpAffine(f,A,(224,224))[:,:,::-1].astype(np.float32)/255
        z=((im-[.485,.456,.406])/[.229,.224,.225]).transpose(2,0,1)[None].astype(np.float32)
        p,q=self.s.run(None,{self.s.get_inputs()[0].name:z})
        if p.shape!=(1,21,3) or q.shape!=(1,21,2) or not np.isfinite(p).all() or not np.isfinite(q).all():raise ValueError('model output')
        return p[0],q[0]*e/224+c-e/2

def evidence(model,f,slot,slots,old,rtm,w,h):
    mp=np.array([q['xyz'][:2] if q is not None else [np.nan]*2 for q in old['normalized']])*[w,h] if old else None
    rt=np.asarray(rtm['points_xy']) if rtm else None;rt2=np.asarray(rtm['second_scale_xy']) if rtm else None
    mask=(np.asarray(rtm['simcc_scores'])>=.35)&(np.asarray(rtm['second_scale_scores'])>=.35) if rtm else np.zeros(21,bool)
    source='pose_wrist';c=slot['wrist']+.28*(slot['wrist']-slot['elbow']);e=max(24.,1.36*slot['radius'])
    if mp is not None and np.isfinite(mp).all(1).sum()>=10:
        v=mp[np.isfinite(mp).all(1)];c=(v.min(0)+v.max(0))/2;e=max(18.,float(np.ptp(v,axis=0).max()));source='v3_raw_hand'
    elif mask.sum()>=5:
        v=rt[mask];c=(v.min(0)+v.max(0))/2;e=max(24.,float(np.ptp(v,axis=0).max()));source='rtmpose_partial'
    p,u=model.run(f,c,e*1.3);q,v=model.run(f,c,e*1.55);s=float(np.linalg.norm(u[9]-u[0]));s2=float(np.linalg.norm(v[9]-v[0]));scale=max(1.,s,s2);a,b=norm(p),norm(q);pa,pb=palm(p),palm(q)
    angle=float(np.degrees(2*np.arccos(np.clip(abs(np.dot(pa,pb)),0,1)))) if pa is not None and pb is not None else None
    wrist=float(np.linalg.norm(u[0]-slot['wrist'])/slot['radius']);rivals=[float(np.linalg.norm(u[0]-x['wrist'])/x['radius']) for x in slots if (x['track_id'],x['side'])!=(slot['track_id'],slot['side'])];joint=[]
    for i in range(21):
        crop=float(np.linalg.norm(u[i]-v[i])/scale);m=float(np.linalg.norm(u[i]-mp[i])/scale) if mp is not None and np.isfinite(mp[i]).all() else None;r=float(max(np.linalg.norm(u[i]-rt[i]),np.linalg.norm(u[i]-rt2[i]))/scale) if mask[i] else None
        errors=[x for x in (m,r) if x is not None];status='disagreement' if crop>.20 or any(x>.25 for x in errors) else 'three_model_2d_agreement' if len(errors)==2 else 'two_model_2d_agreement' if errors else 'uncorroborated'
        joint.append({'joint':i,'status':status,'crop_2d_error':crop,'mediapipe_v3_2d_error':m,'rtmpose_2d_error':r,'relative_depth_error':float(abs(a[i,2]-b[i,2])) if a is not None and b is not None else None})
    e2=float(np.median(np.linalg.norm(u-v,axis=1))/scale);e3=float(np.median(np.linalg.norm(a-b,axis=1))) if a is not None and b is not None else None
    good=bool(5<=s<=1.4*slot['radius'] and .65<=s2/s<=1.55 and e2<=.20 and e3 is not None and e3<=.18 and angle is not None and angle<=25 and wrist<=.38 and (not rivals or min(rivals)-wrist>=.12) and np.all((u[:,0]>=0)&(u[:,0]<w)&(u[:,1]>=0)&(u[:,1]<h)) and all(joint[i]['status'] in ('three_model_2d_agreement','two_model_2d_agreement') for i in (0,5,9,13,17)) and sum(j['status']=='disagreement' for j in joint)<=3)
    return {'track_id':slot['track_id'],'side':slot['side'],'status':'corroborated_model_local_candidate' if good else 'unconfirmed','roi_source':source,'v4_raw_hand_available':False,'xyz_model':p.tolist(),'xy_source':u.tolist(),'second_xyz_model':q.tolist(),'second_xy_source':v.tolist(),'palm_quaternion_model_xyzw':pa.tolist() if pa is not None else None,'joint_review':joint,'quality':{'scale_agreement_2d':e2,'scale_agreement_3d_root_normalized':e3,'scale_palm_rotation_deg':angle,'wrist_distance_ratio':wrist,'palm_pixels':s},'physical_depth_verified':False,'physical_rotation_verified':False}
def main():
    p=argparse.ArgumentParser(description=__doc__)
    for k in ('source','v3','v5','v6','model','output'):p.add_argument('--'+k,type=Path,required=True)
    p.add_argument('--start',type=int,required=True);p.add_argument('--end',type=int,required=True);a=p.parse_args();m3,m5,m6=map(report,(a.v3,a.v5,a.v6));s=sha(a.source)
    if a.output.exists() or any(m['source_sha256']!=s for m in (m3,m5,m6)) or sha(a.model)!=m6['model_sha256']['peclr']:raise ValueError('source/model/output')
    base=checked(a.v5,m5,'preview.jsonl');raw={r['frame']:r for r in checked(a.v3,m3,'roi-observations.jsonl')};prior=checked(a.v6,m6,'hand-observations.jsonl');rtm={(r['frame'],x['track_id'],x['side']):x for r in checked(a.v5,m5,'independent-observations.jsonl') for x in r['hands']}
    if sha(a.v5/'preview.jsonl')!=m6['baseline_v5_preview_sha256']:raise ValueError('baseline mismatch')
    flags={(r['frame'],c['track_id'],h['side']) for r in base for c in r['motion_candidates'] for h in c['hand_geometry_separate_model_space'] if h.get('rotation_continuity_status')=='large_change_review'};oldkeys={(r['frame'],x['track_id'],x['side']) for r in prior for x in r['hands']};keys={k for i,t,side in flags for k in ((i,t,side),(i-1,t,side)) if k not in oldkeys and a.start<=k[0]<=a.end}
    if not keys:raise ValueError('no targets')
    for i in {k[0] for k in keys}:
        if i not in raw or any(raw[i][k]!=base[i][k] for k in ('frame','shot_id','source_pts_seconds','relative_seconds')):raise ValueError('source timestamps')
    cv2.setNumThreads(1);model=Model(a.model);cap=cv2.VideoCapture(str(a.source));cap.set(cv2.CAP_PROP_ORIENTATION_AUTO,0);a.output.parent.mkdir(parents=True,exist_ok=True);temp=a.output.with_suffix('.tmp');done=set()
    try:
        with temp.open('x') as out:
            for i in range(max(k[0] for k in keys)+1):
                ok,f=cap.read()
                if not ok:raise ValueError('decode')
                wanted={k for k in keys if k[0]==i}
                if not wanted:continue
                h,w=f.shape[:2];slots=make_slots(raw[i],w,h);old={(x['owner_track_id'],x['owner_pose_side']):x for x in raw[i]['refined_hands']};res=[]
                for slot in slots:
                    k=(i,slot['track_id'],slot['side'])
                    if k not in wanted:continue
                    res.append(evidence(model,f,slot,slots,old.get(k[1:]),rtm.get(k),w,h));done.add(k)
                out.write(json.dumps({'frame':i,'shot_id':base[i]['shot_id'],'source_pts_seconds':base[i]['source_pts_seconds'],'hands':res},allow_nan=False,separators=(',',':'))+'\n');out.flush()
    finally:cap.release()
    if done!=keys or sha(a.source)!=s:raise ValueError(f'missing targets {keys-done}')
    os.rename(temp,a.output);print('PASS chunk',a.start,a.end,len(done),flush=True)
if __name__=='__main__':main()
