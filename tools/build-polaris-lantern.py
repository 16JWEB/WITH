"""Build the approved Polaris lantern as an independent Y-up glTF NPC prop."""
from pathlib import Path
import json, math, struct
from collections import defaultdict
from math import sin,cos,pi
import numpy as np

def mat(name,color,metal,rough,em=None):
    d={'name':name,'pbrMetallicRoughness':dict(baseColorFactor=[*color,1],metallicFactor=metal,roughnessFactor=rough)}
    if em: d['emissiveFactor']=em
    return d
materials=[
 mat('Burgundy lacquer',(.135,.016,.03),.14,.36),
 mat('Midnight blue leather',(.014,.027,.066),.03,.59),
 mat('Burnished gold',(.83,.46,.126),.66,.27),
 mat('Gold recess',(.39,.18,.046),.51,.40),
 mat('Light ice crystal',(.23,.61,.97),.19,.24,[.10,.34,.61]),
 mat('Deep ice crystal',(.039,.26,.66),.30,.25,[.018,.11,.28]),
 mat('Polar star core',(.61,.88,1),.15,.18,[.32,.66,.8]),
 mat('Wine grain',(.21,.029,.048),.07,.43),
]
groups=defaultdict(list)
def add(m,vs,fs,flat=False):
    vs=np.array(vs,dtype=float);fs=np.array(fs,dtype=int)
    if flat:
        vs=vs[fs].reshape(-1,3);fs=np.arange(len(vs)).reshape(-1,3)
    normals=np.zeros_like(vs)
    cross=np.cross(vs[fs[:,1]]-vs[fs[:,0]],vs[fs[:,2]]-vs[fs[:,0]])
    for i in range(3): np.add.at(normals,fs[:,i],cross)
    normals/=np.maximum(np.linalg.norm(normals,axis=1)[:,None],1e-12)
    groups[m].append((vs,normals,fs))
def tube(m,pts,r=.01,sides=9,depth=1):
    pts=np.asarray(pts,float);vs=[];fs=[]
    for i,p in enumerate(pts):
        tangent=pts[min(i+1,len(pts)-1)]-pts[max(i-1,0)];tangent/=np.linalg.norm(tangent)
        a=np.cross(tangent,np.array([0.,0.,1.]));a/=np.linalg.norm(a)
        b=np.cross(tangent,a)
        radius=r(i/(len(pts)-1)) if callable(r) else r
        for j in range(sides):
            z=2*pi*j/sides;vs.append(p+radius*(cos(z)*a+depth*sin(z)*b))
        if i:
            for j in range(sides):
                p0=(i-1)*sides+j;p1=(i-1)*sides+(j+1)%sides
                fs.extend([(p0,p1,p0+sides),(p1,p1+sides,p0+sides)])
    add(m,vs,fs)
def xshaft(y):
    if y<.90:return -.016*sin(max(0,y)*pi/.90)
    t=(y-.90)/1.34;return -.11*sin(pi*t)**2+.024*t
def collar(y,r,h,m=2):
    profile=[(0,.72),(.13,1),(.28,1),(.39,.83),(.61,.83),(.74,1),(.89,1),(1,.72)]
    tube(m,[(xshaft(y+h*(t-.5)),y+h*(t-.5),0) for t,a in profile],lambda t:r*profile[round(t*7)][1],16)
def ellipse(cx,cy,rx,ry,a,b,n,z=0):
    return [(cx+rx*cos(a+(b-a)*i/n),cy+ry*sin(a+(b-a)*i/n),z) for i in range(n+1)]
def star(cx,cy,z,rx,ry,small=0.63):
    N=16;outer=[];inner=[];mid=[]
    for i in range(N):
        a=pi/2+i*pi/8
        ratio=(1 if i%4==0 else small) if i%2==0 else .32
        outer.append((cx+rx*cos(a)*ratio,cy+ry*sin(a)*ratio,z))
        inner.append((cx+rx*.91*cos(a)*ratio,cy+ry*.91*sin(a)*ratio,z+.003))
        mid.append((cx+rx*.38*cos(a)*ratio,cy+ry*.38*sin(a)*ratio,z+.038))
    for sign in [-1,1]:
        mirror=lambda p:(p[0],p[1],z+(p[2]-z)*sign)
        for i in range(N):
            j=(i+1)%N
            def face(m,points,ix):
                add(m,list(map(mirror,points)),[f if sign==1 else tuple(reversed(f)) for f in ix],True)
            face(2,[outer[i],outer[j],inner[j],inner[i]],[(0,1,2),(0,2,3)])
            face(4 if i%2 else 5,[inner[i],inner[j],mid[j],mid[i]],[(0,1,2),(0,2,3)])
            face(6 if i%2 else 4,[mid[i],mid[j],(cx,cy,z+.057)],[(0,1,2)])
tube(0,[(xshaft(y),y,0) for y in np.linspace(.14,2.245,40)],lambda t:.044+.009*sin(pi*t),14)
# Slim lacquer grain. The diagonal brass inlay catches highlights without flattening the shaft.
for j in range(7):
    a=j*2*pi/7
    tube(7,[(xshaft(y)+.046*cos(a+.12*sin(y*8)),y,.046*sin(a+.12*sin(y*8))) for y in np.linspace(1.00,2.19,22)],.0018,4)
tube(2,[(xshaft(y)+.054*cos(a),y,.054*sin(a)) for y,a in zip(np.linspace(1.09,2.14,34),np.linspace(.4,2.55,34))],.0045,6)
for y,r,h in [(.12,.062,.10),(.20,.066,.058),(.50,.062,.052),(.93,.065,.056),(2.16,.064,.105),(2.24,.084,.071)]:
    collar(y,r,h)
tube(2,[(0,y,0) for y in [.024,.08,.117,.149]],lambda t:[.002,.034,.052,.046][round(t*3)],13)
tube(1,[(xshaft(y),y,0) for y in np.linspace(.52,.91,10)],.051,14)
for sign in [-1,1]:
    for phase in [0,pi]:
        tube(1,[(xshaft(y)+.052*cos(a),y,.052*sin(a)) for y,a in zip(np.linspace(.53,.90,30),phase+sign*np.linspace(0,3*pi,30))],.0042,5)
# Tapered openwork crescent, with the suspended gem offset into the open side.
a,b=.31*pi,1.80*pi
tube(2,ellipse(-.015,2.636,.35,.366,a,b,42),lambda t:.006+.014*sin(pi*t)**.57,11)
tube(2,ellipse(.052,2.644,.277,.345,.32*pi,1.812*pi,39),lambda t:.004+.009*sin(pi*t)**.76,9)
for i,theta in enumerate([.5*pi,.68*pi,.86*pi,1.04*pi,1.22*pi,1.40*pi,1.59*pi]):
    u,v=ellipse(-.015,2.636,.35,.366,theta,theta,1)[0],ellipse(.052,2.644,.277,.345,theta+.08*pi,theta,1)[0]
    pts=[]
    for f in np.linspace(0,1,11):
        p=(1-f)*np.array(u)+f*np.array(v)
        p[1]+=.024*sin(pi*f)*(-1 if i%2 else 1);pts.append(p)
    tube(3,pts,.0062,7)
for y,r,h in [(2.258,.078,.063),(2.291,.092,.042)]:collar(y,r,h)
cx=.115
tube(2,[(cx,2.983,0),(cx,2.925,0)],.0065,8)
tube(2,ellipse(cx,2.916,.015,.021,0,2*pi,16),.0047,7)
tube(2,[(cx,2.905,0),(cx,2.867,0)],.006,7)
star(cx,2.647,0,.237,.226)
star(-.267,2.548,.019,.055,.066,.54)
star(-.09,2.335,.014,.032,.040,.48)

def export(out):
    d=dict(asset=dict(version='2.0',generator='WITH Polaris mesh'),scene=0,scenes=[{'nodes':[0]}],nodes=[{'name':'Polaris Lantern A','mesh':0}],meshes=[{'primitives':[]}],materials=materials,accessors=[],bufferViews=[],buffers=[{}])
    binary=bytearray()
    def acc(a,dtype,typ,ct,target,bounds=False):
        a=np.asarray(a,dtype=dtype)
        while len(binary)%4: binary.append(0)
        o=len(binary);binary.extend(a.tobytes())
        b=len(d['bufferViews']);d['bufferViews'].append(dict(buffer=0,byteOffset=o,byteLength=a.nbytes,target=target))
        m=len(d['accessors']);n=dict(bufferView=b,componentType=ct,count=len(a),type=typ)
        if bounds:n.update(min=a.min(axis=0).tolist(),max=a.max(axis=0).tolist())
        d['accessors'].append(n);return m
    for m,parts in sorted(groups.items()):
        v=[];n=[];f=[];offs=0
        for pts,nor,ix in parts:
            v.extend(pts);n.extend(nor);f.extend((ix+offs).ravel());offs+=len(pts)
        d['meshes'][0]['primitives'].append(dict(material=m,attributes=dict(POSITION=acc(v,'<f4','VEC3',5126,34962,True),NORMAL=acc(n,'<f4','VEC3',5126,34962)),indices=acc(f,'<u2','SCALAR',5123,34963),mode=4))
    d['buffers'][0]['byteLength']=len(binary)
    j=json.dumps(d,separators=(',',':')).encode();j+=b' '*((-len(j))%4);binary+=b'\0'*((-len(binary))%4)
    out.write_bytes(struct.pack('<4sII',b'glTF',2,28+len(j)+len(binary))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(binary),b'BIN\0')+binary)
    print(out.name,len(binary),'buffer bytes',sum(len(f) for parts in groups.values() for _,_,f in parts),'tris')
export(Path(__file__).resolve().parents[1]/'world/assets/polaris-lantern-a.glb')
