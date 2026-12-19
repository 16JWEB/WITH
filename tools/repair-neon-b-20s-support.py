
import sys, struct
from pathlib import Path
path=Path(sys.argv[1])
data=path.read_bytes()
magic,n=struct.unpack_from('<4sI',data)
assert (magic,n)==(b'WFS1',1486)
patched=bytearray(data)
def ramp(f,a,b):
 u=min(1,max(0,(f-a)/(b-a)))
 return u*u*(3-2*u)
# B transfers anatomical L to R, as seen in 023 around 19.96–20.13.
# No retimed animation; the leg not carrying weight can still step.
for f in range(1187,1212):
 l=224*ramp(f,1186,1193)*(1-ramp(f,1198,1204))
 r=233*ramp(f,1197,1202)*(1-ramp(f,1207,1212))
 for side,v in enumerate((l,r)):
  idx=8+3*f+side
  patched[idx]=max(data[idx],round(v))
assert patched[:8+1187*3]==data[:8+1187*3] and patched[8+1212*3:]==data[8+1212*3:]
Path(sys.argv[2]).write_bytes(patched)

