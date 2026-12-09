"""Independent GLB eye exposure diagnostic; not a full 3D collision test.
Run: python tools/juni-eye-multiview.py <candidate.glb> --output <proof.json>
Requires numpy. Evaluates exported triangles at seven fixed viewing angles.
No runtime character, old JUNI, or world files are modified.
"""
import argparse,json,math,struct
from pathlib import Path
import numpy as np

def load(path):
    b=Path(path).read_bytes()
    magic,version,length=struct.unpack_from('<4sII',b)
    assert magic==b'glTF' and version==2 and length==len(b)
    n,kind=struct.unpack_from('<II',b,12)
    assert kind==0x4e4f534a
    doc=json.loads(b[20:20+n])
    start=20+n
    bn,bkind=struct.unpack_from('<II',b,start)
    assert bkind==0x004e4942
    blob=memoryview(b)[start+8:start+8+bn]
    def accessor(i):
        a=doc['accessors'][i]
        v=doc['bufferViews'][a['bufferView']]
        dtype=np.dtype({5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1'}[a['componentType']])
        cols={'SCALAR':1,'VEC3':3}[a['type']]
        offset=v.get('byteOffset',0)+a.get('byteOffset',0)
        stride=v.get('byteStride',cols*dtype.itemsize)
        return np.ndarray((a['count'],cols),dtype,buffer=blob,offset=offset,strides=(stride,dtype.itemsize)).copy()
    out={}
    for node in doc['nodes']:
        if 'mesh' not in node: continue
        assert not any(k in node for k in ('matrix','translation','rotation','scale')), 'Unexpected transformed mesh'
        name=node.get('name','')
        kind='skin' if 'head and neck' in name else ('l' if name.endswith('eye l') else ('r' if name.endswith('eye r') else None))
        if kind is None: continue
        assert kind not in out
        parts=[]
        for p in doc['meshes'][node['mesh']]['primitives']:
            assert p.get('mode',4)==4
            xyz=accessor(p['attributes']['POSITION'])
            ind=accessor(p['indices']).reshape(-1,3)
            parts.append(xyz[ind])
        out[kind]=np.concatenate(parts)
    assert set(out)=={'skin','l','r'}
    return out

def basis(angle,elev):
    a,e=np.deg2rad([angle,elev])
    u=np.array([math.cos(a),0,-math.sin(a)])
    w=np.array([math.sin(a)*math.cos(e),math.sin(e),math.cos(a)*math.cos(e)])
    v=np.cross(w,u)
    return u,v,w

def depth(tris,angle,elev,lo,shape,step):
    u,v,w=basis(angle,elev)
    p=tris@np.stack([u,v,w],axis=1)
    p[:,:,:2]=(p[:,:,:2]-lo)/step
    h,n=shape
    buf=np.full((h,n),-np.inf)
    for t in p:
        x0,y0=np.maximum(np.ceil(t[:,:2].min(0)).astype(int),0)
        x1,y1=np.minimum(np.floor(t[:,:2].max(0)).astype(int),[n-1,h-1])
        if x1<x0 or y1<y0: continue
        a,b,c=t
        d=b-a
        f=c-a
        det=d[0]*f[1]-d[1]*f[0]
        if abs(det)<1e-10: continue
        yy,xx=np.mgrid[y0:y1+1,x0:x1+1]
        xx=xx-a[0]
        yy=yy-a[1]
        s=(xx*f[1]-yy*f[0])/det
        q=(d[0]*yy-d[1]*xx)/det
        mask=(s>=-1e-7)&(q>=-1e-7)&(s+q<=1+1e-7)
        z=a[2]+s*d[2]+q*f[2]
        sub=buf[y0:y1+1,x0:x1+1]
        np.maximum(sub,np.where(mask,z,-np.inf),out=sub)
    return buf

def review(path,step=.0003):
    mesh=load(path)
    results=[]
    for angle,elev in [(0,0),(-30,0),(30,0),(-60,0),(60,0),(0,15),(0,-15)]:
        u,v,w=basis(angle,elev)
        both=np.concatenate([mesh['l'],mesh['r']])
        xy=both@np.stack([u,v],axis=1)
        lo=xy.min((0,1))-.002
        hi=xy.max((0,1))+.002
        shape=tuple((np.ceil((hi-lo)/step).astype(int)+1)[::-1])
        s=depth(mesh['skin'],angle,elev,lo,shape,step)
        eyes={k:depth(mesh[k],angle,elev,lo,shape,step) for k in ['l','r']}
        stats={}
        for k,eye in eyes.items():
            other=eyes['r' if k=='l' else 'l']
            vis=np.isfinite(eye)&(eye>np.maximum(s,other)+.00005)
            yy,xx=np.where(vis)
            stats[k]={'visibleSamples':len(xx),
                      'widthMm':round(float(np.ptp(xx)*step*1000),2) if len(xx) else 0,
                      'heightMm':round(float(np.ptp(yy)*step*1000),2) if len(xx) else 0,
                      'outsideSkinProjection':int(np.sum(vis&~np.isfinite(s)))}
        results.append({'yawDeg':angle,'pitchDeg':elev,'eyes':stats})
    return {'method':'orthographic GLB triangle depth comparison','gridMm':step*1000,
            'full3DIntersectionCertified':False,'views':results}

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('glb')
    p.add_argument('--output')
    a=p.parse_args()
    result=json.dumps(review(a.glb),indent=2)
    print(result)
    if a.output: Path(a.output).write_text(result+'\n')
