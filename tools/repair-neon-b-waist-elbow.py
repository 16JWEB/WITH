"""B holds a bent right elbow with the wrist at the waist (original 023)."""
import math,sys
from pathlib import Path
import numpy as np

def norm(v):
    return v/max(np.linalg.norm(v),1e-10)
def ramp(t,a,b):
    u=max(0,min(1,(t-a)/(b-a)))
    return u*u*(3-2*u)
def fix(raw):
    assert raw[:12]==b'WDC2\xce\x05\x00\x00\x3c\x00\x46\x00'
    arr=np.frombuffer(raw[12:],'<i2').reshape(-1,70,3)
    out=arr.copy()
    for f in range(805,875):
        t=f/60
        weight=ramp(t,13.48,13.74)*(1-ramp(t,14.31,14.55))
        if not weight: continue
        p=arr[f].astype(float)/10000
        s,e,w,h=p[[6,8,41,10]]
        y=np.array([0.,1.,0.])
        x=norm((p[5]-p[6])*[1,0,1]); z=np.cross(x,y)
        target=h-.105*x+.17*y+.10*z
        delta=target-s; dist=np.linalg.norm(delta)
        u=norm(delta)
        upper=np.linalg.norm(e-s); lower=np.linalg.norm(w-e)
        d=max(abs(upper-lower)+.001,min(upper+lower-.001,dist))
        along=(upper*upper-lower*lower+d*d)/(2*d)
        pole=-x+.10*z
        outward=norm(pole-u*(pole@u))
        elbow=s+along*u+math.sqrt(max(0,upper*upper-along*along))*outward
        a=norm((1-weight)*norm(e-s)+weight*norm(elbow-s))
        b=norm((1-weight)*norm(w-e)+weight*norm(s+d*u-elbow))
        e2=s+a*upper;w2=e2+b*lower
        out[f,8]=np.rint(e2*10000)
        out[f,21:42]=arr[f,21:42]+np.rint((w2-w)*10000).astype('int16')
        # 023 B's other forearm stays up on the first marked beat,
        # then drops before the second; do not lock it in the same pose.
        lift=.88*ramp(t,13.62,13.76)*(1-ramp(t,13.93,14.15))
        if lift:
            s,e,w=p[[5,7,62]]
            a0=e-s; b0=w-e
            a=norm((1-lift)*norm(a0)+lift*norm(.59*x-.79*y+.05*z))
            b=norm((1-lift)*norm(b0)+lift*norm(.18*x+.94*y+.28*z))
            e2=s+a*np.linalg.norm(a0); w2=e2+b*np.linalg.norm(b0)
            out[f,7]=np.rint(e2*10000)
            out[f,42:63]=arr[f,42:63]+np.rint((w2-w)*10000).astype('int16')

    return raw[:12]+out.tobytes()
if __name__=='__main__':
    source,dest=map(Path,sys.argv[1:])
    dest.write_bytes(fix(source.read_bytes()))
