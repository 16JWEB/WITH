import json, math, hashlib, argparse
from pathlib import Path
# Screen-side chains must stay consistent across shoulder/elbow/wrist/knee.
CHAINS=((5,7,9,13),(6,8,10,14))
SOURCE='7d874fb1b11dab4e45e1a8327aa60fc87486dfc936a2cea4f1149db4ed5f5feb'
def sha(p):
 with open(p,'rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def run(source,raw,manual,out):
 if sha(source)!=SOURCE:raise ValueError('source mismatch')
 rows=json.loads(Path(raw).read_text())['rows']; refs=json.loads(Path(manual).read_text())
 if refs['source_sha256']!=SOURCE:raise ValueError('manual source mismatch')
 if [r['frame'] for r in rows]!=[r['frame'] for r in refs['frames']]:raise ValueError('frames mismatch')
 results=[]
 for row,ref in zip(rows,refs['frames']):
  p=row['members']['M3']; checks=[]
  for flip in (False,True):
   matched=[]
   for side,chain in zip(('screen_left','screen_right'),CHAINS[::-1] if flip else CHAINS):
    for name,idx in zip(('shoulder','elbow','wrist','knee'),chain):
     q=ref[side][name]; cand=p[idx]; d=None if cand is None or q is None else math.dist(cand['xy'],q['xy'])
     matched.append(dict(side=side,joint=name,model_index=idx,delta_px=d,status='missing' if d is None else 'within_manual_tolerance' if d<=q['tolerance_px'] else 'outside_manual_tolerance'))
   checks.append(dict(flip=flip,matched=sum(x['status']=='within_manual_tolerance' for x in matched),rows=matched))
  checks.sort(key=lambda q:q['matched'],reverse=True);best=checks[0]; ambiguous=best['matched']==checks[1]['matched']
  results.append(dict(frame=row['frame'],best=best,alternate=checks[1],side_mapping_ambiguous=ambiguous,manual_screen_side_proxy=ref,approved=False))
 report=dict(status='diagnostic_only',source_sha256=SOURCE,raw_sha256=sha(raw),manual_sha256=sha(manual),frames=len(results),reference_points=sum(q is not None for r in refs['frames'] for s in ('screen_left','screen_right') for q in r[s].values()),within_tolerance=sum(r['best']['matched'] for r in results),ambiguous_mappings=sum(r['side_mapping_ambiguous'] for r in results),approved_frames=0,results=results,limitations=['Manual approximate projected reference, not calibrated joint centers.','Screen-side mapping is not anatomical laterality. No hidden finger or true depth reconstruction.'])
 Path(out).write_text(json.dumps(report,indent=2));print({k:v for k,v in report.items() if k!='results'})
if __name__=='__main__':
 p=argparse.ArgumentParser();[p.add_argument('--'+k,required=True) for k in ('source','raw','manual','out')];a=p.parse_args();run(a.source,a.raw,a.manual,a.out)
