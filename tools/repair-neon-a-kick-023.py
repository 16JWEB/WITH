"""Local NEON A kick: length-preserving higher swing and deeper knee tuck."""
import math
from pathlib import Path
import sys
from importlib import import_module

codec = import_module("repair-neon-early-jump-023")
FIRST, LAST = 699, 747
SWING_HIP, SWING_KNEE = 9, 11
SWING_FOOT = (13, 15, 16, 17)

def profile(f, keys):
    for (a, x),(b,y) in zip(keys,keys[1:]):
        if a <= f <= b:
            return x+(y-x)*codec.ease(f,a,b)
    return 0

def rotate_x(p, pivot, angle):
    x, y, z = p
    _, ky, kz = pivot
    c,s = math.cos(angle), math.sin(angle)
    return x, ky+(y-ky)*c-(z-kz)*s, kz+(y-ky)*s+(z-kz)*c

def rewrite(raw):
    header, marker = codec.HEADER, codec.MARKER
    assert header.unpack_from(raw)==(b"WDC2",1486,60,70)
    edited = bytearray(raw)
    for f in range(FIRST+1,LAST):
        base=header.size+f*70*marker.size
        pts=[marker.unpack_from(raw,base+k*marker.size) for k in range(70)]
        lift=math.radians(profile(f,[(699,0),(709,-11),(715,-11),(726,-6),(743,0)]))
        tuck=math.radians(profile(f,[(705,0),(714,7),(725,18),(734,13),(747,0)]))
        knee=rotate_x(pts[SWING_KNEE],pts[SWING_HIP],lift)
        marker.pack_into(edited,base+SWING_KNEE*marker.size,*map(round,knee))
        for k in SWING_FOOT:
            p=rotate_x(rotate_x(pts[k],pts[SWING_HIP],lift),knee,tuck)
            marker.pack_into(edited,base+k*marker.size,*map(round,p))
    return edited

if __name__=="__main__":
    source,output=map(Path,sys.argv[1:])
    assert source.resolve()!=output.resolve()
    output.write_bytes(rewrite(source.read_bytes()))
