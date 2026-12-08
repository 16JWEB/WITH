"""Audit V3/V4 private result bundles without altering or uploading observations."""
import argparse, hashlib, json, math
from pathlib import Path
from collections import Counter

def sha(p):
    with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def read(p):
    return [json.loads(s) for s in p.open()]
def require(ok,why):
    if not ok:raise ValueError(why)
def flags(rows,target):
    return {(r['frame'],c['track_id'],h['side']) for r in rows if r['frame'] in target for c in r['motion_candidates'] for h in c['hand_geometry_separate_model_space'] if h.get('rotation_continuity_status')=='large_change_review'}
def quat(q):
    return len(q)==4 and all(math.isfinite(x) for x in q) and abs(sum(x*x for x in q)-1)<.002
def audit(source,baseline,result):
    report=json.loads((result/'pipeline-report.json').read_text())
    require(sha(source)==report['source_sha256'],'source hash')
    for root,hashes in ((baseline,report['baseline_sha256']),(result,report['files_sha256'])):
        for n,h in hashes.items():require(sha(root/n)==h,'bundle hash '+n)
    x=read(baseline/'preview.jsonl');y=read(result/'preview.jsonl');raw=read(baseline/'roi-observations.jsonl');retry=read(result/'retry-observations.jsonl')
    target={r['frame'] for r in raw}
    require(len(target)==len(raw) and len(x)==len(y),'frame count')
    done={r['frame'] for r in retry}
    require(len(done)==len(retry) and done<=target,'retry coverage')
    require(len(done)==report['processed_frames'] and len(target)==report['requested_frames'],'reported coverage')
    if report['status']=='precision_v4_complete':require(done==target,'incomplete')
    counts=Counter()
    for i,(a,b) in enumerate(zip(x,y)):
        require(a['frame']==b['frame']==i,'frame order')
        require(all(a[k]==b[k] for k in ('shot_id','cut_before','source_pts_seconds','relative_seconds')),'timing')
        if i not in target:require(a==b,'unselected row changed');continue
        require(len(a['motion_candidates'])==len(b['motion_candidates']),'pose count')
        for c,d in zip(a['motion_candidates'],b['motion_candidates']):
            require(all(d[k]==v for k,v in c.items() if k!='hand_geometry_separate_model_space'),'original body data changed')
            old=c['hand_geometry_separate_model_space'];new=d['hand_geometry_separate_model_space']
            sides={h['side'] for h in new}
            require(len(sides)==len(new) and {h['side'] for h in old}<=sides,'hand ownership or loss')
            counts['before_hands']+=len(old);counts['after_hands']+=len(new)
            counts[d.get('v4_track_evidence',{}).get('status','missing_track_evidence')]+=1
            for h in new:
                q=h.get('model_palm_quaternion_xyzw')
                if q is not None:require(quat(q),'palm quaternion');counts['palm_quaternions']+=1
                for v in h.get('finger_model_local_swing_xyzw',{}).values():
                    require(len(v)==3,'finger channel count')
                    for q in v:
                        if q is not None:require(quat(q),'finger quaternion');counts['finger_swing_candidates']+=1
    f,g=flags(x,target),flags(y,target)
    def format_keys(keys):return [{'frame':i,'track_id':t,'side':s} for i,t,s in sorted(keys)]
    return {'schema':'with-ai-motion-lab-precision-audit-v1','source_sha256':report['source_sha256'],'baseline_preview_sha256':sha(baseline/'preview.jsonl'),'result_preview_sha256':sha(result/'preview.jsonl'),'total_frames':len(x),'target_frames':len(target),'retried_frames':len(done),'counts':dict(counts),'flags':{'before':len(f),'after':len(g),'retained':len(f&g),'cleared':len(f-g),'new':len(g-f),'cleared_keys':format_keys(f-g),'new_keys':format_keys(g-f)},'limitations':['Flag changes are not verified accuracy improvements.','A changed hand can affect the following adjacent rotation flag.','Lane identity and model-local rotation are not anatomical ground truth.']}
def main():
    p=argparse.ArgumentParser(description=__doc__)
    for k in ('source','baseline','result','output'):p.add_argument('--'+k,type=Path,required=True)
    a=p.parse_args();r=audit(a.source,a.baseline,a.result)
    with a.output.open('x') as f:json.dump(r,f,indent=2,allow_nan=False)
    print(json.dumps({k:v for k,v in r.items() if k!='flags'},indent=2));print({k:v for k,v in r['flags'].items() if not k.endswith('_keys')})
if __name__=='__main__':main()
