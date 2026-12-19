
"""NEON B: delay only the jump's vertical phase; preserve the authored horizontal travel.
023 visual timing (game-aligned, approximate): load at 7.60–7.68, air by 7.77,
tuck around 7.85–7.93, landing by 8.10. Never edits the retreat from 8.24 onward.
"""
import math
import struct
import sys
from pathlib import Path

src, support_src, out, support_out = [Path(p) for p in sys.argv[1:]]
base, weights = src.read_bytes(), support_src.read_bytes()
magic, n, fps, k = struct.unpack_from('<4sIHH',base)
assert (magic,n,fps,k)==(b'WDC2',1486,60,70)
assert struct.unpack_from('<4sI',weights)==(b'WFS1',n)
lo, hi = 449, 492
motion, contact = bytearray(base), bytearray(weights)
left, right = (13,15,16,17), (14,18,19,20)

def sm(x,a,b):
    u=max(0,min(1,(x-a)/(b-a)))
    return u*u*(3-2*u)
def off(i,k):
    return 12+2*(210*i+k*3)
def get(i,k):
    return struct.unpack_from('<hhh',base,off(i,k))
def from_frame(i,k,dim):
    q=math.floor(i); u=i-q
    return (1-u)*get(q,k)[dim]+u*get(q+1,k)[dim]
def mix(a,b,w):
    return a+(b-a)*w

for i in range(lo+1, hi):
    phase = 5.5 * sm(i,lo,462) * (1-sm(i,474,hi))
    j=i-phase
    dy=sum(from_frame(j,k,1)-get(i,k)[1] for k in (9,10))/2
    coords=[]
    for k in range(70):
        x,y,z=get(i,k)
        y=from_frame(j,k,1) if k in (11,12)+left+right else y+dy
        coords.append([x,y,z])
    # Three-degree knee tuck only after liftoff; rotate the shin/boot markers
    # about the knee as a unit so this authored bend keeps bone/boot dimensions.
    bend=math.radians(3.0) * sm(i,464,473) * (1-sm(i,473,481))
    c,s=math.cos(bend),math.sin(bend)
    for knee,foot in ((11,left),(12,right)):
        _,ky,kz=coords[knee]
        for k in foot:
            pos=coords[k]; y,z=pos[1]-ky,pos[2]-kz
            pos[1],pos[2] = ky+y*c-z*s, kz+y*s+z*c
    for k,p in enumerate(coords):
        struct.pack_into('<hhh',motion,off(i,k),*[round(x) for x in p])
    jj=math.floor(j)
    for side in (0,1):
        w=mix(weights[8+jj*3+side],weights[8+(jj+1)*3+side],j-jj)
        # Fit the visibly grounded load, ease out over six frames. Landing
        # comes back in the original 8.10 beat, not during the airborne tuck.
        loading=sm(i,lo,455)*(1-sm(i,461,467))
        landing=sm(i,481,487)*(1-sm(i,487,hi))
        value=max(mix(weights[8+i*3+side],w,sm(i,lo,454)*(1-sm(i,488,hi))),
                  loading*(227 if side==0 else 239),
                  landing*(205 if side==0 else 188))
        if i >= 474:
            land=sm(i,477,487)
            finish=sm(i,487,hi)
            steady=land*(205 if side==0 else 180)
            value=mix(steady,weights[8+i*3+side],finish)
        contact[8+i*3+side]=round(value)

assert motion[:off(lo+1,0)]==base[:off(lo+1,0)] and motion[off(hi,0):]==base[off(hi,0):]
assert contact[:8+(lo+1)*3]==weights[:8+(lo+1)*3] and contact[8+hi*3:]==weights[8+hi*3:]
out.write_bytes(motion)
support_out.write_bytes(contact)

