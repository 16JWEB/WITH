"""Combine V7 evidence and export opt-in bounded hand estimates, separate from observed channels."""
import argparse,copy,hashlib,json,math,os,tempfile
from pathlib import Path
from collections import Counter
import numpy as np
from scipy.spatial.transform import Rotation,Slerp
from v7_remaining import sha,read,report,checked

FINGERS=('thumb','index','middle','ring','pinky')
def estimate(left,right,t):
    a=np.asarray([left['finger_angles_deg'][f] for f in FINGERS],float);b=np.asarray([right['finger_angles_deg'][f] for f in FINGERS],float)
    q=np.asarray([left['model_palm_quaternion_xyzw'],right['model_palm_quaternion_xyzw']],float)
    if a.shape!=(5,3) or b.shape!=(5,3) or q.shape!=(2,4) or not all(np.isfinite(x).all() for x in (a,b,q)):return None
    if np.any(a<0) or np.any(a>180) or np.any(b<0) or np.any(b>180) or np.max(np.abs(a-b))>40 or not np.allclose(np.linalg.norm(q,axis=1),1,atol=.001):return None
    angle=float(np.degrees(2*np.arccos(np.clip(abs(q[0]@q[1]),0,1))))
    if angle>45 or not 0<t<1:return None
    # Slerp is a model-local diagnostic only, not calibrated wrist axial twist.
    v=(1-t)*a+t*b;rot=Slerp([0,1],Rotation.from_quat(q))([t]).as_quat()[0]
    return {'finger_angles_deg':dict(zip(FINGERS,v.tolist())),'estimated_model_palm_quaternion_xyzw':rot.tolist(),'endpoint_max_flex_change_deg':float(np.max(np.abs(a-b))),'endpoint_palm_change_deg':angle,'physical_rotation_verified':False}

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for k in ('source','v5','v6','temporal','chunks','output'):p.add_argument('--'+k,type=Path,required=True)
    a=p.parse_args();m5,m6,m7=map(report,(a.v5,a.v6,a.temporal));s=sha(a.source)
    if a.output.exists() or any(m['source_sha256']!=s for m in (m5,m6,m7)):raise ValueError('source/output')
    base=checked(a.v5,m5,'preview.jsonl');baseline=sha(a.v5/'preview.jsonl')
    if any(m['baseline_v5_preview_sha256']!=baseline for m in (m6,m7)):raise ValueError('baseline')
    if any(r['frame']!=i for i,r in enumerate(base)):raise ValueError('frame order')
    prior=checked(a.v6,m6,'hand-observations.jsonl');links={(r['frame'],x['track_id']):x['detector_track_id'] for r in checked(a.v6,m6,'person-observations.jsonl') for x in r['lane_links']};temporal=checked(a.temporal,m7,'hand-temporal-evidence.jsonl')
    observed={(r['frame'],c['track_id'],h['side']):h for r in base for c in r['motion_candidates'] for h in c['hand_geometry_separate_model_space']}
    flags={k for k,h in observed.items() if h.get('rotation_continuity_status')=='large_change_review'};target={k for i,t,side in flags for k in ((i,t,side),(i-1,t,side))}
    combined={};stats=Counter();hashes={};prior_keys=set()
    def add(rs,origin):
        for r in rs:
            i=r['frame'];b=base[i]
            if any(r[k]!=b[k] for k in ('shot_id','source_pts_seconds')):raise ValueError('observation timing')
            for h in r['hands']:
                k=i,h['track_id'],h['side']
                if k in combined or (origin=='v7' and k not in target):raise ValueError('duplicate/out-of-scope observation')
                combined[k]={'frame':i,'shot_id':r['shot_id'],'source_pts_seconds':r['source_pts_seconds'],'origin':origin,**h};stats[origin+'_observations']+=1
                if origin=='v7':
                    if len(h['joint_review'])!=21 or [v['joint'] for v in h['joint_review']]!=list(range(21)):raise ValueError('joint review shape')
                    stats['v7_approved_hands']+=h['status']=='corroborated_model_local_candidate'
                    for v in h['joint_review']:stats[v['status']]+=1
    add(prior,'v6');prior_keys=set(combined)
    for f in sorted(a.chunks.glob('*.jsonl')):hashes[f.name]=sha(f);add(read(f),'v7')
    if target-set(combined):raise ValueError('incomplete rotation pairs')
    reviews=[]
    for i,t,side in sorted(flags):
        l,r=combined[i-1,t,side],combined[i,t,side];ok=l['status']==r['status']=='corroborated_model_local_candidate'
        reviews.append({'frame':i,'track_id':t,'side':side,'status':'model_local_pair_candidate' if ok else 'both_reviewed_uncorroborated','physical_rotation_verified':False,'previous_origin':l['origin'],'current_origin':r['origin']});stats['reviewed_pairs']+=1;stats['corroborated_pairs']+=ok
    out=copy.deepcopy(base);est=[];seen=set()
    for v in temporal:
        i,t,side=v['frame'],v['track_id'],v['side'];k=(i,t,side);l,r=v['bracket_frames'];stats['temporal_candidates']+=1
        if k in observed or k in seen or not l<i<r or r-l>3 or any(base[j]['shot_id']!=base[i]['shot_id'] or links.get((j,t))!=v['detector_track_id'] for j in range(l,r+1)) or not v['detector_track_id'] or any(v[x]!=base[i][x] for x in ('shot_id','source_pts_seconds')) or v['valid_points']<15 or any(v['xy_source'][j] is None for j in (0,5,9,13,17)):
            stats['rejected_temporal_gate']+=1;continue
        left,right=observed.get((l,t,side)),observed.get((r,t,side));dt=base[r]['relative_seconds']-base[l]['relative_seconds']
        if not left or not right or not 0<dt<=.15:stats['rejected_endpoints']+=1;continue
        e=estimate(left,right,(base[i]['relative_seconds']-base[l]['relative_seconds'])/dt)
        if e is None:stats['rejected_angle_gate']+=1;continue
        c=next((x for x in out[i]['motion_candidates'] if x['track_id']==t),None)
        if c is None:stats['rejected_endpoints']+=1;continue
        item={'side':side,'status':'estimated_temporal_preview_only','bracket_frames':[l,r],'pixel_supported_points':v['valid_points'],'detector_track_id':v['detector_track_id'],**e}
        c.setdefault('estimated_hand_geometry',[]).append(item);est.append({'frame':i,'track_id':t,**item});seen.add(k);stats['estimated_hand_frames']+=1;stats['estimated_flex_channels']+=15
    for x,y in zip(base,out):
        for c,d in zip(x['motion_candidates'],y['motion_candidates']):
            if c!={k:v for k,v in d.items() if k!='estimated_hand_geometry'}:raise ValueError('baseline altered')
    if sha(a.source)!=s:raise ValueError('source changed')
    a.output.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(dir=a.output.parent,prefix='.v7-') as tmp:
        d=Path(tmp)/'out';d.mkdir()
        for n,rs in [('preview.jsonl',out),('hand-observations.jsonl',[combined[k] for k in sorted(combined)]),('rotation-review.jsonl',reviews),('estimated-hands.jsonl',est)]:
            with (d/n).open('x') as f:
                for row in rs:f.write(json.dumps(row,allow_nan=False,separators=(',',':'))+'\n')
        m={'schema':'with-ai-motion-lab-v1','status':'v7_followup_complete_evidence_only','source_sha256':s,'baseline_v5_preview_sha256':baseline,'model_sha256':m6['model_sha256']['peclr'],'chunks_sha256':hashes,'total_frames':len(base),'stats':dict(stats),'files_sha256':{f.name:sha(f) for f in d.iterdir()},'limitations':['No measured channel overwritten.','Independent 3D model outputs remain uncalibrated proposals.','Missing V4 raw hand observations: V3 raw and RTMPose used for remaining targets.','Estimated flex channels are opt-in preview only; palm quaternion is diagnostic, not applied wrist twist.','Spatial detector continuity is not verified personal identity.']}
        (d/'pipeline-report.json').write_text(json.dumps(m,indent=2,allow_nan=False));os.rename(d,a.output)
    print(json.dumps(m['stats'],indent=2))
if __name__=='__main__':main()
