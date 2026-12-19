"""NEON A, offline 023 reference: preserve pose and hop; bound apparent floor travel."""
import hashlib,json,struct,sys
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter1d
from scipy.optimize import Bounds,LinearConstraint,minimize
motion,support,reference,out,report=map(Path,sys.argv[1:6])
raw=motion.read_bytes()
magic,n,hz,k=struct.unpack_from('<4sIHH',raw)
assert (magic,n,hz,k)==(b'WDC2',1486,60,70)
S=np.frombuffer(support.read_bytes()[8:],dtype='u1').reshape(n,3)
P=np.frombuffer(raw[12:],'<i2').reshape(n,k,3).astype(float)/1e4
center=(P[:,9]+P[:,10])/2
time=np.arange(n)/hz
anchor=456
rows=[]
for line in reference.read_text(encoding='utf-8').splitlines():
    r=json.loads(line); a=r['roles'].get('A')
    if a and 7.40<=r['game_s']<=10.66 and a['torso']>75 and min(np.array(a['scores'])[[5,6,11,12]])>=2.2:
        rows.append((r['game_s'],a['x']))
rt,rx=np.array(rows).T
rx=gaussian_filter1d(np.interp(time,rt,rx),1.7)
# Stage x is estimated from relative screen position and torso size;
# do not infer an absolute Z distance from this one camera.
x=(rx-rx[anchor])*.00315-(center[:,0]-center[anchor,0])
x=np.clip(x,-.085,.56)
def ease(start,end):
    z=np.clip((time-start)/(end-start),0,1)
    return z*z*z*(z*(z*6-15)+10)
x*=ease(7.56,7.75)*(1-ease(10.62,12.04))
# The visible hop lands essentially in place. The measured master, not the
# view angle, supplies the signed fore/aft spike to remove. Stop the debt
# from leaking into a planted recovery step.
z=-np.clip(center[:,2]-center[anchor,2],0,.205)*ease(7.62,7.77)*(1-ease(8.83,9.46))
lo,hi=456,724
t=time[lo:hi+1]; w=S[lo:hi+1,:2].max(1)/255
m=len(t);D=np.diff(np.eye(m),axis=0);D2=np.diff(np.eye(m),n=2,axis=0)
c=np.maximum(w[:-1],w[1:]); conf=np.ones(m)
conf[(t<7.58)|(t>11.9)]=2
limit0=np.interp(c,[0,.26,.60,.85,1],[1.56,1.26,.36,.19,.15])/hz
limit1=np.interp(c,[0,.26,.60,.85,1],[1.43,1.19,.30,.11,.08])/hz
def solve(goal,limit,landmarks):
    l=np.r_[0,np.full(m-2,-.8),0];u=np.r_[0,np.full(m-2,.8),0]
    for frame,value in landmarks.items():l[frame-lo]=u[frame-lo]=value
    bound=Bounds(l,u)
    target=goal[lo:hi+1]
    H=np.diag(conf)+D.T@(D*(1+28*c**4)[:,None])+D2.T@D2*280
    q=target*conf
    s=minimize(lambda p:.5*p@H@p-q@p,np.zeros(m),jac=lambda p:H@p-q,
               bounds=bound,constraints=[LinearConstraint(D,-limit,limit)],method='SLSQP',
               options={'maxiter':300,'ftol':1e-9})
    assert s.success,s.message
    res=np.zeros(n);res[lo:hi+1]=s.x
    return np.rint(res*1e4).astype(np.int16)
dx,dz=solve(x,limit0,{468:-.080,480:-.078,486:-.063}),solve(z,limit1,{486:-.186})
delta=np.stack([dx,np.zeros(n,dtype=np.int16),dz],axis=-1)
src=np.frombuffer(raw[12:],'<i2').reshape(n,k,3)
next=src+delta[:,None,:]
assert np.array_equal(next[:,:,1],src[:,:,1])
assert np.array_equal(next-next[:,:1],src-src[:,:1])
next_bytes=raw[:12]+next.astype('<i2').tobytes();out.write_bytes(next_bytes)
changed=np.where(np.any(delta!=0,axis=1))[0]
contact=(S[:-1,:2].max(1)>=179)&(S[1:,:2].max(1)>=179)
Dxy=np.linalg.norm(np.diff(delta[:,[0,2]].astype(float),axis=0),axis=-1)*.0001
def source_at(f):
    p=(next[f,9]+next[f,10])*.5/1e4
    return {'raw_xz_delta':(center[f]-center[anchor])[[0,2]].tolist(),
            'updated_xz_delta':(p-center[anchor])[[0,2]].tolist(),
            'correction_xz':(delta[f,[0,2]]/1e4).tolist()}
held=(rt>=7.65)&(rt<=10.55)&((rt*6).astype(int)%2==1)
ii=np.rint(rt[held]*hz).astype(int); xobs=np.interp(time[ii],rt,rx[np.rint(rt*hz).astype(int)])
refpath=(xobs-rx[anchor])*.00315
e=[np.mean(abs(path[ii]-path[anchor]-refpath)) for path in (center[:,0],center[:,0]+dx/1e4)]
meta={'sourceSha256':hashlib.sha256(raw).hexdigest(),'candidateSha256':hashlib.sha256(next_bytes).hexdigest(),
      'changedFrames':[int(changed[0]),int(changed[-1])],'pairedLateralEstimateMAE':e,
      'strongContactAddedXZPerFrameM':float(max(Dxy[contact])),
      'peakTranslationXZ':(np.max(np.abs(delta[:,[0,2]]),axis=0)/1e4).tolist(),
      'frames':{f:source_at(f) for f in (456,468,480,486,500,522,540,558,576,600,636,666,700,724)},
      'scope':'Rigid source-coordinate X/Z translation only; Y, rotations, timestamps and original support data untouched. X fit approximates screen-to-stage scale. Fade handoff during the next lighter steps.'}
report.write_text(json.dumps(meta,indent=2),encoding='utf-8')
print(json.dumps(meta,indent=2))

