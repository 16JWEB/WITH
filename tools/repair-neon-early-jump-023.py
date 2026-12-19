"""023 early jump: bounded source-pose accents without retiming or touching contact."""
from pathlib import Path
import math, struct, sys

HEADER = struct.Struct("<4sIHH")
MARKER = struct.Struct("<hhh")
FIRST, END = 464, 481
FEET = ((11,(13,15,16,17)), (12,(14,18,19,20)))

def ease(frame,start,end):
    u=max(0,min(1,(frame-start)/(end-start)))
    return u*u*(3-2*u)

def rewrite(raw,role):
    magic,count,fps,joints=HEADER.unpack_from(raw)
    assert (magic,count,fps,joints)==(b"WDC2",1486,60,70)
    assert role in ("a","b")
    stride=MARKER.size*joints
    result=bytearray(raw)
    # A returns the heel first in 023. Finish its lift before that contact.
    release=478 if role=="a" else END
    for f in range(FIRST+1,release):
        w=ease(f,FIRST,470)*(1-ease(f,472,release))
        if not w:continue
        off=HEADER.size+f*stride
        orig=[MARKER.unpack_from(raw,off+k*MARKER.size) for k in range(joints)]
        y_lift=1080*w if role=="a" else 0
        pts=[[x,y+y_lift,z] for x,y,z in orig]
        angles=(0,6) if role=="a" else (16,18)
        for (knee, markers),degrees in zip(FEET,angles):
            if not degrees:continue
            theta=math.radians(degrees)*w
            c,s=math.cos(theta),math.sin(theta)
            _,ky,kz=pts[knee]
            for k in markers:
                x,y,z=pts[k]
                y,z=y-ky,z-kz
                pts[k]=[x,ky+y*c-z*s,kz+y*s+z*c]
        for k,point in enumerate(pts):
            assert point[0]==orig[k][0]
            MARKER.pack_into(result,off+k*MARKER.size,*map(round,point))
    assert raw[:HEADER.size+(FIRST+1)*stride]==result[:HEADER.size+(FIRST+1)*stride]
    assert raw[HEADER.size+END*stride:]==result[HEADER.size+END*stride:]
    return result

if __name__=="__main__":
    role,source,output=sys.argv[1:]
    assert Path(source).resolve()!=Path(output).resolve()
    Path(output).write_bytes(rewrite(Path(source).read_bytes(),role))
