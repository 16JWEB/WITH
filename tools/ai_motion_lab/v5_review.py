"""Private V5 review: independent 2D proposals, source-backed MediaPipe rescue, no invented 3D."""
import argparse,copy,json,math
from pathlib import Path
from collections import Counter
import numpy as np
import cv2
from independent_v5 import load,read,points,vecangle
from extract_video import digest,points as mp_points
from refine_hands import make_slots,geometry,merge,candidate_quality
from precision_v4 import palm,fingers

def partial(e):
    q=e['quality']
    return q['shared_points']>=5 and q['median_scale_agreement'] is not None and q['median_scale_agreement']<=.25 and q['wrist_distance_ratio']<=.38 and q['palm_pixels']>=5

def owner_ok(p,slot,slots):
    k=(slot['track_id'],slot['side']);d=float(np.linalg.norm(p-slot['wrist'])/slot['radius'])
    rivals=[float(np.linalg.norm(p-s['wrist'])/s['radius']) for s in slots if (s['track_id'],s['side'])!=k]
    return d<=.40 and (not rivals or min(rivals)-d>=.12)

def rescue(frame,slot,slots,e,existing,det,mp,w,h):
    p=np.asarray(e['points_xy']);q=np.asarray(e['second_scale_xy']);sc=np.asarray(e['simcc_scores']);t=np.asarray(e['second_scale_scores']);reliable=(sc>=.35)&(t>=.35)
    if reliable.sum()<5 or not owner_ok(p[0],slot,slots):return None
    scale=e['quality']['palm_pixels'];center=(p[0]+p[9])/2;radius=max(12.,scale*1.35,float(np.max(np.linalg.norm(p[reliable]-center,axis=1)))*1.15)
    v=p[9]-p[0];theta=math.degrees(math.atan2(v[1],v[0]))+90
    candidates=[]
    for factor in (.85,1.25,1.65):
        for rot in (0,theta):
            r=radius*factor;A=cv2.getRotationMatrix2D(tuple(center),rot,384/(2*r));A[:,2]+=np.array([192,192])-center;inv=cv2.invertAffineTransform(A)
            crop=cv2.warpAffine(frame,A,(384,384),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT)
            obs=det.detect(mp.Image(image_format=mp.ImageFormat.SRGB,data=cv2.cvtColor(crop,cv2.COLOR_BGR2RGB)))
            for n,m,side in zip(obs.hand_landmarks,obs.hand_world_landmarks,obs.handedness):
                norm=mp_points(n,21);world=mp_points(m,21)
                if any(x is None for x in norm+world):continue
                px=np.array([x['xyz'][:2] for x in norm])*384;px=px@inv[:,:2].T+inv[:,2]
                if not owner_ok(px[0],slot,slots) or not np.all((px[:,0]>=0)&(px[:,0]<w)&(px[:,1]>=0)&(px[:,1]<h)):continue
                agreement=float(np.median(np.linalg.norm(px[reliable]-p[reliable],axis=1))/max(scale,1))
                if agreement>.25:continue
                # Restore image orientation in both normalized and model-local XY; no inferred depth.
                R=inv[:,:2]/np.linalg.norm(inv[:,:2],axis=0)
                for i,x in enumerate(norm):x['xyz']=[float(px[i,0]/w),float(px[i,1]/h),float(x['xyz'][2]*2*r/w)]
                for x in world:x['xyz']=[*(R@np.asarray(x['xyz'][:2])).tolist(),x['xyz'][2]]
                obj={'normalized':norm,'model_world':world,'handedness':[{'label':a.category_name,'score':float(a.score)} for a in side],'owner_track_id':slot['track_id'],'owner_pose_side':slot['side'],'owner_status':'cross_model_roi_candidate','inference_source':'v5_rtmpose_guided_mediapipe','independent_2d_agreement':agreement,'crop_rotation_deg':rot,'crop_radius_px':r}
                obj.update(geometry(world));obj['model_palm_quaternion_xyzw']=palm(obj)
                if obj['model_palm_quaternion_xyzw'] is None or candidate_quality(obj)<.75:continue
                if any(len(merge([old,obj],w,h))<2 for old in existing):continue
                candidates.append(obj)
    if not candidates:return None
    candidates.sort(key=lambda x:x['independent_2d_agreement']);return candidates[0]

def main():
    import mediapipe as mp
    from mediapipe.tasks.python import BaseOptions,vision
    p=argparse.ArgumentParser(description=__doc__)
    for k in ('source','v3','v4','chunks','hand-model','rtm-hand-model','rtm-body-model','output'):p.add_argument('--'+k,type=Path,required=True)
    p.add_argument('--missing-stride',type=int,default=8);a=p.parse_args()
    m,base,raw,hands,ht,bt,missing,w,h=load(a.source,a.v3,a.v4)
    if a.output.exists():raise FileExistsError(a.output)
    rows={};hashes={};H={};B={}
    for f in sorted(a.chunks.glob('*.jsonl')):
        hashes[f.name]=digest(f)
        for r in read(f):
            i=r['frame']
            if i in rows or i not in raw or r['source_pts_seconds']!=base[i]['source_pts_seconds'] or r['shot_id']!=base[i]['shot_id']:raise ValueError('chunk integrity')
            rows[i]=r
            for x in r['hands']:
                k=(i,x['track_id'],x['side']);
                if k in H:raise ValueError('duplicate hand')
                H[k]=x
            for x in r['bodies']:
                k=(i,x['track_id']);
                if k in B:raise ValueError('duplicate body')
                B[k]=x
    if set(rows)!=set(raw):raise ValueError('incomplete coverage')
    expected_missing={k for j,k in enumerate(sorted(missing)) if j%a.missing_stride==0}
    if not expected_missing<=set(H):raise ValueError('sample missing')
    hand_review=[];body_review=[];stats=Counter()
    for i,t,s in sorted(ht):
        a0=H.get((i-1,t,s));b=H.get((i,t,s));state='insufficient'
        if a0 and b:
            stats['hand_flag_pairs_attempted']+=1
            if a0['status']==b['status']=='independent_2d_candidate':state='independent_2d_pair_candidate'
            elif partial(a0) and partial(b):state='partial_2d_pair_candidate'
        stats['hand_flag_'+state]+=1;hand_review.append({'frame':i,'track_id':t,'side':s,'status':state,'physical_3d_rotation_verified':False})
    for i,t in sorted(bt):
        a0=B.get((i-1,t));b=B.get((i,t));state='insufficient';detail={}
        if a0 and b:stats['body_flag_pairs_attempted']+=1
        if a0 and b and a0['status']==b['status']=='independent_2d_candidate':
            def anch(q):
                p=np.array(q['points_xy'])[[5,6,11,12]]/[w,h];c=p.mean(0);return c,max(.04,2*max(np.linalg.norm(p-c,axis=1)))
            c,s=anch(a0);d,r=anch(b);dist=float(np.linalg.norm((d-c)*[w/h,1])/max(s,r));ratio=float(r/s)
            disagreement=max(a0['normalized_median_distance'] if a0['normalized_median_distance'] is not None else 99,b['normalized_median_distance'] if b['normalized_median_distance'] is not None else 99)
            state='independent_smooth_candidate' if dist<=.35 and .65<=ratio<=1.55 else 'independent_jump_candidate'
            detail={'independent_displacement':dist,'independent_scale_ratio':ratio,'model_disagreement':disagreement,'independent_motion_status':state}
            stats['body_independent_valid_pairs']+=1;stats[state]+=1
            if disagreement>.35:state='model_disagreement_review'
        stats['body_flag_'+state]+=1;body_review.append({'frame':i,'track_id':t,'status':state,**detail})
    targets={k for k in expected_missing if partial(H[k])};stats['missing_partial']=len(targets);stats['missing_sample']=len(expected_missing);stats['missing_full_rtm']=sum(H[k]['status']=='independent_2d_candidate' for k in expected_missing)
    stats['existing_partial']=sum(partial(v) for k,v in H.items() if k not in missing);stats['existing_partial_agree']=sum(partial(v) and (v.get('mediapipe_comparison',{}).get('normalized_median_distance') is not None) and v['mediapipe_comparison']['normalized_median_distance']<=.25 for k,v in H.items() if k not in missing)
    additions=[];cap=cv2.VideoCapture(str(a.source));cap.set(cv2.CAP_PROP_ORIENTATION_AUTO,0);cv2.setNumThreads(1)
    opts=vision.HandLandmarkerOptions(base_options=BaseOptions(model_asset_path=str(a.hand_model),delegate=BaseOptions.Delegate.CPU),running_mode=vision.RunningMode.IMAGE,num_hands=2)
    try:
        with vision.HandLandmarker.create_from_options(opts) as det:
            for i in range(max((k[0] for k in targets),default=-1)+1):
                ok,frame=cap.read()
                if not ok or frame.shape[:2]!=(h,w):raise ValueError('decode')
                keys=[k for k in targets if k[0]==i]
                if not keys:continue
                slots=make_slots(raw[i],w,h);existing=[v for k,v in hands.items() if k[0]==i]
                for k in keys:
                    slot=next(s for s in slots if (s['track_id'],s['side'])==k[1:]);stats['rescue_attempts']+=1
                    r=rescue(frame,slot,slots,H[k],existing,det,mp,w,h)
                    if r is not None:additions.append({'frame':i,'hand':r});existing.append(r)
    finally:cap.release()
    out=copy.deepcopy(base)
    for r in additions:
        i=r['frame'];v=r['hand'];c=next(c for c in out[i]['motion_candidates'] if c['track_id']==v['owner_track_id']);side=v['owner_pose_side']
        if any(x['side']==side for x in c['hand_geometry_separate_model_space']):raise ValueError('overwrite')
        c['hand_geometry_separate_model_space'].append({'side':side,'palm_basis':v['model_palm_basis'],'finger_angles_deg':v['finger_interior_angles_deg'],'model_palm_quaternion_xyzw':v['model_palm_quaternion_xyzw'],'finger_model_local_swing_xyzw':fingers(v),'rotation_continuity_status':'new_cross_model_candidate','v5_observation':'rtmpose_guided_mediapipe','independent_2d_agreement':v['independent_2d_agreement']})
    if digest(a.source)!=m['source_sha256']:raise ValueError('source changed')
    a.output.mkdir(parents=True,exist_ok=False)
    paths={'preview.jsonl':out,'independent-observations.jsonl':[rows[i] for i in sorted(rows)],'rescue-observations.jsonl':additions}
    for name,rs in paths.items():
        with (a.output/name).open('x') as f:
            for r in rs:f.write(json.dumps(r,allow_nan=False,separators=(',',':'))+'\n')
    stats.update(independent_hand_attempts=len(H),independent_body_attempts=len(B),hand_strict_accepted=sum(x['status']=='independent_2d_candidate' for x in H.values()),before_hands=m['stats']['after_hands'],after_hands=m['stats']['after_hands']+len(additions),new_cross_model_candidates=len(additions))
    report={'schema':'with-ai-motion-lab-v1','status':'v5_targeted_crosscheck','source_sha256':m['source_sha256'],'total_frames':len(out),'reviewed_formation_frames':len(rows),'all_missing_slots':len(missing),'missing_stride':a.missing_stride,'model_sha256':{'rtmpose_hand':digest(a.rtm_hand_model),'rtmpose_body':digest(a.rtm_body_model),'mediapipe_hand':digest(a.hand_model)},'baseline_sha256':m['files_sha256'],'chunks_sha256':hashes,'stats':dict(stats),'hand_flag_review':hand_review,'body_flag_review':body_review,'files_sha256':{n:digest(a.output/n) for n in paths},'limitations':['Top-down RTMPose yields 2D proposals, not verified detections or 3D orientation.','No old 3D hand or body overwritten.','Sampled missing slots only; not all 2191.','Independent spatial continuity is not proof of member identity.']}
    (a.output/'pipeline-report.json').write_text(json.dumps(report,indent=2,allow_nan=False));print(json.dumps(stats,indent=2))
if __name__=='__main__':main()
