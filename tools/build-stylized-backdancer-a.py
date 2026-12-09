"""WITH-ANIME-A-8: single-surface illustrated eyes and sculpted anime hair contours, designed from private reference observations.
No copied game mesh/texture or previous anatomical head. Reference files stay local.
A static visual candidate, not a rig or visual approval.
"""
import bpy, math, json, os, struct
from pathlib import Path
from mathutils import Vector
from mathutils.geometry import interpolate_bezier
from math import sin, cos, pi, sqrt
OUT=Path(os.getenv("WITH_STYLIZED_OUTPUT","artifacts/stylized-backdancer-a")).resolve()
OUT.mkdir(parents=True,exist_ok=True)
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)
def mat(name,c,rough=.8,emission=.0):
    m=bpy.data.materials.new(name); m.diffuse_color=(*c,1); m.use_nodes=True
    p=m.node_tree.nodes.get("Principled BSDF"); p.inputs["Base Color"].default_value=(*c,1); p.inputs["Roughness"].default_value=rough
    p.inputs["Emission Color"].default_value=(*c,1);p.inputs["Emission Strength"].default_value=emission
    return m
skin=mat("warm peach cel skin",(.94,.70,.63),.94,.75)
skinlight=mat("soft cheek",(.85,.43,.38),.9,.32)
hair=[mat("peach blonde tone "+str(i),c,.94,.48) for i,c in enumerate([(.56,.32,.29),(.85,.53,.45),(.80,.46,.39),(.91,.63,.53),(.49,.25,.23)])]
ink=mat("espresso anime contour",(.065,.020,.023),.9,.12)
mouth=mat("warm rose mouth",(.45,.14,.14),.9,.20)
white=mat("warm ivory sclera",(.94,.90,.87),.9,.25)
iris=[mat("blue iris "+str(i),c,.75,.25) for i,c in enumerate([(.018,.030,.063),(.035,.070,.135),(.060,.16,.26),(.16,.39,.48)])]
pupil=mat("deep navy pupil",(.016,.031,.069))
shine=mat("eye sparkle",(1,1,1),.3)
hat=mat("midnight charcoal cap",(.018,.014,.024))
hatband=mat("cap seam",(.035,.026,.043))
gold=mat("gold bear ornament",(.98,.57,.10),.45)
goldlight=mat("gold trim",(1,.80,.28),.45)
neckmat=skin
def mesh(name,vs,fs,m):
    d=bpy.data.meshes.new(name);d.from_pydata(vs,[],fs);d.update()
    o=bpy.data.objects.new(name,d);bpy.context.collection.objects.link(o);o.data.materials.append(m)
    for f in d.polygons:f.use_smooth=True
    return o
def uvball(name,loc,scale,m):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=20,location=loc)
    o=bpy.context.object;o.name=name;o.scale=scale;o.data.materials.append(m)
    for p in o.data.polygons:p.use_smooth=True
    return o
def ringmesh(name,rings,m,n=72):
    v=[];f=[]
    for z,rx,ry,cy,power in rings:
        for j in range(n):
            a=2*pi*j/n
            # flatter broad anime face, rounded occiput.
            v.append((rx*sin(a),cy-ry*math.copysign(abs(cos(a))**power,cos(a)),z))
    for i in range(len(rings)-1):
        for j in range(n):
            k=i*n+j;l=i*n+(j+1)%n
            f.append((k,l,l+n,k+n))
    f.extend([tuple(reversed(range(n))),tuple((len(rings)-1)*n+j for j in range(n))])
    return mesh(name,v,f,m)
# Dimensions are artistic estimates from reference frames, in metres.
# Broad upper cheeks, small pointed but soft chin, short midface.
rings=[
(1.425,.005,.006,-.014,.8),(1.431,.024,.025,-.012,.8),(1.443,.046,.044,-.006,.72),
(1.460,.066,.059,.002,.65),(1.483,.081,.069,.006,.60),(1.507,.093,.074,.009,.58),
(1.531,.100,.078,.012,.55),(1.555,.105,.080,.015,.55),(1.581,.106,.081,.017,.62),
(1.605,.102,.079,.019,.72),(1.628,.092,.073,.020,.85),(1.651,.072,.061,.021,.95),
(1.667,.045,.040,.021,1),(1.675,.002,.003,.021,1)]
# Sample a shape-preserving cubic interpolation of the section profile: smoother
# jaw and temple silhouettes without changing the face topology or eye surface fit.
from bisect import bisect_right
rings=[
(1.440,.005,.006,-.014,.8),(1.445,.024,.024,-.012,.8),(1.456,.042,.041,-.006,.72),
(1.470,.064,.056,.002,.65),(1.486,.082,.069,.006,.60),(1.507,.094,.074,.009,.58),
(1.531,.102,.078,.012,.55),(1.555,.105,.080,.015,.55),(1.581,.106,.081,.017,.62),
(1.605,.102,.079,.019,.72),(1.628,.092,.073,.020,.85),(1.651,.072,.061,.021,.95),
(1.667,.045,.040,.021,1),(1.675,.002,.003,.021,1)]
def densify(rows,steps=5):
    out=[]
    for i,(a,b) in enumerate(zip(rows,rows[1:])):
        prev=rows[max(0,i-1)];nxt=rows[min(len(rows)-1,i+2)]
        for j in range(steps):
            t=j/steps;z=a[0]+(b[0]-a[0])*t
            vals=[]
            for k in range(1,len(a)):
                delta=b[k]-a[k]; span=b[0]-a[0]
                m0=(b[k]-prev[k])*span/(b[0]-prev[0]);m1=(nxt[k]-a[k])*span/(nxt[0]-a[0])
                if abs(delta)<1e-10:m0=m1=0
                else:
                    m0=math.copysign(min(abs(m0),3*abs(delta)),delta) if m0*delta>0 else 0
                    m1=math.copysign(min(abs(m1),3*abs(delta)),delta) if m1*delta>0 else 0
                v=(2*t**3-3*t*t+1)*a[k]+(t**3-2*t*t+t)*m0+(-2*t**3+3*t*t)*b[k]+(t**3-t*t)*m1
                vals.append(v)
            out.append((z,*vals))
    return out+[rows[-1]]
rings=densify(rings,4)
head=ringmesh("A7 anime face mesh",rings,skin)
def profile(z):
    for a,b in zip(rings,rings[1:]):
        if a[0]<=z<=b[0]:
            t=(z-a[0])/(b[0]-a[0])
            return [a[i]*(1-t)+b[i]*t for i in range(1,5)]
    return list((rings[0] if z<rings[0][0] else rings[-1])[1:])
def face_y(x,z):
    rx,ry,cy,p=profile(z)
    return cy-ry*max(.001,1-(x/max(rx,.001))**2)**(p/2)
def P(x,z,depth=.002):
    return (x,face_y(x,z)-depth,z)
def stroke(name,points,r,m):
    cu=bpy.data.curves.new(name,"CURVE");cu.dimensions="3D";cu.resolution_u=12
    cu.bevel_depth=r;cu.bevel_resolution=3
    sp=cu.splines.new("POLY");sp.points.add(len(points)-1)
    for q,p in zip(sp.points,points):q.co=(*p,1)
    o=bpy.data.objects.new(name,cu);bpy.context.collection.objects.link(o);o.data.materials.append(m)
    bpy.ops.object.select_all(action="DESELECT");o.select_set(True);bpy.context.view_layer.objects.active=o
    bpy.ops.object.convert(target="MESH")
    return bpy.context.object
# Original hand-authored procedural iris atlas, no source game textures.
# UVs map the entire almond surface. All color/glints are on one mesh, not
# stacked transparent disks, eliminating layer gaps and duplicate geometry.
def make_eye_atlas():
    import zlib
    N=384
    def mix(a,b,t):return tuple(x+(y-x)*t for x,y in zip(a,b))
    def smooth(a,b,x):
        t=max(0,min(1,(x-a)/(b-a)));return t*t*(3-2*t)
    rows=[]
    for iy in range(N):
        z=1-2*(iy+.5)/N
        row=bytearray([0])
        for ix in range(N):
            x=2*(ix+.5)/N-1
            # UV x extent +/-34mm, z extent +/-22mm.
            u=x/.61;v=(z-.13)/.90
            rr=sqrt(u*u+v*v);a=math.atan2(v,u)
            sclera=mix((245,235,229),(209,188,190),smooth(.24,.95,z)*.68)
            c=sclera
            if rr<1.04:
                # Dark blue limbal ring, sky blue lower band, dark upper lid shadow.
                low=smooth(.10,.92,-v)
                ci=mix((43,80,122),(101,187,214),low)
                rays=(.5+.5*sin(a*37+rr*10+sin(a*11)*1.8))*(.5+.5*sin(a*19-rr*18))
                ci=mix(ci,(172,211,229),rays*.13*smooth(.35,.85,rr))
                ci=mix(ci,(27,36,65),smooth(-.15,.85,v)*.80)
                ci=mix(ci,(29,43,70),smooth(.85,1.01,rr))
                pr=sqrt((u/.48)**2+((v-.10)/.73)**2)
                ci=mix(ci,(21,28,48),1-smooth(.88,1.03,pr))
                c=mix(sclera,ci,1-smooth(.99,1.04,rr))
            for gx,gz,rx,rz,brightness in [(-.20,.34,.100,.145,1),(.22,-.25,.055,.078,.91),(.31,-.09,.024,.035,.65)]:
                d=sqrt(((x-gx)/rx)**2+((z-gz)/rz)**2)
                c=mix(c,(255,251,247),(1-smooth(.82,1.08,d))*brightness)
            row.extend(int(max(0,min(255,k))+.5) for k in c)
        rows.append(bytes(row))
    def chunk(k,b):return struct.pack(">I",len(b))+k+b+struct.pack(">I",zlib.crc32(k+b)&0xffffffff)
    p=OUT/"original-blue-eye-atlas.png"
    p.write_bytes(b"\x89PNG\r\n\x1a\n"+chunk(b"IHDR",struct.pack(">IIBBBBB",N,N,8,2,0,0,0))+chunk(b"IDAT",zlib.compress(b"".join(rows),9))+chunk(b"IEND",b""))
    im=bpy.data.images.load(str(p),check_existing=False);im.name="A8 original blue eye atlas";im.pack()
    m=mat("A8 illustrated blue eye atlas",(.4,.5,.7),.92,.60)
    m.node_tree.nodes.get("Principled BSDF").inputs["Specular IOR Level"].default_value=.12
    tex=m.node_tree.nodes.new("ShaderNodeTexImage");tex.image=im;tex.extension="EXTEND"
    shader=m.node_tree.nodes.get("Principled BSDF")
    m.node_tree.links.new(tex.outputs["Color"],shader.inputs["Base Color"])
    m.node_tree.links.new(tex.outputs["Color"],shader.inputs["Emission Color"])
    return m
eye_atlas=make_eye_atlas()
for s in (-1,1):
    cx=s*.046;cz=1.540;w=.034;h=.0162
    def bound(x,z):
        u=max(-1,min(1,(x-cx)/w))
        mid=cz+s*.14*(x-cx)
        base=(max(0,1-u*u)**.70)*h
        upper=max(0,base*(1-.13*s*u)-.0005)
        lower=max(0,base*.66-.0005)
        return min(mid+upper,max(mid-lower,z))
    n=72;v=[];f=[]
    outline=[]
    for k in range(n):
        a=2*pi*k/n;u=cos(a);x=cx+w*u
        z=cz+s*.14*(x-cx)+h*math.copysign(abs(sin(a))**1.40,sin(a))*((1-.13*s*u) if sin(a)>=0 else .66)
        outline.append((x,z))
    v=[P(cx,cz,.0014)]
    for i in range(1,9):
        q=i/8
        for k,(x,z) in enumerate(outline):
            v.append(P(cx+(x-cx)*q,cz+(z-cz)*q,.0014))
            if i==1:f.append((0,1+k,1+(k+1)%n))
            else:
                a0=1+(i-2)*n+k;b0=1+(i-2)*n+(k+1)%n
                f.append((a0,a0+n,b0+n,b0))
    eye=mesh("A8 single illustrated eye "+str(s),v,f,eye_atlas)
    uv=eye.data.uv_layers.new(name="EyeAtlasUV")
    for loop in eye.data.loops:
        p=eye.data.vertices[loop.vertex_index].co
        uv.data[loop.index].uv=(.5+(p.x-cx)/(.068),.5+(p.z-cz)/(.044))
    # A flat tapered eyeliner ribbon rather than a cylindrical brown eyebrow-like lid.
    upper=outline[:n//2+1];vv=[];ff=[]
    for j,(x,z) in enumerate(upper):
        q=j/(len(upper)-1)
        thick=.0008+.0032*sin(pi*q)**.85+.0028*(q if s<0 else 1-q)
        vv.extend([P(x,z-.0005,.0036),P(x,z+thick,.0036)])
        if j:ff.append((2*j-2,2*j-1,2*j+1,2*j))
    mesh("tapered black upper eyeliner "+str(s),vv,ff,ink)
    stroke("thin lower lid "+str(s),[P(x,z,.0028) for x,z in outline[n//2:]+outline[:1]],.00065,ink)
    for j in range(3):
        x=cx+s*(.025+j*.0028);z=cz+.0065-j*.0025
        mesh("flat pointed outer lash "+str(s)+" "+str(j),[P(x,z,.005),P(x-s*.003,z+.002,.005),P(x+s*.006,z+.006-.001*j,.005)],[(0,1,2)],ink)
    stroke("soft brow "+str(s),[P(cx+s*u,1.574+.005*sin(pi*(u+.026)/.052),.002) for u in [-.026,-.02,-.012,0,.012,.020,.026]],.0019,hair[4])
    # Cheek warmth is a subtle conformal overlay, below the eyes.
# Blend cheek color directly into the existing face surface; remove floating patches.
bm=skin.copy();bm.name="A6 face with integrated blush";head.data.materials[0]=bm
col=head.data.color_attributes.new(name="FaceTone",type="FLOAT_COLOR",domain="POINT")
for vert,c in zip(head.data.vertices,col.data):
    x,y,z=vert.co
    g=math.exp(-((abs(x)-.065)/.018)**2-((z-1.508)/.009)**2)*max(0,min(1,(-y-.015)/.035))
    c.color=(.94+.015*g,.70-.095*g,.63-.09*g,1)
nodes=bm.node_tree.nodes;attr=nodes.new("ShaderNodeVertexColor");attr.layer_name=col.name
bm.node_tree.links.new(attr.outputs["Color"],nodes.get("Principled BSDF").inputs["Base Color"])
bm.node_tree.links.new(attr.outputs["Color"],nodes.get("Principled BSDF").inputs["Emission Color"])
# A minimal anime nose and small smile, not a realistic protruding bridge.
stroke("tiny nose accent",[P(.001,1.503,.0009),P(.000,1.499,.0012)],.00048,mouth)
# Subtle flat smiling lip shape with pointed corners.
xs=[-.017,-.013,-.009,-.004,0,.004,.009,.013,.017]
vv=[];ff=[]
for j,x in enumerate(xs):
    z=1.485+.0032*(x/.017)**2
    w=.00025+.00085*max(0,1-(x/.017)**2)
    vv.extend([P(x,z-w,.0014),P(x,z+w,.0014)])
    if j:ff.append((2*j-2,2*j-1,2*j+1,2*j))
mesh("flat delicate smile",vv,ff,mouth)
ringmesh("neck cropped for future body",[(1.404,.032,.029,.018,1),(1.424,.029,.027,.017,1),(1.449,.029,.026,.016,1),(1.469,.033,.029,.015,1)],neckmat,64)
for s in (-1,1):
    uvball("ear "+str(s),(s*.092,.009,1.515),(.008,.010,.015),skin)
# Thick sculpted tapered locks, with explicit elliptical section and tonal panels.
def lock(name,controls,width,depth,m,flat=False):
    pts=interpolate_bezier(*[Vector(p) for p in controls],18 if flat else 22)
    v=[];f=[];n=8 if flat else 12
    for j,p in enumerate(pts):
        t=j/(len(pts)-1)
        tang=(pts[min(j+1,len(pts)-1)]-pts[max(j-1,0)]).normalized()
        front=Vector((0,-1,0));side=tang.cross(front)
        if side.length<.01:side=tang.cross(Vector((1,0,0)))
        side.normalize();normal=side.cross(tang).normalized()
        k=max(.025,(.70+.43*sin(pi*t))*(1-t)**.55)
        if flat:k*=.89+.11*sin(pi*t)
        for i in range(n):
            a=2*pi*i/n;v.append(tuple(p+side*(width*k*cos(a))+normal*(depth*k*sin(a))))
    for j in range(len(pts)-1):
        for i in range(n):
            a=j*n+i;b=j*n+(i+1)%n;f.append((a,b,b+n,a+n))
    f.extend([tuple(reversed(range(n))),tuple((len(pts)-1)*n+i for i in range(n))])
    obj=mesh(name,v,f,m)
    # Closed tapered locks need outward-facing normals on every cross-section.
    import bmesh
    bm=bmesh.new();bm.from_mesh(obj.data);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(obj.data);bm.free()
    obj.data.update()
    # Subtle baked directional bands on sculpted locks, valid in exported GLB.
    # A copy per base tone is shared by all matching locks.
    if m in hair:
        col=obj.data.color_attributes.new(name="HairFlow",type="FLOAT_COLOR",domain="POINT")
        base=tuple(m.diffuse_color[:3])
        for idx,c in enumerate(col.data):
            t=(idx//n)/max(1,len(pts)-1)
            a=2*pi*(idx%n)/n
            # Narrow dark edges and broad pale central highlight; avoid alternating stripes.
            f=.79+.12*sin(pi*t)+.18*abs(sin(a))**.55
            c.color=(*(min(1,k*f) for k in base),1)
        key=m.name+" flow"
        hm=bpy.data.materials.get(key)
        if hm is None:
            hm=m.copy();hm.name=key
            nodes=hm.node_tree.nodes;attr=nodes.new("ShaderNodeVertexColor");attr.layer_name="HairFlow"
            shader=nodes.get("Principled BSDF")
            hm.node_tree.links.new(attr.outputs["Color"],shader.inputs["Base Color"])
            hm.node_tree.links.new(attr.outputs["Color"],shader.inputs["Emission Color"])
        obj.data.materials[0]=hm
    return obj
# Rounded underlying bob only, visible at back/edges; the front is sculpted locks.
back=uvball("rounded peach bob back",(0,.047,1.562),(.107,.068,.100),hair[1])
# A fitted continuous temple mantle bridges the cap and bob, covering bare
# side scalp without placing geometry across the central eye area.
for sign in (-1,1):
    vv=[];ff=[];nu=24;nv=22
    for i in range(nv+1):
        q=i/nv
        for j in range(nu+1):
            u=j/nu
            a=.86+1.76*u
            z=1.618*(1-q)+(1.455+.013*sin(pi*u)+.005*sin(u*13*pi))*q
            rx,ry,cy,p=profile(z)
            off=.007+.005*sin(pi*q)+.0025*sin(2*pi*(u*5.5+.16*q))**2
            x=sign*(rx+off)*sin(a)
            y=cy-(ry+off)*math.copysign(abs(cos(a))**p,cos(a))
            vv.append((x,y,z))
            if i and j:
                k=i*(nu+1)+j
                face=(k-nu-2,k-nu-1,k,k-1)
                ff.append(face if sign<0 else tuple(reversed(face)))
    o=mesh("fitted continuous temple mantle "+str(sign),vv,ff,hair[1])
    mod=o.modifiers.new("thin hair shell","SOLIDIFY");mod.thickness=.0025
    bpy.ops.object.select_all(action="DESELECT");o.select_set(True);bpy.context.view_layer.objects.active=o
    bpy.ops.object.modifier_apply(modifier=mod.name)
    import bmesh
    bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(o.data);bm.free()

for s in (-1,1):
    for j in range(7):
        q=j/6
        lock("layered cheek frame "+str(s)+" "+str(j),[(s*(.063+.029*q),.002,1.597),(s*(.101+.010*q),-.052+.035*q,1.567),(s*(.106+.009*q),-.055+.040*q,1.475),(s*(.034+.068*q),-.048+.056*q,1.438+.018*q+.009*sin(j*2.3))],.014+.004*sin(q*pi),.007,hair[[1,2,1,3,2,1,0][j]],flat=True)
    for j in range(5):
        q=j/4
        lock("back bob sculpt "+str(s)+" "+str(j),[(s*.016+.078*s*q,.045,1.657),(s*(.045+.073*q),.096,1.603),(s*(.060+.052*q),.105,1.486),(s*(.021+.075*q),.062,1.428+.025*q)],.020,.014,hair[(j+2)%4])
# Sculpt rear surface in broad overlapping tapered panels, hiding the plain bob core.
for j in range(19):
    a=-1.43+2.86*j/18
    x=sin(a);y=cos(a)
    lock("rear crown flowing panel "+str(j),[(.080*x,.026+.070*y,1.625),(.111*x,.035+.093*y,1.594),(.112*x,.030+.098*y,1.508),(.073*x+.005*sin(j*2.4),.024+.073*y,1.445+.009*abs(x)+.012*sin(j*1.8)**2)],.017,.007,hair[[1,2,1,3,2][j%5]],flat=True)
# Distinct sweeping fringe, broad clumps narrow to clear tips above the eyes.
# Longer continuous diagonal fringe, with distinct root, midshaft and tip.
# Roots sit beneath cap, avoiding the exposed curled sausage-like ends in A5.
fringe=[(-.098,-.066,1.523,-.075,.017),(-.078,-.080,1.551,-.085,.013),
(-.056,-.087,1.563,-.072,.017),(-.035,-.092,1.553,-.064,.019),
(-.010,-.094,1.544,-.044,.020),(.018,-.095,1.540,-.023,.023),
(.043,-.090,1.552,.004,.016),(.071,-.078,1.551,.031,.018),(.096,-.063,1.530,.068,.017)]
for j,(x,y,z,rootx,w) in enumerate(fringe):
    root=(rootx,-.067+abs(rootx)*.10,1.620)
    b=(rootx-.009,-.090+abs(rootx)*.10,1.602)
    c=(x-.026,-.094+abs(x)*.08,z+.022)
    # Slightly varying strand direction and a thin sculpted shadow seam.
    o=lock("A8 swept sculpted fringe "+str(j),[root,b,c,(x,y,z)],w,.0043,hair[[1,2,1,2,3,1,2,1,2][j]],flat=True)
    if j in (1,3,5,7):
        pts=list(interpolate_bezier(*[Vector(p) for p in [root,b,c,(x,y,z)]],18))
        detail=[(p.x+.004*sin(pi*i/17),p.y-.0044*sin(pi*i/17),p.z) for i,p in enumerate(pts) if 4<=i<=15]
        stroke("subtle fringe flow seam "+str(j),detail,.00040,hair[0])
# Offset side ponytail from reference summer outfit.
uvball("side pony tie",(.097,.046,1.565),(.008,.009,.011),hair[0])
for j in range(8):
    q=j/7
    lock("side pony lock "+str(j),[(.097,.046,1.565),(.125+.020*q,.063,1.574-.008*q),(.141+.019*q,.054,1.517),(.096+.025*q,.019+.014*q,1.444+.021*q)],.014,.007,hair[[1,2,1,3,2,1,2,0][j]],flat=True)
# Cap dome made of rings and a shallow projecting curved visor.
caprings=[(1.612,.124,.110,.015,1),(1.638,.130,.115,.017,1),(1.660,.123,.110,.020,1),
(1.680,.108,.095,.023,1),(1.695,.086,.075,.025,1),(1.705,.059,.051,.025,1),(1.711,.026,.023,.025,1),(1.712,.002,.002,.025,1)]
ringmesh("charcoal bunny cap crown",densify(caprings,5),hat)
ringmesh("cap stitched band",[(1.612,.123,.109,.015,1),(1.620,.126,.110,.015,1)],hatband)
v=[];f=[]
for j in range(5):
    t=j/4
    for i in range(41):
        a=-1.21+2.42*i/40
        x=(.115+.018*t)*sin(a);y=.012-(.105+.044*t)*cos(a)
        z=1.618-.010*t+.003*abs(sin(a))+.008*cos(a)*(1-t)
        v.append((x,y,z))
        if j and i:
            k=j*41+i;f.append((k-42,k-41,k,k-1))
visor=mesh("curved cap visor",v,f,hat)
mod=visor.modifiers.new("visor thickness","SOLIDIFY");mod.thickness=.0035
bpy.context.view_layer.objects.active=visor;visor.select_set(True);bpy.ops.object.modifier_apply(modifier=mod.name)
stroke("curved cap front seam",[(.119*sin(a),.014-.114*cos(a),1.627+.018*cos(a)) for a in [-1.35,-1.15,-.95,-.75,-.55,-.35,-.15,0,.15,.35,.55,.75,.95,1.15,1.35]],.0015,hatband)
lock("left slanted rabbit ear",[(-.068,.026,1.690),(-.106,.027,1.737),(-.159,.030,1.754),(-.196,.029,1.774)],.033,.013,hat)
lock("right upright rabbit ear",[(.060,.034,1.690),(.092,.032,1.755),(.070,.035,1.806),(.034,.035,1.847)],.035,.014,hat)
# Small stylized golden bear charm, separate from head and hat.
uvball("bear head",(.096,-.082,1.630),(.018,.009,.017),gold)
for s in (-1,1):
    uvball("bear ear "+str(s),(.096+s*.013,-.083,1.644),(.007,.006,.008),goldlight)
    uvball("bear eye "+str(s),(.096+s*.006,-.091,1.632),(.002,.002,.003),ink)
uvball("bear muzzle",(.096,-.091,1.624),(.007,.003,.005),goldlight)
uvball("bear body",(.096,-.081,1.608),(.012,.007,.013),gold)
for s in (-1,1):
    uvball("bear foot "+str(s),(.096+s*.008,-.085,1.598),(.006,.005,.006),goldlight)
# Save all candidate geometry. No character body, rig or garments yet.
scene=bpy.context.scene
scene.render.engine="BLENDER_EEVEE_NEXT" if bpy.app.version>=(4,2,0) else "BLENDER_EEVEE"
scene.render.resolution_x=768;scene.render.resolution_y=768;scene.render.resolution_percentage=100
scene.world.color=(.15,.15,.15)
scene.view_settings.view_transform="Standard"
scene.view_settings.exposure=-.9
def aim(o,p):o.rotation_euler=(Vector(p)-o.location).to_track_quat("-Z","Y").to_euler()
for name,pos,power,size in [("key",(.5,-.7,2.1),14,.8),("fill",(-.6,-.6,1.52),12,.9),("rim",(.2,.5,2),10,.6)]:
    bpy.ops.object.light_add(type="AREA",location=pos);o=bpy.context.object;o.name=name;o.data.energy=power;o.data.size=size;aim(o,(0,0,1.6))
bpy.ops.object.camera_add();cam=bpy.context.object;scene.camera=cam;cam.data.type="ORTHO";cam.data.ortho_scale=.55
views={"front":(0,-1,1.63),"three-quarter":(.65,-.8,1.66),"side":(1,0,1.63),"back":(0,1,1.63),"top":(0,-.1,2.5)}
for name,pos in views.items():
    cam.location=pos;aim(cam,(0,0,1.62));scene.render.filepath=str(OUT/("face-"+name+".png"));bpy.ops.render.render(write_still=True)
cam.location=views["front"];aim(cam,(0,0,1.62))
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/"with-stylized-a-source.blend"))
bpy.ops.object.select_all(action="DESELECT")
meshes=[o for o in scene.objects if o.type=="MESH"]
for o in meshes:o.select_set(True)
bpy.context.view_layer.objects.active=head
bpy.ops.export_scene.gltf(filepath=str(OUT/"with-stylized-a-head.glb"),export_format="GLB",use_selection=True,export_apply=True)
raw=(OUT/"with-stylized-a-head.glb").read_bytes()
assert raw[:4]==b"glTF" and len(raw)>10000
gltf=json.loads(raw[20:20+struct.unpack_from("<I",raw,12)[0]])
assert len(gltf["meshes"])>=35
proof={"profile":"WITH-ANIME-A","stage":"WITH-ANIME-A-8","visualApproval":False,"originalProceduralGeometry":True,"previousHeadReused":False,"referenceMediaIncluded":False,"eyeStyle":"one conformal UV-textured surface per eye; original procedural blue atlas","hairStyle":"sculpted diagonal fringe and baked directional hair tones","renderExposure":-.9,"referenceFitChanges":["single UV eye surface with procedural radial iris gradient and glints","reduced eye geometry layers","soft warm skin","stronger subtle hair directional color","fine selected fringe seams","lower pony roots","rounder cap crown and arched front seam"],"accessory":"charcoal rabbit-ear cap and bear charm","meshObjects":len(meshes),"triangles":sum(sum(len(p.vertices)-2 for p in o.data.polygons) for o in meshes),"rigged":False,"body":False,"limitations":["static head only; illustrative eyes not yet blink-ready; hair/cap intersections and reference resemblance require actual image review; no game deployment"]}
proof["previousHeadTriangles"]=64154
proof["triangleReductionPct"]=round(100*(1-proof["triangles"]/64154),2)
proof["originalEyeAtlas"]=True
proof["singleEyeSurfaceCount"]=sum(o.name.startswith("A8 single illustrated eye") for o in meshes)
assert proof["singleEyeSurfaceCount"]==2
assert len(gltf.get("images",[]))>=1 and len(gltf.get("textures",[]))>=1
proof["exportedImages"]=len(gltf["images"])
assert proof["triangles"]<64154,proof["triangles"]
assert proof["triangles"]<85000, proof["triangles"]
(OUT/"style-proof.json").write_text(json.dumps(proof,indent=2))
(OUT/"manifest.json").write_text(json.dumps(proof,indent=2))
print(json.dumps(proof))
