
import math, struct, pathlib, sys
base=pathlib.Path(sys.argv[1]).read_bytes()
out=bytearray(base)
magic,n,fps,k=struct.unpack_from('<4sIHH',base)
assert (magic,n,fps,k)==(b'WDC2',1486,60,70)
lo,hi=557,568
foot=(13,15,16,17)
def offs(i,j): return 12+2*(i*210+j*3+1)
def at(i,j): return struct.unpack_from('<h',base,offs(i,j))[0]
def sole(i):return min(at(i,j) for j in foot)
start,end=sole(lo),sole(hi)
# Preserve the observed high point and landing; spread the drop across the
# original swing, with zero tangent at touchdown. No audio retiming or XY edits.
for i in range(lo+1,hi):
 t=(i-lo)/(hi-lo)
 target=round(start+(end-start)*(.5-.5*math.cos(math.pi*t)))
 dy=target-sole(i)
 for j in foot: struct.pack_into('<h',out,offs(i,j),at(i,j)+dy)
pathlib.Path(sys.argv[2]).write_bytes(out)
assert base[:offs(lo+1,0)]==out[:offs(lo+1,0)]
assert base[offs(hi,0):]==out[offs(hi,0):]
print('peak:',start,'landing:',end,'max frame descent:',max(sole(i)-sole(i+1) for i in range(lo,hi)), '->',max(min(struct.unpack_from('<h',out,offs(i,j))[0] for j in foot)-min(struct.unpack_from('<h',out,offs(i+1,j))[0] for j in foot) for i in range(lo,hi)))

