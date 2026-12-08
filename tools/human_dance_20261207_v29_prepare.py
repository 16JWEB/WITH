"""Prepare the tested V2-9 trial input from source-bound prior and DWPose data."""
import argparse,json,math,hashlib
from pathlib import Path
BASE='8ecab38df11948e91bb8a7dd5e53abf26605ff199965ad3eeca73eff895ccfc7'
DW='e54040bc600045af224c84716d389b80ebac656f7ea1a9a297cb9915d33910bd'
def run(baseline,dwpose,output):
 assert hashlib.sha256(Path(baseline).read_bytes()).hexdigest()==BASE
 assert hashlib.sha256(Path(dwpose).read_bytes()).hexdigest()==DW
 base=json.loads(Path(baseline).read_text());rs={r['frame']:r for r in json.loads(Path(dwpose).read_text())['rows']}
 edits=rejected=0
 for k,ps in base['anchors'].items():
  f=int(k)
  if f not in rs or f==350:continue
  for i,p in enumerate(ps):
   q=rs[f]['body'][i]
   if p is not None and q is not None:
    if math.dist(p,q)<=20:ps[i]=[(x+y)/2 for x,y in zip(p,q)];edits+=1
    else:rejected+=1
 for f in [379,380,381]:
  assert all(p is not None for p in rs[f]['body']);base['anchors'][str(f)]=rs[f]['body']
 def ref_at(f):
  lo,hi=(350,381) if f<400 else (470,494)
  kk=sorted(int(k) for k in base['anchors'] if lo<=int(k)<=hi)
  k=max(k for k in kk if k<=f);j=min(k for k in kk if k>=f)
  p,q=base['anchors'][str(k)],base['anchors'][str(j)]
  t=(f-k)/(j-k) if j>k else 0
  return [None if x is None or y is None else [(1-t)*u+t*v for u,v in zip(x,y)] for x,y in zip(p,q)]
 rows=[];hs=fs=0
 for f in sorted(rs):
  if 382<=f<=386:continue
  ref=ref_at(f);r=rs[f]
  hands=[h for h in r['hands'] if ref[2+3*h['side']] is not None and math.dist(h['points'][0],ref[2+3*h['side']])<=25]
  feet=[ft for ft in r['feet'] if ref[8+3*ft['side']] is not None and r['body'][8+3*ft['side']] is not None and math.dist(r['body'][8+3*ft['side']],ref[8+3*ft['side']])<=30]
  rows.append({'frame':f,'hands':hands,'feet':feet})
  hs+=len(hands);fs+=len(feet)
 base['rows']=rows;base['status']='V29 diagnostic blended anchors and two-crop distal candidates'
 Path(output).write_text(json.dumps(base,separators=(',',':')))
 print(json.dumps(dict(blended=edits,rejected=rejected,hands=hs,feet=fs)))
if __name__=='__main__':
 p=argparse.ArgumentParser()
 for k in ('baseline','dwpose','output'):p.add_argument('--'+k,required=True)
 a=p.parse_args();run(a.baseline,a.dwpose,a.output)
