"""Verify complete batch coverage, preserve original preview and export independent ROI candidates."""
import argparse, copy, json, math, shutil, os, tempfile
from pathlib import Path
from collections import Counter,defaultdict
import numpy as np
from extract_video import digest,probe
from motion_candidates import process

def interval(s):
    a,b=map(int,s.split(':'))
    if not 0<=a<=b:raise ValueError('range')
    return a,b

def coverage(rows):
    poses=hands=torso=all5=pairs=0;tracks=Counter();prev={};gaps=[];hand_frames=0
    for row in rows:
        cand=row['motion_candidates'];ids=set();nh=0
        for c in cand:
            tid=c['track_id'];ids.add(tid);tracks[tid]+=1;poses+=1;torso+=c.get('torso_quaternion_xyzw') is not None
            nh+=len(c.get('hand_geometry_separate_model_space',[]))
            if tid in prev:
                dt=row['relative_seconds']-prev[tid][1]
                if row['frame']==prev[tid][0]+1 and 0<dt<=.10:pairs+=1
                else:gaps.append(dt)
            prev[tid]=(row['frame'],row['relative_seconds'])
        hands+=nh;hand_frames+=nh>0;all5+=len(ids)==5
    return dict(frames=len(rows),pose_candidates=poses,usable_torso=torso,hand_candidates=hands,hand_frames=hand_frames,track_ids=len(tracks),all_five=all5,adjacent_track_pairs=pairs,nonadjacent_track_returns=len(gaps),track_frame_counts=dict(tracks))

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for k in ('source','baseline','chunks','output'):p.add_argument('--'+k,type=Path,required=True)
    p.add_argument('--source-sha256',required=True);p.add_argument('--range',type=interval,action='append',required=True);p.add_argument('--allow-partial',action='store_true');a=p.parse_args()
    if a.output.exists():raise FileExistsError(a.output)
    if digest(a.source)!=a.source_sha256:raise ValueError('source hash mismatch')
    s,ts=probe(a.source);w,h=int(s['width']),int(s['height']);base=[json.loads(l) for l in a.baseline.open()]
    if len(base)!=len(ts) or any(r['frame']!=i or abs(r['source_pts_seconds']-ts[i])>1e-5 for i,r in enumerate(base)):raise ValueError('baseline timing mismatch')
    target={i for lo,hi in a.range for i in range(lo,hi+1)}
    if not target or max(target)>=len(base):raise ValueError('target out of bounds')
    observed={};chunk_hashes={};raw_hand_count=0;missing=0;rotation_count=0;finger_angles=0
    for f in sorted(a.chunks.glob('*.jsonl')):
        rows=[json.loads(l) for l in f.open()];lo,hi=map(int,f.stem.split('-'))
        if [r['frame'] for r in rows]!=list(range(lo,hi+1)):raise ValueError('Incomplete chunk '+f.name)
        chunk_hashes[f.name]=digest(f)
        for r in rows:
            i=r['frame'];b=base[i]
            if i not in target or i in observed or any(r[k]!=b[k] for k in ('source_pts_seconds','relative_seconds','shot_id','cut_before')):raise ValueError('Duplicate or mismatched source row')
            ids=[c['track_id'] for c in r['poses']];slots=[(x['owner_track_id'],x['owner_pose_side']) for x in r['refined_hands']]
            if len(ids)>5 or len(ids)!=len(set(ids)) or any(not t.startswith(f"S{r['shot_id']:03d}-LANE") for t in ids) or len(slots)!=len(set(slots)) or any(t not in ids for t,side in slots):raise ValueError('Track/hand ownership mismatch')
            for c in r['poses']:
                if len(c['normalized'])!=33 or len(c['model_world'])!=33:raise ValueError('pose shape')
            for x in r['refined_hands']:
                if len(x['normalized'])!=21 or len(x['model_world'])!=21:raise ValueError('hand shape')
                q=x.get('model_palm_quaternion_xyzw');raw_hand_count+=1
                if q is not None:
                    if len(q)!=4 or not np.isfinite(q).all() or abs(np.linalg.norm(q)-1)>.001:raise ValueError('invalid quaternion')
                    rotation_count+=1
                finger_angles+=sum(v is not None for angles in x.get('finger_interior_angles_deg',{}).values() for v in angles)
            missing+=len(r['missing_hand_slots']);observed[i]=r
    if not observed:raise ValueError('no completed frames')
    if set(observed)!=target and not a.allow_partial:raise ValueError('Incomplete target; use explicit --allow-partial to export')
    raw=[observed.get(i,{**{k:r[k] for k in ('frame','source_pts_seconds','relative_seconds','shot_id','cut_before')},'poses':[],'hands':[],'refined_hands':[]}) for i,r in enumerate(base)]
    corrected=process(raw,w,h);result=copy.deepcopy(base);previous={};adjacent_rotations=0;large_rotation_flags=0
    for i in sorted(observed):
        row=corrected[i];lookup={(x['owner_track_id'],x['owner_pose_side']):x for x in row['refined_hands']}
        for c in row['motion_candidates']:
            for hand in c['hand_geometry_separate_model_space']:
                key=(row['shot_id'],c['track_id'],hand['side']);x=lookup[key[1:]];q=x.get('model_palm_quaternion_xyzw');old=previous.get(key)
                hand['model_palm_quaternion_xyzw']=q;hand['rotation_continuity_status']='unconfirmed_or_gap'
                if q is not None and old and i==old[0]+1 and 0<row['relative_seconds']-old[1]<=.10:
                    dot=float(np.dot(q,old[2]));q=(np.array(q)*(-1 if dot<0 else 1)).tolist();angle=math.degrees(2*math.acos(min(1.,abs(dot))))
                    hand['model_palm_quaternion_xyzw']=q;hand['adjacent_rotation_change_deg']=angle;hand['rotation_continuity_status']='large_change_review' if angle>60 else 'adjacent_model_local_candidate'
                    adjacent_rotations+=1;large_rotation_flags+=angle>60
                if q is not None:previous[key]=(i,row['relative_seconds'],q)
        result[i]['motion_candidates']=row['motion_candidates'];result[i]['identity_status']='spatial_lane_candidate_not_verified_identity'
    before=coverage([base[i] for i in sorted(observed)]);after=coverage([result[i] for i in sorted(observed)])
    if raw_hand_count<after['hand_candidates']:raise ValueError('unexpected hand fabrication')
    a.output.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(dir=a.output.parent,prefix='.formation-') as tmp:
        d=Path(tmp)/'result';d.mkdir();shutil.copyfile(a.baseline,d/'baseline-preview.jsonl')
        with (d/'roi-observations.jsonl').open('x') as f,(d/'preview.jsonl').open('x') as g:
            for i in sorted(observed):f.write(json.dumps(observed[i],allow_nan=False,separators=(',',':'))+'\n')
            for r in result:g.write(json.dumps(r,allow_nan=False,separators=(',',':'))+'\n')
        report={'schema':'with-ai-motion-lab-v1','status':'formation_batch_complete' if set(observed)==target else 'formation_batch_partial','source_sha256':a.source_sha256,'requested_frames':len(target),'processed_frames':len(observed),'missing_frames':sorted(target-set(observed)),'ranges':a.range,'chunks_sha256':chunk_hashes,'before':before,'after':after,'raw_hand_candidates':raw_hand_count,'eligible_missing_hand_slots':missing,'palm_rotation_candidates':rotation_count,'finger_interior_angles':finger_angles,'adjacent_palm_rotations':adjacent_rotations,'large_palm_rotation_review_flags':large_rotation_flags,'files_sha256':{f.name:digest(f) for f in d.iterdir()},'limitations':['Spatial lane IDs are not verified people or cross-cut identity.','Raw new ROI observations and old compact preview are separately preserved; previous full raw observations unavailable.','Quaternion hemisphere continuity is mathematical, not measured wrist or finger rotation accuracy.','No interpolation of missing fingers; excluded or unfinished frames retain baseline preview.']}
        (d/'pipeline-report.json').write_text(json.dumps(report,indent=2));os.rename(d,a.output)
    print(json.dumps(report,indent=2))
if __name__=='__main__':main()
