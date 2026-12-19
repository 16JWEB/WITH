"""Open-stance 023 beat: shoulders face stage-front without shifting the feet."""
from pathlib import Path
import math,sys, numpy as np
def ease(t,a,b):
    u=max(0,min(1,(t-a)/(b-a)))
    return u*u*(3-2*u)
src,dest=map(Path,sys.argv[1:])
raw=src.read_bytes()
assert raw[:12]==b'WDC2\xce\x05\x00\x00\x3c\x00\x46\x00'
old=np.frombuffer(raw[12:],'<i2').reshape(-1,70,3)
out=old.copy()
ids=[5,6,7,8,*range(21,63)]
for f in range(1144,1167):
    t=f/60
    w=ease(t,19.07,19.20)*(1-ease(t,19.30,19.44))
    if not w:continue
    p=old[f].astype(float)
    center=.5*(p[5]+p[6]); axis=p[5]-p[6]
    heading=math.atan2(axis[2],axis[0])
    target=math.copysign(min(abs(heading),math.radians(4.5)),heading)
    angle=(target-heading)*w
    c,s=math.cos(angle),math.sin(angle)
    rot=np.array([[c,0,-s],[0,1,0],[s,0,c]])
    out[f,ids]=np.rint(center+(p[ids]-center)@rot.T)
assert np.array_equal(out[:,9:21],old[:,9:21])
dest.write_bytes(raw[:12]+out.tobytes())
