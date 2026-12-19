
"""Transplant observed digit shapes into NEON's shared master without changing palm/arms.
Anatomical role / side allowlist is separately visually reviewed."""
import argparse, hashlib, json, math, pathlib
import numpy as np

SIDES={'L':(62,42),'R':(41,21)}
IDS={'A':'duet-a','B':'duet-b'}
SEGMENTS=range(5)
READ=[1,5,9,13,17]
def unit(v):
 n=np.linalg.norm(v)
 return v/n if np.isfinite(n) and n>1e-6 else None
def basis(wrist,middle,index,pinky):
 y=unit(middle-wrist)
 if y is None:return None
 x=unit((index-pinky)-y*np.dot(index-pinky,y))
 if x is None:return None
 z=unit(np.cross(x,y))
 return np.stack((x,y,z),axis=1) if z is not None else None
def source_dirs(x):
 p=np.asarray(x,dtype=float)
 if p.shape!=(21,3) or not np.isfinite(p).all():return None
 b=basis(p[0],p[9],p[5],p[17])
 if b is None:return None
 a=np.stack([(p[k+1:k+4]-p[k:k+3])@b for k in READ])
 lengths=np.linalg.norm(a,axis=2)
 if np.min(lengths)<.001 or np.max(lengths)>.15:return None
 return a/lengths[:,:,None]
def sm(t):
 z=np.clip(t,0,1); return z*z*(3-2*z)
def candidate(base,samples,role,fps=60):
 data=np.frombuffer(base,dtype='<i2',offset=12).reshape((-1,70,3))
 out=data.copy(); mask=np.zeros(data.shape[:2],bool)
 used=[]
 for s in [s for s in samples if s['role']==role]:
  side=s['side']; wrist,c=SIDES[side]; rec=s['samples']
  ff=[int(p['inputFrame']) for p in rec]
  if len(ff)<4 or any(b-a!=1 for a,b in zip(ff,ff[1:])):continue
  if any(p['confidence'] not in ('two_pass','two_crops','whole_and_crop','whole_plus_crop') for p in rec):continue
  times=np.asarray([p['neonS'] for p in rec],float)
  if not (0<=times[0]<times[-1]<len(data)/fps) or np.max(abs(np.diff(times)-1/30))>.004:continue
  src=[source_dirs(p['points']) for p in rec]
  if any(z is None for z in src):continue
  smooth=np.asarray(src)
  if len(smooth)>=5:
   smooth[1:-1]=np.array(src)[:-2]*.19+np.array(src)[1:-1]*.62+np.array(src)[2:]*.19
  count=0
  for f in range(math.ceil(times[0]*fps),min(len(data),math.floor(times[-1]*fps)+1)):
   t=f/fps
   # Feather inside the observed interval only. No interpolation across missing video frames.
   fade=float(sm(min(t-times[0],times[-1]-t)/min(.055,(times[-1]-times[0])*.5)))
   if fade<.02:continue
   j=min(len(rec)-2,max(0,np.searchsorted(times,t,side='right')-1))
   u=np.clip((t-times[j])/(times[j+1]-times[j]),0,1)
   directions=smooth[j]*(1-u)+smooth[j+1]*u
   as_is=data[f].astype(float)
   b=basis(as_is[wrist],as_is[c+11],as_is[c+7],as_is[c+19])
   if b is None:continue
   changed=False
   for k in SEGMENTS:
    start=c+k*4
    orig=as_is[start:start+4][::-1]
    lens=np.linalg.norm(np.diff(orig,axis=0),axis=1)
    if np.min(lens)<12 or np.max(lens)>900:continue
    new=[orig[0].copy()]
    for n in range(3):
     old=(orig[n+1]-orig[n])/lens[n]
     aim=unit(b@directions[k,n])
     if aim is None:break
     angle=math.acos(float(np.clip(np.dot(old,aim),-.99999,.99999)))
     # Keep original segment length and cap the extrapolated orientation.
     alpha=min(fade*min(.75,2.25*(times[-1]-times[0])),math.radians(55)/max(angle,1e-4))
     mix=unit(old*(1-alpha)+aim*alpha)
     if mix is None:break
     new.append(new[-1]+mix*lens[n])
    if len(new)!=4 or np.max(np.linalg.norm(np.asarray(new)-orig,axis=1))>1100:continue
    q=np.rint(np.asarray(new)[::-1][:3])
    if np.any(abs(q)>32760):continue
    out[f,start:start+3]=q.astype('<i2')
    mask[f,start:start+3]=True;changed=True
   count+=int(changed)
  if count:used.append({'role':role,'side':side,'first':round(float(times[0]),4),'last':round(float(times[-1]),4),'observations':len(rec),'appliedFrames':count})
 if np.any(out[~mask]!=data[~mask]):raise AssertionError('Unexpected non-hand edit')
 change=np.any(out!=data,axis=2); diff=np.linalg.norm((out.astype(float)-data),axis=2)*.1
 return base[:12]+out.tobytes(),{'appliedRuns':used,'actualFrames':int(np.any(change,axis=1).sum()),'editedFingerKeys':int(change.sum()),'maxMm':round(float(diff.max()),3),'masterFrames':len(data)}
def h(b):return hashlib.sha256(b).hexdigest()
def main():
 p=argparse.ArgumentParser();p.add_argument('reviewed',type=pathlib.Path);p.add_argument('dest',type=pathlib.Path);p.add_argument('--repo',default=pathlib.Path('.'),type=pathlib.Path)
 a=p.parse_args(); review=json.loads(a.reviewed.read_text(encoding='utf-8-sig')); clips=a.repo/'world/assets/motion'; a.dest.mkdir(parents=True,exist_ok=True)
 assert review['schema']==1
 out={}
 for role,id in IDS.items():
  raw=(clips/(id+'-walkoff-023.motion')).read_bytes()
  assert raw[:4]==b'WDC2' and len(raw)==12+1486*70*3*2
  b,q=candidate(raw,review['segments'],role)
  (a.dest/(id+'-candidate.motion')).write_bytes(b)
  out[role]={**q,'beforeSHA256':h(raw),'candidateSHA256':h(b)}
 print(json.dumps(out,ensure_ascii=False))
 (a.dest/'hand-only-master-report.json').write_text(json.dumps(out,ensure_ascii=False,indent=2),encoding='utf8')
 if any(x['actualFrames']==0 for x in out.values()):raise SystemExit('One or both roles has no sufficiently observed contiguous hand edits; do not apply.')
if __name__=='__main__':main()
