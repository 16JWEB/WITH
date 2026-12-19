"""Compose nonoverlapping, evidence-bounded NEON review edits before normal master sync."""
import argparse,hashlib,json,pathlib,struct
import numpy as np
P=pathlib.Path
OPEN=(100,201)
MID=((648,713),(1110,1164))
TAIL=(1418,1486)
fps=60
def digest(x):return hashlib.sha256(x).hexdigest()
def read(p):
 b=p.read_bytes()
 if struct.unpack_from('<4sIHH',b)!=(b'WDC2',1486,60,70):raise ValueError(p)
 return b,np.frombuffer(b,'<i2',offset=12).reshape(1486,70,3)
def as_intervals(x):
 return [[int(v[0]),int(v[-1])+1] for v in np.split(x,np.flatnonzero(np.diff(x)>1)+1) if len(v)]
def run(args):
 out=args.out;out.mkdir(parents=True,exist_ok=True)
 ledger={}
 for k in 'ab':
  base,b=read(P(f'world/assets/motion/duet-{k}-walkoff-023.motion'))
  c=b.copy();claimed=np.zeros(1486,dtype=bool);proof=[]
  srcs=[]
  if k=='b':srcs.append(('opening',args.opening,[OPEN]))
  if getattr(args,'mid_'+k,None):srcs.append(('mid',getattr(args,'mid_'+k),MID))
  if getattr(args,'tail_'+k,None):srcs.append(('exit',getattr(args,'tail_'+k),[TAIL]))
  for name,file,spans in srcs:
   if file is None:continue
   bytes_,q=read(file)
   frames=np.flatnonzero(np.any(b!=q,axis=(1,2)))
   if not len(frames):continue
   if claimed[frames].any() or not np.logical_or.reduce([(frames>=i)&(frames<j) for i,j in spans]).all():
    raise RuntimeError(f'{k} {name}: edits outside exclusive frame range {spans}: {as_intervals(frames)}')
   if name=='opening' and not np.array_equal(q[:,13:21],b[:,13:21]):raise RuntimeError('Opening foot positions edited')
   if name=='mid' and not np.array_equal(q[:,9:21],b[:,9:21]):raise RuntimeError('Mid lower body edited')
   c[frames]=q[frames];claimed[frames]=True
   proof.append({'name':name,'frames':as_intervals(frames),'input_sha256':digest(bytes_)})
  if not np.array_equal(b[960:1080],c[960:1080]):raise RuntimeError(f'{k}: high-low accent edited')
  final=base[:12]+c.astype('<i2').tobytes()
  (out/f'duet-{k}-review.motion').write_bytes(final)
  ledger[k]={'base':digest(base),'final':digest(final),'proof':proof}
 (out/'merge-audit.json').write_text(json.dumps(ledger,indent=2),encoding='utf-8')
 print(json.dumps(ledger,indent=2))
if __name__=='__main__':
 p=argparse.ArgumentParser()
 for key in ['opening','mid-a','mid-b','tail-a','tail-b']:
  p.add_argument('--'+key,type=P)
 p.add_argument('--out',type=P,required=True)
 run(p.parse_args())

