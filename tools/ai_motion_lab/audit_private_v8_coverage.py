"""Offline checkpoint coverage and hand evidence audit. No source frames or coordinates exported."""
import argparse
import hashlib
import json
import math
from pathlib import Path

def joint_mask(h):
    """Reproduce raw-runner 2D agreement; no hidden joint recovery or depth claim."""
    keys=('rtm_scores','rtm_second_scores','peclr_candidates','rtm_xy','rtm_second_xy','mp_xy')
    if not all(k in h for k in keys):return None
    assert len(h['rtm_scores'])==len(h['rtm_second_scores'])==21
    mask=[a>=.35 and b>=.35 for a,b in zip(h['rtm_scores'],h['rtm_second_scores'])]
    eligible=[q for q in h['peclr_candidates'] if q['owner'] and q['error'] is not None and q['error']<=.25]
    if not (h['roi_after'] and h['rtm_owner_agreement'] and eligible):return [False]*21
    ref=h['mp_xy'];q=min(eligible,key=lambda q:q['error'])['xy']
    assert all(len(p)==21 for p in (q,ref,h['rtm_xy'],h['rtm_second_xy']))
    scale=max(1,math.dist(ref[9],ref[0]))
    return [mask[j] and all(math.dist(q[j],p[j])/scale<=.25 for p in (ref,h['rtm_xy'],h['rtm_second_xy'])) for j in range(21)]

def audit(root, frames, source_sha=None):
    seen=set(); result=dict(frames=0,slots=0,mp_observed=0,rtm_confirmed=0,peclr_attempts=0,
        three_model_joints=0,unconfirmed_joint_slots=0,frames_without_slots=0,local_track_links=0)
    result.update(joint_detail_slots=0,joint_agreement_counts=[0]*21)
    identity=None
    for p in sorted(Path(root).glob('*.json')):
        b=json.loads(p.read_text())
        rows=b['rows']; start,end=b['start'],b['end']
        assert 0<=start<end<=frames and start%30==0 and end==min(start+30,frames),p
        assert [r['frame'] for r in rows]==list(range(start,end)),p
        assert hashlib.sha256(json.dumps(rows,allow_nan=False,separators=(',',':')).encode()).hexdigest()==b['rows_sha256'],p
        ident=b['identity']; key=ident['source_sha256'] if 'source_sha256' in ident else ident['source']
        if source_sha is not None: assert key==source_sha,p
        if identity is None:identity=key
        assert key==identity,p
        for r in rows:
            i=r['frame'];assert i not in seen,p;seen.add(i)
            hands=r['hands'];slots=[h['slot'] if 'slot' in h else (h['track_id'],h['side']) for h in hands]
            assert len(slots)==len(set(slots)),(p,i)
            result['frames_without_slots']+=not hands
            for h in hands:
                assert h.get('physical_depth_verified',False) is False
                mp=bool(h.get('roi_after',h.get('fresh_mp',False)))
                rt=bool(h.get('rtm_owner_agreement',h.get('rtm',{}).get('status')=='independent_2d_candidate'))
                n=h.get('three_model_joints')
                if n is None:
                    pe=h.get('peclr',{});chosen=h.get('rtm_rgb_review') if h.get('peclr_rtm_source')=='rgb_roi' else h.get('rtm',{})
                    rt=bool(chosen and chosen.get('status')=='independent_2d_candidate')
                    n=sum(j['status']=='three_model_2d_agreement' for j in pe.get('joint_review_v7',[])) if rt and pe.get('status')=='corroborated_model_local_candidate' else 0
                assert isinstance(n,int) and 0<=n<=21 and (not n or (mp and rt)),(p,i)
                detail=joint_mask(h)
                if detail is not None:
                    assert sum(detail)==n,(p,i,'joint agreement mismatch')
                    result['joint_detail_slots']+=1
                    for j,v in enumerate(detail):result['joint_agreement_counts'][j]+=v
                result['slots']+=1;result['mp_observed']+=mp;result['rtm_confirmed']+=rt
                result['peclr_attempts']+=len(h.get('peclr_candidates',h.get('v8_candidates',[])))
                result['three_model_joints']+=n;result['unconfirmed_joint_slots']+=21-n
                result['local_track_links']+=bool(h.get('linked_previous_frame',False))
    result['joint_unconfirmed_counts']=[result['joint_detail_slots']-v for v in result['joint_agreement_counts']]
    result['frames']=len(seen);result['missing_frames']=sorted(set(range(frames))-seen)
    result['complete']=not result['missing_frames'];result['physical_depth_verified']=False
    return result

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('root',type=Path);p.add_argument('--frames',type=int,default=603)
    p.add_argument('--source-sha256');p.add_argument('--require-complete',action='store_true')
    a=p.parse_args();r=audit(a.root,a.frames,a.source_sha256);print(json.dumps(r,allow_nan=False))
    if a.require_complete and not r['complete']:raise SystemExit(1)
if __name__=='__main__':main()
