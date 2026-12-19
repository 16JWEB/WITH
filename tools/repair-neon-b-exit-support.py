
"""NEON B: restore contact through a near-held exit segment and alternating steps."""
import struct
import sys
from pathlib import Path
base=Path(sys.argv[1]).read_bytes()
out=bytearray(base)
assert struct.unpack_from('<4sI',base)==(b'WFS1',1486)
def sm(v,a,b):
    x=min(1,max(0,(v-a)/(b-a)))
    return x*x*(3-2*x)
def pair(f):
    return base[8+3*f:10+3*f]
# Raw poses barely change in this span, but generated confidence drops and
# jumps repeatedly. Carry left support until right joins rather than snapping.
lo,hi=1328,1348
a,b=pair(lo),pair(hi)
for f in range(lo+1,hi):
    l=(a[0]+(198-a[0])*sm(f,lo,1338)) if f<=1338 else 198+(b[0]-198)*sm(f,1338,hi)
    r=a[1]+(b[1]-a[1])*sm(f,1332,hi)
    out[8+3*f:10+3*f]=bytes((round(l),round(r)))
# Alternating support in the visible exit. Do not force the swing leg.
for f in range(1350,1371):
    j=8+3*f+1
    out[j]=round(max(out[j],231*sm(f,1349,1357)*(1-sm(f,1365,1373))))
for f in range(1377,1400):
    j=8+3*f
    out[j]=round(max(out[j],219*sm(f,1375,1382)*(1-sm(f,1393,1400))))
assert all(u==v for u,v in zip(out[:8+1329*3],base[:8+1329*3]))
assert out[8+1400*3:]==base[8+1400*3:]
assert out[10::3]==base[10::3]
Path(sys.argv[2]).write_bytes(out)

