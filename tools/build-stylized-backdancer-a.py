"""WITH-ANIME-A-13: close-reference eye proportions, layered lash silhouette and blue-gray iris, designed from private reference observations.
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
skin=mat("A13 warm peach cel skin",(.94,.66,.57),.96,.50)
skinlight=mat("soft cheek",(.85,.43,.38),.9,.32)
hair=[mat("peach blonde tone "+str(i),c,.98,.48) for i,c in enumerate([(.44,.20,.17),(.88,.53,.43),(.73,.36,.29),(.98,.69,.56),(.40,.16,.14)])]
ink=mat("espresso anime contour",(.085,.027,.030),.98,.24)
mouth=mat("warm rose mouth",(.38,.12,.13),.95,.55)
teeth=mat("smile ivory",(.92,.81,.76),.95,.65)
white=mat("warm ivory sclera",(.94,.90,.87),.9,.25)
iris=[mat("blue iris "+str(i),c,.75,.25) for i,c in enumerate([(.018,.030,.063),(.035,.070,.135),(.060,.16,.26),(.16,.39,.48)])]
pupil=mat("deep navy pupil",(.016,.031,.069))
shine=mat("eye sparkle",(1,1,1),.3)
hat=mat("midnight charcoal cap",(.026,.019,.034),.96,.22)
hatband=mat("cap seam",(.012,.008,.018),.98,.23)
gold=mat("gold bear ornament",(.98,.57,.10),.45)
goldlight=mat("gold trim",(1,.80,.28),.45)
neckmat=skin
def mesh(name,vs,fs,m):
    d=bpy.data.meshes.new(name);d.from_pydata(vs,[],fs);d.update()
    o=bpy.data.objects.new(name,d);bpy.context.collection.objects.link(o);o.data.materials.append(m)
    for f in d.polygons:f.use_smooth=True
    return o
def uvball(name,loc,scale,m):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=16,location=loc)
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
(1.438,.007,.009,-.024,.8),(1.445,.026,.027,-.019,.8),(1.458,.047,.045,-.013,.72),
(1.472,.066,.057,-.004,.65),(1.488,.085,.069,.003,.60),(1.507,.095,.075,.008,.58),
(1.531,.101,.078,.012,.55),(1.555,.105,.080,.015,.55),(1.581,.106,.081,.017,.62),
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
head=ringmesh("A10 tapered anime face mesh",rings,skin)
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
    cu.bevel_depth=r;cu.bevel_resolution=2
    sp=cu.splines.new("POLY");sp.points.add(len(points)-1)
    for q,p in zip(sp.points,points):q.co=(*p,1)
    o=bpy.data.objects.new(name,cu);bpy.context.collection.objects.link(o);o.data.materials.append(m)
    bpy.ops.object.select_all(action="DESELECT");o.select_set(True);bpy.context.view_layer.objects.active=o
    bpy.ops.object.convert(target="MESH")
    return bpy.context.object
# Original hand-authored procedural iris atlas, no source game textures.
# UVs map the entire almond surface. All color/glints are on one mesh, not
# stacked transparent disks, eliminating layer gaps and duplicate geometry.
# A14: discard previous eye geometry AND atlas. Build a new concept-style
# eye with a rounded lower lid, asymmetric sweeping brown upper lash,
# blue-gray illustrated iris with faceted radial reflections, and independent blink.
def make_eye_atlas():
    import zlib
    N=512
    def mix(a,b,t):return tuple(x+(y-x)*t for x,y in zip(a,b))
    def smooth(a,b,x):
        t=max(0,min(1,(x-a)/(b-a)));return t*t*(3-2*t)
    rows=[]
    for iy in range(N):
        z=1-2*(iy+.5)/N
        row=bytearray([0])
        for ix in range(N):
            x=2*(ix+.5)/N-1
            # Centered slightly high, broader iris and restrained ivory sclera.
            u=(x+.025)/.60;v=(z-.065)/.83
            rr=sqrt(u*u+v*v);ang=math.atan2(v,u)
            sclera=mix((250,240,235),(193,150,156),smooth(.16,.96,z)*.43)
            c=sclera
            if rr<1.025:
                lo=smooth(-.08,.85,-v)
                ci=mix((58,71,108),(151,179,211),lo)
                ci=mix(ci,(101,133,179),.35*math.exp(-((rr-.72)/.16)**2))
                # Iris radial texture, dark outer edge, bright lower arc.
                spokes=(.5+.5*sin(ang*31+rr*10+sin(ang*9)))*(.5+.5*sin(ang*17-rr*14))
                ci=mix(ci,(201,224,241),.30*spokes*smooth(.43,.77,rr)*(1-smooth(.88,.97,rr)))
                ci=mix(ci,(29,29,46),.82*smooth(-.12,.62,v))
                ci=mix(ci,(43,48,72),.88*smooth(.86,.99,rr))
                pupil_r=sqrt((u/.35)**2+((v-.12)/.51)**2)
                ci=mix(ci,(24,26,45),1-smooth(.83,1.04,pupil_r))
                ci=mix(ci,(211,225,241),.44*math.exp(-((rr-.73)/.065)**2)*smooth(.22,.87,-v))
                c=mix(sclera,ci,1-smooth(.985,1.025,rr))
            # Artwork-style reflection hierarchy: main oval, secondary glint,
            # small lower reflections. No flat white triangular eye corners.
            for gx,gz,rx,rz,k in [(-.20,.39,.100,.155,.98),(.22,.14,.044,.075,.87),(.13,-.44,.062,.070,.86),(-.23,-.43,.024,.041,.73)]:
                d=sqrt(((x-gx)/rx)**2+((z-gz)/rz)**2)
                c=mix(c,(255,252,247),(1-smooth(.77,1.02,d))*k)
            row.extend(int(max(0,min(255,k))+.5) for k in c)
        rows.append(bytes(row))
    def chunk(k,b):return struct.pack(">I",len(b))+k+b+struct.pack(">I",zlib.crc32(k+b)&0xffffffff)
    p=OUT/"original-blue-eye-atlas.png"
    p.write_bytes(b"\x89PNG\r\n\x1a\n"+chunk(b"IHDR",struct.pack(">IIBBBBB",N,N,8,2,0,0,0))+chunk(b"IDAT",zlib.compress(b"".join(rows),9))+chunk(b"IEND",b""))
    im=bpy.data.images.load(str(p),check_existing=False);im.name="A14 concept iris artwork";im.pack()
    m=mat("A14 concept blue-gray illustrated iris",(.4,.5,.7),.98,.70)
    shader=m.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Specular IOR Level"].default_value=.08
    tex=m.node_tree.nodes.new("ShaderNodeTexImage");tex.image=im;tex.extension="EXTEND"
    m.node_tree.links.new(tex.outputs["Color"],shader.inputs["Base Color"])
    m.node_tree.links.new(tex.outputs["Color"],shader.inputs["Emission Color"])
    return m
eye_atlas=make_eye_atlas()
lash_dark=mat("A14 espresso upper eyelash",(.052,.018,.020),.98,.35)
lash_soft=mat("A14 reddish lower lash",(.26,.092,.080),.98,.34)
# q=-1 inner corner, q=+1 outer. Softer rounded almond, upper crest
# biased outward and pronounced upper lashes; no long angular white wedges.
eye_parts=[];blink_audit=[]
upper_knots=[(-1,-.0020),(-.94,.0020),(-.82,.0067),(-.62,.0099),(-.35,.0131),(-.05,.0150),(.22,.0155),(.48,.0143),(.70,.0114),(.89,.0066),(1,.0010)]
lower_knots=[(-1,-.0020),(-.94,-.0050),(-.82,-.0090),(-.62,-.0103),(-.35,-.0120),(-.05,-.0128),(.22,-.0123),(.48,-.0104),(.70,-.0074),(.89,-.0035),(1,.0010)]
def lid_curve(rows,q):
    q=max(-1,min(1,q))
    for i in range(len(rows)-1):
        x0,y0=rows[i];x1,y1=rows[i+1]
        if x0<=q<=x1:
            p=rows[max(0,i-1)];n=rows[min(len(rows)-1,i+2)]
            t=(q-x0)/(x1-x0);d=x1-x0
            m0=(y1-p[1])/(x1-p[0])*d
            m1=(n[1]-y0)/(n[0]-x0)*d
            return (2*t**3-3*t*t+1)*y0+(t**3-2*t*t+t)*m0+(-2*t**3+3*t*t)*y1+(t**3-t*t)*m1
    return rows[-1][1]
for sign in (-1,1):
    cx=sign*.0455;cz=1.541;w=.0310
    def point(q,z,depth):
        return P(cx+sign*w*q,cz+z,depth)
    def upper(q):return lid_curve(upper_knots,q)
    def lower(q):return lid_curve(lower_knots,q)
    def closed(q):
        q=max(-1,min(1,q))
        return -.002+.003*(q+1)/2-.0068*(1-q*q)
    def blink(obj,kind,depth):
        obj.shape_key_add(name="Basis")
        k=obj.shape_key_add(name="Blink_L" if sign<0 else "Blink_R")
        k.slider_min=0;k.slider_max=1
        for v,d in zip(obj.data.vertices,k.data):
            x,y,z=v.co;q=(x-cx)/(sign*w);qc=max(-1,min(1,q))
            c=cz+closed(qc)
            if kind=="surface":nz=c+(z-cz-(upper(qc)+lower(qc))*.5)*.012
            elif kind=="upper":nz=c+(z-cz-upper(qc))*.75
            elif kind=="lower":nz=c+(z-cz-lower(qc))*.25
            else:nz=z+closed(qc)-upper(qc)
            d.co=P(x,nz,depth)
        eye_parts.append(k)
        blink_audit.append({"mesh":obj.name,"target":k.name,"vertices":len(k.data)})
    n=96;outline=[]
    for i in range(n):
        angle=2*pi*i/n;q=sign*cos(angle)
        z=upper(q) if sin(angle)>=0 else lower(q)
        outline.append((cx+sign*w*q,cz+z))
    vv=[P(cx,cz,.0019)];ff=[]
    for i in range(1,13):
        t=i/12
        for j,(x,z) in enumerate(outline):
            vv.append(P(cx+(x-cx)*t,cz+(z-cz)*t,.0019))
            if i==1:ff.append((0,1+j,1+(j+1)%n))
            else:
                a=1+(i-2)*n+j;b=1+(i-2)*n+(j+1)%n
                ff.append((a,b,b+n,a+n))
    eye=mesh("A14 concept rounded eye surface "+str(sign),vv,ff,eye_atlas)
    uv=eye.data.uv_layers.new(name="EyeAtlasUV")
    for loop in eye.data.loops:
        p=eye.data.vertices[loop.vertex_index].co
        uv.data[loop.index].uv=(.5+(p.x-cx)/(2*w),.5+(p.z-cz)/.040)
    blink(eye,"surface",.0019)
    # Upper line thickens toward the outer third and tapers at both corners.
    vv=[];ff=[]
    for i in range(73):
        q=-1+2*i/72;z=upper(q)
        thick=.00032+.0033*sin(pi*i/72)**.68+.0032*math.exp(-((q-.60)/.44)**2)
        vv.extend([point(q,z-.0011,.0032),point(q,z+thick,.0032)])
        if i:
            face=(2*i-2,2*i-1,2*i+1,2*i)
            ff.append(face if sign<0 else tuple(reversed(face)))
    lash=mesh("A14 sculpted sweeping upper lash "+str(sign),vv,ff,lash_dark)
    blink(lash,"upper",.0032)
    # Thin warm rose lower eyelid framing, tapered inner corner.
    vv=[];ff=[]
    for i in range(57):
        q=-.83+1.78*i/56;z=lower(q);t=i/56
        thick=.00015+.00065*sin(pi*t)**.70
        vv.extend([point(q,z-thick,.0026),point(q,z+thick*.40,.0026)])
        if i:
            face=(2*i-2,2*i-1,2*i+1,2*i)
            ff.append(face if sign<0 else tuple(reversed(face)))
    lower_obj=mesh("A14 rose curved lower lash "+str(sign),vv,ff,lash_soft)
    blink(lower_obj,"lower",.0026)
    # Five separate tapered curved lash silhouettes integrated into the lid.
    # Each has a widened root, then a swept sharp tip.
    vv=[];ff=[]
    for q,length,lean in [(.18,.0046,.07),(.40,.0068,.10),(.60,.0085,.14),(.78,.0074,.20),(.91,.0058,.26)]:
        start=q-.11;end=q+.065
        j=len(vv);z=upper(q)
        pts=[(start,upper(start)+.0012),(end,upper(end)+.0018),(q+lean*.70,z+length*.63),(q+lean,z+length),(q+.015,z+length*.48)]
        vv.extend(point(x,h,.0035) for x,h in pts)
        face=tuple(range(j,len(vv)));ff.append(face if sign<0 else tuple(reversed(face)))
    wing=mesh("A14 five fine tapered lashes "+str(sign),vv,ff,lash_dark)
    blink(wing,"wing",.0035)
    # Soft, curved eyebrows subtly lifted above the outer lid.
    stroke("A14 soft lifted brow "+str(sign),[point(q,.030+.004*sin(pi*(q+1)/2)+.002*q,.0020) for q in [-.78,-.6,-.35,0,.35,.62,.82]],.0011,hair[4])
# Blend cheek color directly into the existing face surface; remove floating patches.
bm=skin.copy();bm.name="A6 face with integrated blush";head.data.materials[0]=bm
col=head.data.color_attributes.new(name="FaceTone",type="FLOAT_COLOR",domain="POINT")
for vert,c in zip(head.data.vertices,col.data):
    x,y,z=vert.co
    g=math.exp(-((abs(x)-.065)/.026)**2-((z-1.506)/.016)**2)*max(0,min(1,(-y-.015)/.035))
    # Baked two-tone shadow zones keep the stylized shading in GLB as well.
    def ss(a,b,t):
        q=max(0,min(1,(t-a)/(b-a)));return q*q*(3-2*q)
    side=ss(.073,.083,abs(x))*ss(-.064,-.023,y)
    under=ss(1.469,1.452,z)*.34
    fringe_shadow=ss(1.554+.018*abs(x)/.10,1.563+.018*abs(x)/.10,z)*ss(-.020,-.048,y)*.30
    shadow=min(.75,.52*side+under+fringe_shadow)
    base=(.94+.019*g,.66-.085*g,.57-.058*g)
    sh=(.66,.35,.30)
    c.color=(*(k+(b-k)*shadow for k,b in zip(base,sh)),1)
nodes=bm.node_tree.nodes;attr=nodes.new("ShaderNodeVertexColor");attr.layer_name=col.name
bm.node_tree.links.new(attr.outputs["Color"],nodes.get("Principled BSDF").inputs["Base Color"])
bm.node_tree.links.new(attr.outputs["Color"],nodes.get("Principled BSDF").inputs["Emission Color"])
# A minimal anime nose and small smile, not a realistic protruding bridge.
stroke("tiny nose accent",[P(.001,1.510,.0011),P(.000,1.506,.0014)],.00048,skinlight)
# A small asymmetric smiling mouth, with a thin visible ivory interior.
xs=[-.020,-.016,-.012,-.008,-.004,0,.004,.008,.012,.016,.020]
vv=[];ff=[];tv=[];tf=[]
for j,x in enumerate(xs):
    q=x/.020
    z=1.486+.0064*q*q+.0011*q
    upper=.0023*max(0,1-q*q);lower=.0036*max(0,1-q*q)
    vv.extend([P(x,z-lower,.0015),P(x,z+upper,.0015)])
    tv.extend([P(x,z-.0007*max(0,1-q*q),.0019),P(x,z+upper*.57,.0019)])
    if j:
        ff.append((2*j-2,2*j-1,2*j+1,2*j))
        tf.append((2*j-2,2*j-1,2*j+1,2*j))
mesh("A9 smiling mouth silhouette",vv,ff,mouth)
mesh("A9 thin ivory smile",tv,tf,teeth)
ringmesh("A13 neck jaw transition",[(1.389,.031,.029,.018,1),(1.421,.028,.027,.017,1),(1.449,.030,.028,.016,1),(1.469,.039,.031,.015,1)],neckmat,64)
for s in (-1,1):
    uvball("ear "+str(s),(s*.092,.009,1.515),(.008,.010,.015),skin)
# Thick sculpted tapered locks, with explicit elliptical section and tonal panels.
def lock(name,controls,width,depth,m,flat=False):
    pts=interpolate_bezier(*[Vector(p) for p in controls],26 if flat else 28)
    v=[];f=[];n=12 if flat else 16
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
            angle=abs(sin(a))
            band=max(0,min(1,(angle-.24)/.20))
            longitudinal=max(0,min(1,(sin(pi*t)-.46)/.26))
            f=.68+.27*band+.17*longitudinal
            if angle<.18:f*=.87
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
# A17 concept-driven wavy hair rebuild. Continuous scalp, sculpted roots,
# layered ribbon-like locks with multiple bends and independently curled tips.
# No A16 parallel straight tail or rear curtain meshes reused.
def crown_point(a,t,extra=0):
    front=max(0,cos(a));rear=max(0,-cos(a))
    bottom=1.586+.023*front-.068*rear-.029*abs(sin(a))**2
    z=1.680+(bottom-1.680)*t
    rx,ry,cy,p=profile(min(z,1.6745))
    groove=.00032*sin(26*a+1.5*t+1.8*sin(pi*t))**2
    off=.007+.004*sin(pi*t)+groove+extra
    rx=(max(.002,rx)+off*(.35+.65*t))*min(1,.10+18*t)
    ry=(max(.002,ry)+off*(.35+.65*t))*min(1,.10+18*t)
    return Vector((rx*sin(a),cy-ry*math.copysign(abs(cos(a))**p,cos(a)),z))
nu=160;nv=56;vv=[];ff=[]
for i in range(nv+1):
    t=i/nv
    for j in range(nu):
        a=2*pi*j/nu
        vv.append(tuple(crown_point(a,t)))
        if i:
            k=i*nu+j;l=i*nu+(j+1)%nu
            ff.append((k-nu,l-nu,l,k))
ff.append(tuple(reversed(range(nu))))
# A24 continuous crown-to-nape curtain. The first row shares existing
# crown vertices, not overlapping strips with exposed rectangular roots.
rear_j0=51;rear_j1=109;rear_steps=48
rear_prev=[nv*nu+j for j in range(rear_j0,rear_j1+1)]
rear_base_colors=[]
for k in range(1,rear_steps+1):
    t=k/rear_steps;ids=[]
    for j in range(rear_j0,rear_j1+1):
        a=2*pi*j/nu
        root=crown_point(a,1.0)
        q=(j-rear_j0)/(rear_j1-rear_j0)
        # Side edges progressively become shorter, while the center
        # extends as a soft scalloped curtain behind the neck.
        edge=abs(2*q-1)
        end_z=1.329+.037*edge**2+.008*sin(5*pi*q)
        end_x=.107*sin(a)+.006*sin(4*pi*q)
        end_y=.075+.026*max(0,-cos(a))
        # Ease from the existing crown rather than inserting a hard seam.
        # Cubic Hermite transition shares the crown tangent. The previous
        # linear drop plus outward bulge created a visible helmet rim.
        before=crown_point(a,1.0-1/nv)
        end=Vector((end_x,end_y,end_z))
        dz=end.z-root.z
        slope=(root-before)
        start_tangent=slope*(dz/min(-.0001,slope.z))
        # Keep the transition inside the reduced A25 silhouette.
        start_tangent.x=max(-.12,min(.12,start_tangent.x))
        start_tangent.y=max(-.14,min(.06,start_tangent.y))
        end_tangent=Vector((.022*sin(a),-.016,dz*.8))
        pos=(2*t**3-3*t*t+1)*root+(t**3-2*t*t+t)*start_tangent+(-2*t**3+3*t*t)*end+(t**3-t*t)*end_tangent
        x,y,z=pos
        ids.append(len(vv));vv.append((x,y,z))
        phase0=26*a+1.5
        start_flow=.79+.105*sin(phase0)**2+.035*sin(phase0*2+.8)**2+.075*math.exp(-((1-.48-.055*cos(a*3))/.10)**2)
        flow=start_flow*(1-t)+(.86+.065*sin(26*a+1.5+1.7*t)**2)*t
        rear_base_colors.append((.91*flow,.53*flow,.43*flow))
    for j in range(len(ids)-1):
        ff.append((rear_prev[j],rear_prev[j+1],ids[j+1],ids[j]))
    rear_prev=ids
scalp_hair=mesh("A17 fitted grooved scalp hair shell",vv,ff,hair[1])
# Consistent normals on the continuous open curtain and crown.
import bmesh
bm=bmesh.new();bm.from_mesh(scalp_hair.data)
bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(scalp_hair.data);bm.free()
for f in scalp_hair.data.polygons:f.use_smooth=True
# Material colors are baked, so hair flow survives GLB export.
def hair_flow(obj,name,colors):
    attr=obj.data.color_attributes.new(name=name,type="FLOAT_COLOR",domain="POINT")
    for k,c in enumerate(attr.data):c.color=(*colors[k],1)
    m=hair[1].copy();m.name=name+" material "+obj.name
    vc=m.node_tree.nodes.new("ShaderNodeVertexColor");vc.layer_name=name
    shader=m.node_tree.nodes.get("Principled BSDF")
    m.node_tree.links.new(vc.outputs["Color"],shader.inputs["Base Color"])
    m.node_tree.links.new(vc.outputs["Color"],shader.inputs["Emission Color"])
    # Less flat emission and gentle satin response let the modeled
    # fringe volume read under the actual review lights.
    shader.inputs["Emission Strength"].default_value=.26
    shader.inputs["Roughness"].default_value=.67
    shader.inputs["Specular IOR Level"].default_value=.27
    obj.data.materials[0]=m
colors=[]
for i in range(nv+1):
    t=i/nv
    for j in range(nu):
        a=2*pi*j/nu
        flow_phase=26*a+1.5*t+1.8*sin(pi*t)
        f=.79+.105*sin(flow_phase)**2+.035*sin(flow_phase*2.0+.8*t)**2+.05*sin(pi*t)
        f+=.075*math.exp(-((t-.48-.055*cos(a*3))/.10)**2)
        colors.append((min(1,.91*f),.53*f,.43*f))
colors.extend(rear_base_colors)
assert len(colors)==len(scalp_hair.data.vertices)
hair_flow(scalp_hair,"A17CrownFlow",colors)
# Multi-segment smooth spline instead of a single four-point Bezier arc.
# Every strand receives its own trajectory, taper, twist and tonal direction.
def spline_points(controls,steps=12):
    ps=[Vector(p) for p in controls];out=[]
    for i in range(len(ps)-1):
        p0=ps[max(0,i-1)];p1=ps[i];p2=ps[i+1];p3=ps[min(len(ps)-1,i+2)]
        for j in range(steps):
            t=j/steps
            out.append(.5*((2*p1)+(-p0+p2)*t+(2*p0-5*p1+4*p2-p3)*t*t+(-p0+3*p1-3*p2+p3)*t*t*t))
    return out+[ps[-1]]
hair_curve_audit=[]
def wave_lock(name,controls,width,depth,tone=0,twist=.4,root=.70):
    pts=spline_points(controls);n=16;v=[];f=[];colors=[]
    long_lock=("S-wave pony hair" in name or "layered wavy back hair" in name)
    if long_lock:
        # Record lateral turning points on the authored control path; not a similarity score.
        xs=[float(p[0]) for p in controls]
        dx=[b-a for a,b in zip(xs,xs[1:]) if abs(b-a)>.004]
        turns=sum(a*b<0 for a,b in zip(dx,dx[1:]))
        hair_curve_audit.append({"name":name,"rootZ":float(controls[0][2]),"tipZ":float(controls[-1][2]),"lateralTurns":turns,"halfWidthM":width})
    base=[(.89,.53,.44),(.94,.59,.49),(.84,.47,.39),(.97,.64,.54)][tone%4]
    prev_side=None
    for j,p in enumerate(pts):
        t=j/(len(pts)-1)
        tang=(pts[min(j+1,len(pts)-1)]-pts[max(j-1,0)]).normalized()
        # Transport the lateral direction to avoid sudden twists in a curl.
        side=tang.cross(Vector((0,-1,0)))
        if side.length<.025:side=tang.cross(Vector((1,0,0)))
        side.normalize()
        if prev_side is not None and side.dot(prev_side)<0:side=-side
        prev_side=side.copy()
        norm=side.cross(tang).normalized()
        theta=twist*sin(pi*t)*sin(2*pi*t+.55*tone)
        a0=side*cos(theta)+norm*sin(theta);b0=norm*cos(theta)-side*sin(theta)
        if long_lock:
            # Retain a coherent fuller middle and taper mostly near the end.
            taper=max(.012,(root+.48*sin(pi*t))*(1-t**2.0)**.58)
        else:
            taper=max(.012,(root+.46*sin(pi*t))*(1-t)**.55)
        for i in range(n):
            a=2*pi*i/n
            v.append(tuple(p+a0*(width*taper*cos(a))+b0*(depth*taper*sin(a))))
            highlight=max(0,1-abs(cos(a)-.18)/.62)*max(0,sin(a))
            fine=.023*sin(t*19+a*3+tone)
            val=.79+.19*highlight+.09*sin(pi*t)+fine
            band=math.exp(-((t-.38-.035*sin(a))/.070)**2)
            val+=.09*band*max(0,sin(a))
            colors.append(tuple(min(1,k*val) for k in base))
    for j in range(len(pts)-1):
        for i in range(n):
            a=j*n+i;b=j*n+(i+1)%n;f.append((a,b,b+n,a+n))
    f.extend([tuple(reversed(range(n))),tuple((len(pts)-1)*n+i for i in range(n))])
    obj=mesh(name,v,f,hair[1])
    import bmesh
    bm=bmesh.new();bm.from_mesh(obj.data);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(obj.data);bm.free()
    hair_flow(obj,"A17StrandFlow",colors)
    return obj
# A23 crown: retain the full-resolution continuous scalp surface. Root
# detail is integrated in its directional color field rather than extra
# overlapping raised ribbons, which caused the visible cap-off ripples.
# A19: coherent diagonal fringe groups, modeled from a single off-center
# sweep rather than equally spaced little teeth. The approved illustration
# is the artistic target; exact 3D depths are authored, not measured.
# tip x,y,z; root angle; half width; sweep direction.
fringe=[
    (-.104,-.069,1.509,-1.10,.014,-.014),
    (-.087,-.080,1.531,-.89,.017,-.010),
    (-.065,-.092,1.553,-.73,.017,.008),
    (-.038,-.100,1.560,-.57,.019,.026),
    (-.006,-.104,1.531,-.39,.019,.051),
    (.023,-.104,1.547,-.23,.017,.050),
    (.050,-.098,1.557,-.08,.017,.039),
    (.074,-.086,1.547,.14,.016,.025),
    (.094,-.072,1.525,.50,.016,.011)]
fringe_objects=[]
from mathutils.bvhtree import BVHTree
bpy.context.view_layer.update()
scalp_tree=BVHTree.FromPolygons(
    [scalp_hair.matrix_world@v.co for v in scalp_hair.data.vertices],
    [list(f.vertices) for f in scalp_hair.data.polygons])
def frontal_surface(x,z,fallback):
    # Both surfaces use the same head coordinates. Choose the visible
    # scalp or forehead, never a guessed flat face plane.
    hit,normal,index,dist=scalp_tree.ray_cast(Vector((x,-.5,z)),Vector((0,1,0)),.7)
    rx,ry,cy,power=profile(z)
    candidates=[]
    if hit is not None and hit.y<.03:candidates.append(hit.y)
    if abs(x)<rx*.997:candidates.append(face_y(x,z))
    return min(candidates) if candidates else fallback
def conformal_fringe(name,controls,width,tone=0,fine=False):
    points=spline_points(controls,steps=16)
    n=20;vv=[];ff=[];colors=[]
    base=[(.89,.53,.44),(.94,.59,.49),(.84,.47,.39),(.97,.64,.54)][tone%4]
    for j,p in enumerate(points):
        t=j/(len(points)-1)
        tangent=points[min(j+1,len(points)-1)]-points[max(0,j-1)]
        side=Vector((-tangent.z,0,tangent.x))
        if side.length<1e-6:side=Vector((1,0,0))
        side.normalize()
        # Zero-width root and tip avoid rectangular seams. Width reaches
        # a maximum after the strand has emerged from the scalp.
        envelope=max(.008,sin(pi*t)**.70*(1-.52*max(0,(t-.57)/.43)))
        emerge=min(1,t/.28);emerge=emerge*emerge*(3-2*emerge)
        # The lower fringe is a shaped lock, not painted on the forehead.
        # Broad relief grows smoothly below the crown and tapers at the tip.
        lift=sin(pi*t)**1.2*(.45+.55*emerge)
        tip_fade=min(1,(1-t)/.14)
        for i in range(n):
            a=2*pi*i/n
            x=p.x+side.x*width*envelope*cos(a)
            z=p.z+side.z*width*envelope*cos(a)
            surface=frontal_surface(x,z,p.y)
            # Follow the actual scalp continuously; raised relief only
            # on the visible side, softly emerging at the root.
            offset=(-.0007+.0020*emerge+.0038*lift) if not fine else (-.0005+.0028*emerge+.0044*lift)
            depth=(.0025 if not fine else .00065)*envelope
            y=surface-offset-depth*sin(a)
            vv.append((x,y,z))
            # Sculpted central satin highlight and warm shaded strand edges.
            # Baked vertex colors remain visible in the exported GLB.
            cross=cos(a)
            highlight=math.exp(-((cross-.17)/.39)**2)*max(0,sin(a))
            sweep=math.exp(-((t-.45-.055*cross)/.13)**2)
            shine=.82+.12*highlight+.10*sweep*max(0,sin(a))+.035*sin(pi*t)
            shine+=.016*sin(12*t+3*a)
            colors.append(tuple(min(1,c*shine) for c in base))
        if j:
            for i in range(n):
                k=j*n+i;l=j*n+(i+1)%n
                ff.append((k-n,l-n,l,k))
    ff.extend([tuple(reversed(range(n))),tuple((len(points)-1)*n+i for i in range(n))])
    obj=mesh(name,vv,ff,hair[1])
    bm=bmesh.new();bm.from_mesh(obj.data);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(obj.data);bm.free()
    for f in obj.data.polygons:f.use_smooth=True
    hair_flow(obj,"A24FringeFlow",colors)
    fringe_objects.append(obj)
    return obj
for j,(x,y,z,a,w,bend) in enumerate(fringe):
    start=crown_point(a-.10,.29+.018*(j%3),0)
    mid=crown_point(a-.04,.66,0)
    conformal_fringe("A17 layered swept fringe hair "+str(j),[
        tuple(start),tuple(mid),(x-bend,y+.010,z+.060),
        (x-bend*.60,y-.002,z+.032),(x-bend*.15,y-.003,z+.012),(x,y,z)],
        w*1.02,[0,1,0,1,0,0,1,0,0][j])
for j in range(15):
    idx=j*(len(fringe)-1)//14;x,y,z,a,w,bend=fringe[idx]
    lateral=((j%3)-1)*.005
    start=crown_point(a-.065,.40+.015*(j%4),0)
    conformal_fringe("A17 layered swept fringe hair fine "+str(j),[
        tuple(start),tuple(crown_point(a-.02,.76,0)),
        (x-bend*.66+lateral,y-.004,z+.045),
        (x-bend*.23+lateral,y-.0045,z+.022),
        (x+lateral+.003,y-.001,z+.006+.004*(j%2))],
        .0028+.0010*sin(pi*j/14),j%2,True)
# All new fringe vertices are constructed from the scalp/face surface.
# Retain the legacy audit key for compatibility; no hard clamp was used.
fringe_clearance_adjustments=0
# Soft asymmetry: high fuller right ponytail, smaller lower left fall,
# matching the long peach-blond, flowing silhouette of the concept.
for side in (-1,1):
    for j in range(9):
        q=j/8
        wave_lock("A17 curved face framing hair "+str(side)+" "+str(j),[
            tuple(crown_point(side*(.93+.24*q),.80,-.002)),
            (side*(.108+.013*q),-.054+.020*q,1.552),
            (side*(.119+.015*q),-.050+.024*q,1.472),
            (side*(.106+.019*q),-.048+.030*q,1.403),
            (side*(.139+.025*q),-.024+.024*q,1.345+.047*q)],
            .0105-.002*q,.0045,j%4,.30)
    rootx=side*(.092 if side>0 else .082);rooty=.043 if side>0 else .104
    rootz=1.617 if side>0 else 1.530
    # Only the high ponytail has a visible tie; the opposite side is a
    # loose nape fall, not a matching tied pigtail.
    if side>0:
        tie=uvball("A17 separate pony hair tie "+str(side),(rootx,rooty,rootz),(.011,.010,.011),hair[0])
    count=24 if side>0 else 18
    for j in range(count):
        q=j/(count-1);layer=(j%3-1);phase=2*pi*q
        tip_group=j//4;within_group=(j%4)/3
        endz=(1.133 if side>0 else 1.190)+.032*abs(2*q-1)+.020*sin(tip_group*1.4)+.004*sin(pi*within_group)
        # Broad S curves: flare outward, curve in toward the shoulder,
        # then swing out again and curl at the tips. Adjacent locks share
        # coherent volume but do not follow identical parallel trajectories.
        if side>0:
            controls=[
                (rootx+.006*(q-.5),rooty+.007*layer,rootz-.008*q),
                (.126+.025*q,.055+.012*layer,rootz+.010-.012*q),
                (.155+.050*q,.070+.025*q+.009*layer,1.517+.018*layer),
                (.161+.051*q+.006*sin(phase),.084+.021*q+.010*layer,1.381+.015*cos(phase)),
                (.198+.060*q,.077+.026*q+.010*layer,1.280+.018*sin(phase)),
                (.208+.057*q+.012*sin(phase),.045+.040*q,min(1.245,endz+.056)),
                (.183+.062*q+.010*sin(tip_group*1.4),.038+.056*q,endz)]
        else:
            # Lower loose hair hugs the head/nape, then emerges behind
            # the shoulder and curls outward near the upper arm.
            angle=-(1.25+1.15*q)
            left_root=crown_point(angle,.66+.10*q,-.004)
            left_mid=crown_point(angle,.94,-.001)
            controls=[
                tuple(left_root),tuple(left_mid),
                (-(.102+.025*q),.095+.016*q,1.461-.012*q),
                (-(.128+.038*q),.119+.018*q,1.397+.018*layer),
                (-(.146+.033*q+.008*sin(phase)),.118+.014*q,1.323+.018*cos(phase)),
                (-(.207+.038*q),.092+.024*q,1.257+.020*sin(phase)),
                (-(.199+.044*q+.016*cos(phase)),.055+.033*q,endz)]
        major=(j%4==0 or j%4==1)
        width=(.0155 if major else .0085)+.0035*sin(pi*q)
        depth=(.0055 if major else .0036)+.0010*sin(pi*q)
        wave_lock("A17 S-wave pony hair "+str(side)+" "+str(j),controls,
            width,depth,[0,1,0,2,0,1][j%6],.34+.09*(j%3),.68)
    # Close-hugging wisps: no giant detached loops.
    for j in range(3 if side>0 else 2):
        q=j/2
        if side>0:
            path=[(rootx,rooty,rootz),(.184+.010*q,.093,1.534),
                (.233+.012*q,.096,1.466),(.211+.016*q,.095,1.374),
                (.267+.013*q,.072,1.282),(.273+.009*q,.044,1.215-.018*q)]
        else:
            path=[(rootx,rooty,rootz),(-.120-.008*q,.132,1.465),
                (-.164-.009*q,.145,1.381),(-.180-.012*q,.121,1.310),
                (-.226-.011*q,.090,1.246),(-.250-.009*q,.060,1.208-.012*q)]
        wave_lock("A17 curled flyaway hair "+str(side)+" "+str(j),path,
            .0016+.0004*q,.0010,j%2,.18,.5)
# A25: a small set of short nape layers supports the high ponytail.
# The longer side fall and primary right ponytail carry the silhouette.
# Keep the retained strands fully tessellated, not decimated.
for j in range(9):
    q=j/8;phase=2*pi*q
    angle=pi+(q-.5)*1.78
    root=crown_point(angle,.80,-.006)
    mid=crown_point(angle,.93,-.004)
    lower=crown_point(angle,1.0,-.002)
    x=lower.x
    group=j//3;local=(j%3)/2
    end=1.302+.025*abs(2*q-1)+.012*sin(group*1.65)+.006*sin(pi*local)
    wave_lock("A17 layered wavy back hair "+str(j),[
        tuple(root),tuple(mid),tuple(lower),
        (x*1.08,.119+.006*cos(phase),1.432),
        (x*1.15+.008*sin(phase),.128+.007*cos(phase),1.387),
        (x*1.04+.010*sin(phase+.8),.114,1.346),
        (x*.99+.013*sin(group*1.25+.8),.094,end)],
        .0115+.003*sin(pi*q),.0036,[0,1,0][j%3],.16,.43)
# Cap dome made of rings and a shallow projecting curved visor.
caprings=[(1.612,.124,.110,.015,1),(1.638,.130,.115,.017,1),(1.660,.125,.110,.020,1),
(1.680,.108,.095,.023,1),(1.695,.086,.075,.025,1),(1.705,.059,.051,.025,1),(1.711,.026,.023,.025,1),(1.712,.002,.002,.025,1)]
crown=ringmesh("charcoal bunny cap crown",densify(caprings,4),hat)
for vtx in crown.data.vertices:
    x,y,z=vtx.co
    q=max(0,min(1,(z-1.612)/.10))
    vtx.co.y-=.009*sin(pi*q)*max(0,min(1,(-y+.015)/.10))
    vtx.co.z+=.004*sin(pi*q)*sin(23*x+11*y)
crown.data.update()
ringmesh("cap stitched band",[(1.612,.123,.109,.015,1),(1.620,.126,.110,.015,1)],hatband)
v=[];f=[]
for j in range(5):
    t=j/4
    for i in range(41):
        a=-1.21+2.42*i/40
        x=(.115+.018*t)*sin(a);y=.012-(.105+.063*t)*cos(a)
        z=1.637-.030*t-.011*abs(sin(a))+.004*cos(a)*(1-t)+.004*sin(a)
        v.append((x,y,z))
        if j and i:
            k=j*41+i;f.append((k-42,k-41,k,k-1))
visor=mesh("curved cap visor",v,f,hat)
mod=visor.modifiers.new("visor thickness","SOLIDIFY");mod.thickness=.0035
bpy.context.view_layer.objects.active=visor;visor.select_set(True);bpy.ops.object.modifier_apply(modifier=mod.name)
# A front fabric fold following the curved crown, not a floating straight line.
fold_rings=densify(caprings,4)
def cap_section(z):
    for a,b in zip(fold_rings,fold_rings[1:]):
        if a[0]<=z<=b[0]:
            q=(z-a[0])/(b[0]-a[0]);return tuple(a[k]*(1-q)+b[k]*q for k in (1,2,3))
    return tuple(fold_rings[0][k] for k in (1,2,3))
fv=[];ff=[]
for i in range(49):
    a=-1.32+2.64*i/48;fade=sin(pi*i/48)**.6
    for j in range(3):
        z=1.641+.012*cos(a)+.005*sin(a)+.004*(j-1)*fade
        rx,ry,cy=cap_section(z);q=(z-1.612)/.10
        y=cy-ry*cos(a)-.009*sin(pi*q)*max(0,min(1,(-cy+ry*cos(a)+.015)/.10))
        fv.append((rx*sin(a),y-.0015-.0015*fade,z))
    if i:
        for j in range(2):
            k=i*3+j;ff.append((k-3,k,k+1,k-2))
mesh("A10 fitted fabric fold",fv,ff,hatband)
# Fit roots and cap-overlap zones in world coordinates before creating outlines.
# This checks the upper hair envelope; it is not a full triangle collision test.
fit_count=0;max_radius=0
hair_targets=("A17 fitted grooved scalp hair shell","A17 integrated crown hair sweep","A17 layered swept fringe hair","A17 curved face framing hair","A17 layered wavy back hair")
for o in list(bpy.context.scene.objects):
    if o.type!="MESH" or not o.name.startswith(hair_targets):continue
    inv=o.matrix_world.inverted()
    for vert in o.data.vertices:
        p=o.matrix_world@vert.co
        if p.z<1.608:continue
        rx,ry,cy=cap_section(max(1.612,min(1.675,p.z)))
        rx=max(.020,rx-.010);ry=max(.020,ry-.011)
        radius=sqrt((p.x/rx)**2+((p.y-cy)/ry)**2)
        blend=max(0,min(1,(p.z-1.608)/.009))
        if radius>1:
            q=1-blend*(1-1/radius)
            p.x*=q;p.y=cy+(p.y-cy)*q;vert.co=inv@p;fit_count+=1
        if p.z>=1.617:
            max_radius=max(max_radius,sqrt((p.x/rx)**2+((p.y-cy)/ry)**2))
    o.data.update()
assert max_radius<1.001,(max_radius,fit_count)
lock("left slanted rabbit ear",[(-.070,.026,1.689),(-.119,.026,1.735),(-.177,.030,1.737),(-.228,.030,1.754)],.032,.009,hat)
lock("right upright rabbit ear",[(.060,.034,1.690),(.086,.032,1.753),(.044,.035,1.815),(.009,.035,1.857)],.034,.010,hat)
# Small stylized golden bear charm, separate from head and hat.
uvball("bear head",(.096,-.082,1.630),(.018,.009,.017),gold)
for s in (-1,1):
    uvball("bear ear "+str(s),(.096+s*.013,-.083,1.644),(.007,.006,.008),goldlight)
    uvball("bear eye "+str(s),(.096+s*.006,-.091,1.632),(.002,.002,.003),ink)
uvball("bear muzzle",(.096,-.091,1.624),(.007,.003,.005),goldlight)
uvball("bear body",(.096,-.081,1.608),(.012,.007,.013),gold)
for s in (-1,1):
    uvball("bear foot "+str(s),(.096+s*.008,-.085,1.598),(.006,.005,.006),goldlight)
# Selective inverted-hull outlines around head and long locks. Material is
# single-sided so the GLB does not cover front surfaces.
outline_mat=mat("A10 warm anime silhouette ink",(.19,.055,.045),.98,.55)
outline_mat.use_backface_culling=True
def outline_hull(obj,thickness):
    d=obj.data.copy()
    d.materials.clear();d.materials.append(outline_mat)
    hull=bpy.data.objects.new("A9 outline "+obj.name,d)
    bpy.context.collection.objects.link(hull);hull.matrix_world=obj.matrix_world.copy()
    for v in d.vertices:v.co+=v.normal*thickness
    import bmesh
    bm=bmesh.new();bm.from_mesh(d);bmesh.ops.reverse_faces(bm,faces=list(bm.faces));bm.to_mesh(d);bm.free();d.update()
    return hull
outline_hull(head,.0010)
for o in list(bpy.context.scene.objects):
    name=o.name
    if not name.startswith(("A17 curved face framing hair","A17 S-wave pony hair","A17 layered swept fringe hair","A17 layered wavy back hair")):continue
    j=int(name.rsplit(" ",1)[-1])
    if " fine " in name:continue
    if "S-wave pony hair" in name and j%4 not in (0,1):continue
    if "layered wavy back hair" in name and j%5!=0:continue
    if "curved face framing hair" in name and j%2:continue
    outline_hull(o,.00025 if "fringe" in name else .00032)
# Save all candidate geometry. No character body, rig or garments yet.
scene=bpy.context.scene
scene.render.engine="BLENDER_EEVEE_NEXT" if bpy.app.version>=(4,2,0) else "BLENDER_EEVEE"
scene.render.resolution_x=768;scene.render.resolution_y=768;scene.render.resolution_percentage=100
scene.world.color=(.15,.15,.15)
scene.view_settings.view_transform="Standard"
scene.view_settings.exposure=-.85
def aim(o,p):o.rotation_euler=(Vector(p)-o.location).to_track_quat("-Z","Y").to_euler()
for name,pos,power,size in [("key",(.5,-.7,2.1),14,.8),("fill",(-.6,-.6,1.52),12,.9),("rim",(.2,.5,2),10,.6)]:
    bpy.ops.object.light_add(type="AREA",location=pos);o=bpy.context.object;o.name=name;o.data.energy=power;o.data.size=size;aim(o,(0,0,1.6))
bpy.ops.object.camera_add();cam=bpy.context.object;scene.camera=cam;cam.data.type="ORTHO";cam.data.ortho_scale=.65
views={"front":(0,-1,1.63),"three-quarter":(.65,-.8,1.66),"side":(1,0,1.63),"back":(0,1,1.63),"top":(0,-.1,2.5)}
for name,pos in views.items():
    cam.location=pos;aim(cam,(0,0,1.59));scene.render.filepath=str(OUT/("face-"+name+".png"));bpy.ops.render.render(write_still=True)
# Dedicated real eye close-up in open and blink poses; reset to open for export.
cam.location=(0,-1,1.541);aim(cam,(0,0,1.541));cam.data.ortho_scale=.245
scene.render.filepath=str(OUT/"eyes-open.png");bpy.ops.render.render(write_still=True)
for key in eye_parts:key.value=1
bpy.context.view_layer.update()
scene.render.filepath=str(OUT/"eyes-closed.png");bpy.ops.render.render(write_still=True)
for key in eye_parts:key.value=0
bpy.context.view_layer.update()
cam.data.ortho_scale=.65
cam.location=views["front"];aim(cam,(0,0,1.59))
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
proof={"profile":"WITH-ANIME-A","stage":"WITH-ANIME-A-27","visualApproval":False,"originalProceduralGeometry":True,"previousHeadReused":False,"referenceMediaIncluded":False,"eyeStyle":"new rounded concept eyelids, larger illustrated blue-gray iris, sweeping warm lashes, five tapered lashes and independent blink morphs","hairStyle":"A27 tangent-continuous reduced rear hair, longer pointed diagonal fringe, distributed loose left roots and grouped ponytail ends","renderExposure":-.85,"referenceFitChanges":["reference-fit smaller angular eye openings and fuller irises","warm peach skin with baked face shadows and restrained highlights","stronger hair cel bands","fitted upper hair envelope and lower pony root","crown-following fabric fold","curved extended pony silhouette"],"accessory":"charcoal rabbit-ear cap and bear charm","meshObjects":len(meshes),"triangles":sum(sum(len(p.vertices)-2 for p in o.data.polygons) for o in meshes),"rigged":False,"body":False,"limitations":["static head only; blink shape keys are not yet connected to an in-game expression controller; hair/cap intersections and reference resemblance require actual image review; no game deployment"]}
proof["previousHeadTriangles"]=65024
proof["triangleReductionPct"]=round(100*(1-proof["triangles"]/65024),2)
proof["capFitAdjustedVertices"]=fit_count
proof["upperHairEnvelopeMaxRadius"]=max_radius
proof["fullCollisionTest"]=False
proof["originalEyeAtlas"]=True
proof["singleEyeSurfaceCount"]=sum(o.name.startswith("A14 concept rounded eye surface") for o in meshes)
assert proof["singleEyeSurfaceCount"]==2
proof["blinkTargets"]=blink_audit
proof["blinkMeshCount"]=len(blink_audit)
assert len(blink_audit)==8
proof["exportedMorphMeshCount"]=sum(any(p.get("targets") for p in m.get("primitives",[])) for m in gltf["meshes"])
assert proof["exportedMorphMeshCount"]>=8
proof["eyeCloseups"]=["eyes-open.png","eyes-closed.png"]
proof["irisHorizontalAtlasRatio"]=.60
proof["previousIrisHorizontalAtlasRatio"]=.53
proof["irisRelativeWidthIncreasePct"]=round(100*(.60/.53-1),2)
proof["previousEyeGeometryReused"]=False
proof["outerLashPatchCountPerEye"]=5
proof["referenceCropUsedForDesignOnly"]=True
assert len(gltf.get("images",[]))>=1 and len(gltf.get("textures",[]))>=1
proof["exportedImages"]=len(gltf["images"])
proof["outlineMeshes"]=sum(o.name.startswith("A9 outline ") for o in meshes)
assert proof["outlineMeshes"]>=20
proof["targetTriangleBudget"]=None
proof["additionalMobileDecimation"]=False
assert proof["triangles"]>0
(OUT/"style-proof.json").write_text(json.dumps(proof,indent=2))
(OUT/"manifest.json").write_text(json.dumps(proof,indent=2))
print(json.dumps(proof))


# WITH-ANIME-A-BODY-5: base-character refinement.
# A13 head was rendered/exported above. The body has no costume
# details baked into its surface; modest default fitting garments are separate.
# This is a static A-pose construction, not yet a skinned game-ready rig.
import bmesh
head_meshes=list(meshes)
# A standalone neck was useful in head-only renders, but must not overlap
# the new anatomical neck in the full-body asset.
for o in list(head_meshes):
    if o.name.startswith("A13 neck jaw transition"):
        head_meshes.remove(o);bpy.data.objects.remove(o,do_unlink=True)
# Shorten visible neck by 20 mm, keep all facial features and hair aligned.
# This modifies the full body only; face-only inspection renders remain valid.
for o in head_meshes:o.location.z-=.020
bpy.context.view_layer.update()
body_meshes=[]
wearables={}
body_ink=mat("B1 warm contour",(.16,.055,.045),.95,.22)
base_top=mat("B1 default slate fitting tee",(.070,.078,.105),.96,.24)
base_bottom=mat("B1 default slate fitting shorts",(.044,.049,.068),.96,.24)
base_trim=mat("B1 default blue-gray seam",(.16,.21,.25),.95,.28)
shoe_mat=mat("B1 default graphite sneakers",(.040,.044,.061),.95,.25)
sole_mat=mat("B1 default ivory soles",(.61,.58,.55),.96,.23)
def normals_out(o):
    bm=bmesh.new();bm.from_mesh(o.data)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(o.data);bm.free();o.data.update()
    return o
def tube(name,rows,m,n=28):
    # rows: center xyz, transverse half-width, AP half-depth. Smooth rings.
    vs=[];fs=[]
    for i,(p,rx,ry) in enumerate(rows):
        p=Vector(p)
        tang=(Vector(rows[min(i+1,len(rows)-1)][0])-Vector(rows[max(i-1,0)][0])).normalized()
        ap=Vector((0,-1,0))
        transverse=ap.cross(tang)
        if transverse.length<1e-5:transverse=Vector((1,0,0))
        transverse.normalize()
        ap=tang.cross(transverse).normalized()
        for j in range(n):
            a=2*pi*j/n
            vs.append(tuple(p+transverse*(rx*cos(a))+ap*(ry*sin(a))))
    for i in range(len(rows)-1):
        for j in range(n):
            a=i*n+j;b=i*n+(j+1)%n;fs.append((a,b,b+n,a+n))
    fs.extend([tuple(reversed(range(n))),tuple((len(rows)-1)*n+j for j in range(n))])
    return normals_out(mesh(name,vs,fs,m))
def bpart(o):
    body_meshes.append(o);return o
def wear(slot,o):
    wearables.setdefault(slot,[]).append(o)
    o["with_avatar_slot"]=slot
    o["with_default_item"]=True
    return o
def select_only(objects):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objects:o.select_set(True)
    bpy.context.view_layer.objects.active=objects[0]
# Stylized proportions in metres. Approx. 6.5 heads including hair (without
# bunny ears); long legs, gentle shoulders and compact hands. The values
# are authored proportions, not an exact reconstruction of source anatomy.
# B13 new continuous upper-body surface from authored torso rings with
# two actual arm openings. The shoulder/arm junctions share boundary
# vertices before any remeshing; no overlapping shoulder cylinders.
# Raise the clavicle and trapezius, shorten exposed neck and preserve
# waist/hip and limb landmarks for existing clothing and animation.
body_rings=[
    (.793,.040,.035,.015,1),(.814,.083,.060,.015,1),(.855,.115,.076,.016,.9),
    (.902,.119,.080,.017,.9),(.949,.107,.074,.015,.9),(.995,.087,.063,.012,.9),
    (1.040,.078,.059,.010,.9),(1.085,.081,.062,.010,.9),(1.137,.095,.068,.011,.9),
    (1.192,.109,.071,.013,.9),(1.228,.119,.071,.015,.9),
    (1.260,.129,.066,.018,1),(1.293,.137,.058,.018,1),
    (1.323,.129,.049,.018,1),(1.347,.103,.043,.018,1),
    (1.367,.063,.034,.018,1),(1.384,.034,.029,.018,1),
    (1.410,.029,.027,.018,1),(1.438,.035,.029,.017,1)]
rings2=densify(body_rings,4);N=96
vv=[];ff=[]
def rv(p):vv.append(tuple(p));return len(vv)-1
def ring2(points):return [rv(p) for p in points]
torso=[]
for z,rx,ry,cy,p in rings2:
    torso.append(ring2([(rx*sin(2*pi*j/N),cy-ry*math.copysign(abs(cos(2*pi*j/N))**p,cos(2*pi*j/N)),z) for j in range(N)]))
# Rectangular parametric cuts become elliptical 3D armhole boundaries.
# Each hole uses a closed loop of existing torso vertices, then transitions
# into the arm rings through multiple graded cross sections.
lo=min(range(len(rings2)),key=lambda i:abs(rings2[i][0]-1.228))
hi=min(range(len(rings2)),key=lambda i:abs(rings2[i][0]-1.335))
j0=12;j1=36
holes=[(j0,j1),(j0+48,j1+48)]
for i in range(len(torso)-1):
    for j in range(N):
        if lo<=i<hi and any(l<=j<r for l,r in holes):continue
        k=(j+1)%N;ff.append((torso[i][j],torso[i][k],torso[i+1][k],torso[i+1][j]))
ff.append(tuple(reversed(torso[0])));ff.append(tuple(torso[-1]))
for side,(l,r) in zip((1,-1),holes):
    boundary=([torso[lo][j] for j in range(l,r+1)]
        +[torso[i][r] for i in range(lo+1,hi+1)]
        +[torso[hi][j] for j in range(r-1,l-1,-1)]
        +[torso[i][l] for i in range(hi-1,lo,-1)])
    count=len(boundary);start=[Vector(vv[i]) for i in boundary]
    # Distinct curved deltoid and upper-arm axes. Map the armhole perimeter
    # to an elliptical ring preserving vertex order and no winding twists.
    origin=Vector((side*.137,.018,1.278))
    axis=Vector((side*.55,-.03,-.835)).normalized()
    across=Vector((0,-1,0)).cross(axis).normalized()
    depth=axis.cross(across).normalized()
    angles=[math.atan2((v-origin).dot(depth),(v-origin).dot(across)) for v in start]
    # Use boundary ordering, resampled evenly on the arm section. Select
    # orientation from successive angular differences.
    dif=[math.atan2(sin(angles[(j+1)%count]-angles[j]),cos(angles[(j+1)%count]-angles[j])) for j in range(count)]
    direction=1 if sum(dif)>=0 else -1
    # Start angle derived from the first boundary point; maintain monotonic order.
    phi=angles[0]
    def arm_points(center,rx,ry):
        c=Vector(center)
        return [c+across*(rx*cos(phi+direction*2*pi*j/count))+depth*(ry*sin(phi+direction*2*pi*j/count)) for j in range(count)]
    target=arm_points((side*.166,.015,1.246),.038,.036)
    prev=boundary
    def stitch(a,b):
        for j in range(count):
            k=(j+1)%count;ff.append((a[j],a[k],b[k],b[j]))
    for k in range(1,13):
        t=k/12
        # Ease the outline from torso into deltoid, soften armpit concavity.
        u=t*t*(3-2*t)
        points=[]
        for p,q in zip(start,target):
            v=p.lerp(q,u)
            v+=axis*(.005*sin(pi*t))
            points.append(v)
        ids=ring2(points);stitch(prev,ids);prev=ids
    for center,rx,ry in [
        ((side*.178,.012,1.223),.034,.032),
        ((side*.199,.010,1.190),.032,.030),
        ((side*.220,.009,1.156),.031,.029),
        ((side*.256,.006,1.087),.026,.025),
        ((side*.271,.003,1.058),.025,.024),
        ((side*.301,-.001,1.012),.029,.024),
        ((side*.340,-.005,.958),.024,.020),
        ((side*.371,-.010,.909),.017,.015),
        ((side*.382,-.011,.893),.016,.014)]:
        ids=ring2(arm_points(center,rx,ry));stitch(prev,ids);prev=ids
    ff.append(tuple(prev))
upper_body=mesh("B13 continuous branching torso neck and arms",vv,ff,skin)
# Remove unused interior hole vertices. Validate connected, closed manifold.
bm=bmesh.new();bm.from_mesh(upper_body.data)
bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_edges],context="VERTS")
bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
assert all(e.is_manifold for e in bm.edges),"upper-body seam is not manifold"
todo=[next(iter(bm.verts))];seen=set(todo)
while todo:
    v=todo.pop()
    for e in v.link_edges:
        q=e.other_vert(v)
        if q not in seen:seen.add(q);todo.append(q)
assert len(seen)==len(bm.verts),"upper-body surface disconnected"
upper_body["with_connected_anatomy"]=True
upper_body["with_shared_armhole_vertices"]=True
upper_body["with_neck_shortened_m"]=.020
bm.to_mesh(upper_body.data);bm.free();upper_body.data.update()
bpart(upper_body)
for side in (-1,1):
    palm=[((side*.379,-.011,.898),.017,.014),
          ((side*.396,-.013,.874),.021,.0125),
          ((side*.412,-.015,.851),.023,.0105),
          ((side*.419,-.015,.840),.022,.010)]
    bpart(tube("B5 sculpted palm "+str(side),palm,skin,36))
    # Four individual simplified fingers and thumb; static reference only.
    for j,length in enumerate([.047,.053,.049,.038]):
        u=(j-1.5)*.0115
        start=Vector((side*(.415+u*.79),-.015,.844+u*.62))
        direction=Vector((side*(.51+(j-1.5)*.065),-.08,-.86)).normalized()
        end=start+direction*length+Vector((0,-.003,0))
        mid=start.lerp(end,.43)
        bpart(tube("B1 finger "+str(side)+" "+str(j),[(tuple(start),.0057,.0049),(tuple(mid),.0054,.0045),(tuple(start.lerp(end,.76)),.0047,.0041),(tuple(end),.0037,.0033),(tuple(end+direction*.003),.0017,.0017)],skin,24))
    bpart(tube("B1 thumb "+str(side),[((side*.392,-.017,.865),.008,.007),((side*.380,-.031,.845),.007,.006),((side*.383,-.035,.825),.004,.004)],skin,12))
    leg=[
        ((side*.061,.015,.865),.055,.064),((side*.066,.014,.820),.062,.066),
        ((side*.075,.008,.752),.061,.059),((side*.082,-.004,.656),.050,.046),
        ((side*.087,-.008,.555),.037,.038),((side*.088,-.010,.502),.034,.034),
        ((side*.089,-.004,.455),.035,.034),((side*.090,.008,.374),.039,.037),
        ((side*.091,.009,.284),.034,.030),((side*.091,.003,.171),.022,.024),
        ((side*.091,.002,.087),.020,.022),((side*.091,-.009,.059),.024,.031)]
    bpart(tube("B1 leg "+str(side),leg,skin,32))
    # B12 anatomically tapered foot and five modest stylized toes.
    # Keep heel and ankle height compatible with existing sneaker assets.
    x=side*.091
    foot=uvball("B12 instep and heel "+str(side),(x,-.031,.037),(.031,.058,.027),skin)
    bpart(foot)
    bpart(uvball("B12 forefoot "+str(side),(x,-.074,.030),(.036,.034,.020),skin))
    # Big toe on the medial side; smaller toes progressively shorter.
    for j,(length,width,depth) in enumerate([(.024,.0104,.0118),(.023,.0080,.0100),(.019,.0073,.0090),(.015,.0065,.0080),(.011,.0055,.0070)]):
        tx=x+side*(-.026+j*.014)
        ty=-.089-.010*sin(pi*(j+.5)/5)-length*.22
        bpart(uvball("B12 toe "+str(side)+" "+str(j+1),(tx,ty,.026),(width,length*.5,depth),skin))
# Join and voxel-fuse neutral anatomy at shoulder, hip and palm seams.
# Preserve original articulated topology for a later retopology/rig stage;
# do not claim that this static mesh has correct deforming edge loops.
select_only(body_meshes)
bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
bpy.ops.object.join()
body=bpy.context.object;body.name="B13 newly connected high-detail anime body"
body.data.remesh_voxel_size=.0028
bpy.ops.object.voxel_remesh()
for p in body.data.polygons:p.use_smooth=True
sm=body.modifiers.new("gentle seam smooth","SMOOTH");sm.factor=.40;sm.iterations=5
bpy.ops.object.modifier_apply(modifier=sm.name)
# No body decimation for the new B13 anatomy. Preserve the full remeshed detail.
# Preserve the actual pre-sculpt anatomy for identical camera/garment A/B.
shoulder_before=body.copy();shoulder_before.data=body.data.copy()
shoulder_before.name="B13 new topology before local smoothing comparison only"
bpy.context.collection.objects.link(shoulder_before);shoulder_before.hide_render=True
# Smooth the fused shoulder seam only, keeping bone proportions and fingers.
# Use a tapered weight mask rather than a global shrink/smoothing pass.
vg=body.vertex_groups.new(name="B11 local shoulder transition")
world=body.matrix_world.copy()
for v in body.data.vertices:
    p=world@v.co
    if not (.068<abs(p.x)<.216 and 1.185<p.z<1.363):continue
    q=((abs(p.x)-.129)/.076)**2+((p.z-1.281)/.082)**2
    w=max(0,1-q)**1.2
    if w>0:vg.add([v.index],w,"REPLACE")
mod=body.modifiers.new("B11 local deltoid and axilla continuity","SMOOTH")
mod.vertex_group=vg.name;mod.factor=.55;mod.iterations=22
bpy.ops.object.modifier_apply(modifier=mod.name)
# Retain natural shoulder slope, add a gentle localized deltoid curve
# while smoothing the underarm connection into the torso.
inv=world.inverted()
for v in body.data.vertices:
    p=world@v.co
    if not (.083<abs(p.x)<.192 and 1.223<p.z<1.335):continue
    x=abs(p.x)
    envelope=math.exp(-((x-.140)/.031)**2-((p.z-1.285)/.035)**2)
    taper=max(0,1-abs(p.y-.017)/.068)
    p.z+=.0035*envelope*taper
    p.x+=math.copysign(.0020*envelope*taper,p.x)
    v.co=inv@p
body.data.update()
for f in body.data.polygons:f.use_smooth=True
body_meshes=[body]
body["with_avatar_role"]="base_body"
# B2 outfit: independently authored sporty jacket, shorts, socks, shoes,
# lanyard and wrist accessories. The approved concept is a visual target,
# not source geometry; all meshes/materials are original.
jacket=mat("B2 charcoal sports fabric",(.023,.027,.042),.94,.35)
jacket_light=mat("B2 raised jacket panels",(.052,.055,.078),.94,.35)
pink=mat("B2 vivid rose",(.82,.035,.23),.94,.45)
yellow=mat("B2 lemon gold",(.92,.68,.035),.94,.42)
aqua=mat("B2 cyan accent",(.018,.56,.61),.94,.43)
ivory=mat("B2 ivory denim",(.82,.77,.70),.95,.36)
seam=mat("B2 warm gray stitching",(.29,.23,.22),.94,.29)
dark=mat("B2 graphite rubber",(.019,.021,.033),.90,.28)
sole=mat("B2 light sole",(.87,.82,.75),.95,.34)
metal=mat("B2 warm gold buckles",(.83,.52,.11),.48,.23)
badge=mat("B2 card",(.76,.73,.66),.94,.30)
def open_ringmesh(name,rows,m,n=48):
    o=ringmesh(name,densify(rows,3),m,n)
    bm=bmesh.new();bm.from_mesh(o.data)
    for f in list(bm.faces):
        if len(f.verts)>4:bm.faces.remove(f)
    bm.to_mesh(o.data);bm.free();o.data.update()
    mod=o.modifiers.new("cloth thickness","SOLIDIFY");mod.thickness=.002
    select_only([o]);bpy.ops.object.modifier_apply(modifier=mod.name)
    return normals_out(o)
def ball(name,loc,scale,m):
    return uvball(name,loc,scale,m)
def boxpart(name,loc,scale,m,bevel=.003):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc)
    o=bpy.context.object;o.name=name;o.scale=scale
    o.data.materials.append(m)
    select_only([o]);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    mod=o.modifiers.new("rounded edges","BEVEL");mod.width=bevel;mod.segments=3
    bpy.ops.object.modifier_apply(modifier=mod.name)
    for p in o.data.polygons:p.use_smooth=True
    return o
# Independent tailored cloth volume, NOT an offset of the decimated body.
# Join smoothly shaped waist/hip panels and two roomy leg volumes before
# cutting the openings. No underlying body bumps are transferred to cloth.
# B9: new sewn-panel topology from scratch, no voxel union, copied skin
# surface, central patch, or decimation. Shared vertices join both legs to
# a continuous hip ring. The only open boundaries are waist and two hems.
denim_cuff=mat("B9 warm ivory turned denim cuff",(.91,.86,.79),.94,.35)
denim_waist=mat("B9 ivory structured waistband",(.77,.72,.66),.95,.32)
denim_stitch=mat("B9 warm gray denim stitching",(.35,.30,.26),.95,.29)
def tailored_shorts(name,m,hem,cuff_m,waist_m,athletic=False):
    n=96;half=n//2
    vv=[];ff=[];bands=[]
    def vertex(p):
        vv.append(tuple(p));return len(vv)-1
    def addring(points):
        return [vertex(p) for p in points]
    def connect(a,b,band=0,flip=False):
        for j in range(n):
            k=(j+1)%n
            f=(a[j],a[k],b[k],b[j])
            ff.append(tuple(reversed(f)) if flip else f);bands.append(band)
    def angle(j):return -pi/2+2*pi*j/n
    def hip_ring(z,rx,ry,cy,power=.86):
        return [(rx*cos(angle(j)),cy+ry*math.copysign(abs(sin(angle(j)))**power,sin(angle(j))),z) for j in range(n)]
    # Front/back waist and hip panels: gently flared, no convex central patch.
    hip0=addring(hip_ring(.858,.149,.094,.015))
    prev=hip0
    for z,rx,ry,cy,band in [
        (.875,.148,.094,.016,0),(.900,.143,.092,.017,0),
        (.925,.136,.087,.015,0),(.950,.123,.083,.013,0),
        (.968,.114,.081,.012,0),(.976,.110,.079,.012,2),
        (.990,.107,.077,.012,2),(.999,.106,.076,.012,2)]:
        ids=addring(hip_ring(z,rx,ry,cy));connect(prev,ids,band);prev=ids
    # Shared saddle seam: smoothly curved from rear to front between legs.
    # Ends reuse the hip ring IDs, so no overlap or duplicated central panel.
    saddle={half:hip0[half],0:hip0[0]}
    for j in range(half+1,n):
        theta=angle(j)
        saddle[j]=vertex((0,.015+.094*math.copysign(abs(sin(theta))**.86,sin(theta)),
            .858-.092*max(0,-cos(theta))**.72))
    for sign in (-1,1):
        top=[]
        for j in range(n):
            if j<=half:
                top.append(hip0[j if sign>0 else (-j)%n])
            else:top.append(saddle[j])
        # Straight, roomy openings rather than painted-on tight shorts.
        # Distinct athletic and denim hems; no leg cylinder intersects the hip.
        def leg_ring(z,rx,ry,cx,cy):
            return [(sign*(cx+rx*cos(angle(j))),cy+ry*sin(angle(j)),z) for j in range(n)]
        center=.082 if athletic else .080
        rw=.075 if athletic else .073
        rd=.073 if athletic else .071
        prev=addring(leg_ring(hem,rw,rd,center,.004))
        for z,rx,ry,cx,cy,band in [
            (hem+.003,rw+.0015,rd+.0015,center,.004,1),
            (hem+.012,rw+.0015,rd+.001,center,.004,1),
            (hem+.018,rw,rd,center,.004,0)]:
            ids=addring(leg_ring(z,rx,ry,cx,cy));connect(prev,ids,band,sign<0);prev=ids
        # The leg opening is .726 or .690; transition ends just below the saddle.
        last_z=hem+.018
        for z in [last_z+(.757-last_z)*k/5 for k in range(1,6)]:
            f=(z-last_z)/max(.001,.757-last_z)
            ids=addring(leg_ring(z,rw+.002*f,rd+.006*f,center-.002*f,.004+.003*f))
            connect(prev,ids,0,sign<0);prev=ids
        low=[Vector(vv[i]) for i in prev]
        upper=[Vector(vv[i]) for i in top]
        # Continuous curved interpolation into the sewn hip. Added clearance
        # at the front and back of each leg; no detached protruding bridge.
        for k in range(1,13):
            t=k/13
            points=[]
            for j,(p,q) in enumerate(zip(low,upper)):
                v=p.lerp(q,t)
                theta=angle(j)
                v.y+=.004*sin(theta)*sin(pi*t)
                points.append(v)
            ids=addring(points);connect(prev,ids,0,sign<0);prev=ids
        connect(prev,top,0,sign<0)
    # Constrain the silhouette locally to body clearance, without adding a
    # globally inflated front/back patch. Retain the authored shared seam.
    from mathutils.bvhtree import BVHTree
    bpy.context.view_layer.update()
    body_xyz=[body.matrix_world@v.co for v in body.data.vertices]
    body_tree=BVHTree.FromPolygons(body_xyz,[list(f.vertices) for f in body.data.polygons])
    fit_adjustments=0
    for i,(x,y,z) in enumerate(vv):
        if not (hem+.014<z<.989):continue
        sign=1 if y>.015 else -1
        if abs(y-.015)<.025:continue
        hit,normal,idx,dist=body_tree.ray_cast(Vector((x,sign*.30,z)),Vector((0,-sign,0)),.6)
        if hit is None:continue
        # Preserve at least 6 mm front/back gap at directly covered points.
        # The opposite side of a leg is not used as a depth target.
        if (hit.y-.015)*sign<.008:continue
        if (y-hit.y)*sign<.006:
            vv[i]=(x,hit.y+sign*.006,z)
            fit_adjustments+=1
    o=mesh(name,vv,ff,m);d=o.data
    o["with_local_clearance_adjustments"]=fit_adjustments
    o["with_authored_hip_depth_m"]=.188
    o["with_previous_hip_depth_m"]=.212
    d.materials.append(cuff_m);d.materials.append(waist_m)
    for f,band in zip(d.polygons,bands):f.material_index=band;f.use_smooth=True
    bm=bmesh.new();bm.from_mesh(d)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    assert all(e.is_manifold or e.is_boundary for e in bm.edges),name
    # Count boundary loops and connected surface components before lining.
    remaining=set(e for e in bm.edges if e.is_boundary);loops=[]
    while remaining:
        todo=[remaining.pop()];group=[]
        while todo:
            e=todo.pop();group.append(e)
            for v in e.verts:
                for other in v.link_edges:
                    if other in remaining:remaining.remove(other);todo.append(other)
        loops.append(group)
    assert len(loops)==3,(name,len(loops))
    rem=set(bm.verts);components=0
    while rem:
        todo=[rem.pop()];components+=1
        while todo:
            v=todo.pop()
            for e in v.link_edges:
                q=e.other_vert(v)
                if q in rem:rem.remove(q);todo.append(q)
    assert components==1,(name,components)
    o["with_opening_loops"]=len(loops)
    o["with_pattern_components"]=components
    o["with_pattern_method"]="shared-vertex sewn hip, saddle and leg panels"
    bm.to_mesh(d);bm.free();d.update()
    # B24: bounded local normal clearance correction for the remaining
    # side/inner-leg contacts missed by the front/back-only ray fit.
    # Accept only a candidate that improves the same static sample metric
    # and does not introduce central-panel coverage misses. Retain original
    # sewn topology, waistband, cuffs and authored overall silhouette.
    bpy.context.view_layer.update()
    world=o.matrix_world.copy();inv=world.inverted()
    initial=[world@v.co for v in d.vertices]
    body_samples=[p for p in body_xyz if hem+.012<p.z<.986 and abs(p.x)<.205]
    center_samples=[p for p in body_xyz if .801<p.z<.946 and abs(p.x)<.042]
    faces=[list(f.vertices) for f in d.polygons]
    neighbors=[[] for _ in initial]
    for e in d.edges:
        i,j=e.vertices;neighbors[i].append(j);neighbors[j].append(i)
    def measure(points):
        tree=BVHTree.FromPolygons(points,faces)
        outside=0;min_signed=1.0
        for p in body_samples:
            hit,normal,idx,dist=tree.find_nearest(p)
            if hit is None:continue
            signed=(hit-p).dot(normal)
            min_signed=min(min_signed,signed)
            outside+=signed<-.001
        misses=0
        for p in center_samples:
            for direction in (-1,1):
                hit,n,idx,dist=tree.ray_cast(Vector((p.x,direction*.30,p.z)),Vector((0,-direction,0)),.6)
                misses+=hit is None or (hit.y-p.y)*direction<.001
        return int(outside),int(misses),float(min_signed)
    before=measure(initial)
    best=before;best_points=[p.copy() for p in initial]
    accepted=0;attempts=[]
    # Keep all rim vertices fixed; a smooth taper keeps nearby material
    # transitions from becoming visible seams.
    for iteration in range(3):
        raw=[]
        for p in best_points:
            z=p.z
            if z<=hem+.012 or z>=.987:
                raw.append(Vector((0,0,0)));continue
            hit,normal,idx,dist=body_tree.find_nearest(p)
            if hit is None or normal.length<.5:
                raw.append(Vector((0,0,0)));continue
            gap=(p-hit).dot(normal)
            # Do not inflate cloth everywhere; correct only close/contacting
            # points. Limit the total movement to 9 mm from authored shape.
            rim=min(1,(z-hem-.012)/.018,(.987-z)/.012)
            step=max(0,min(.0045,.0038-gap))*rim
            raw.append(normal.normalized()*step)
        trial=[]
        for i,p in enumerate(best_points):
            if raw[i].length<1e-8:
                trial.append(p.copy());continue
            linked=neighbors[i]
            mean=sum((raw[j] for j in linked),Vector((0,0,0)))/max(1,len(linked))
            disp=raw[i]*.83+mean*.17
            q=p+disp
            total=q-initial[i]
            if total.length>.009:q=initial[i]+total.normalized()*.009
            trial.append(q)
        score=measure(trial)
        accept=score[1]==0 and (score[0]<best[0] or (score[0]==best[0] and score[2]>best[2]+.0001))
        attempts.append({"pass":iteration+1,"outsideSamples":score[0],"centralCoverageMisses":score[1],"minimumSignedGapM":score[2],"accepted":accept})
        if not accept:break
        best=score;best_points=trial;accepted+=1
    for v,p in zip(d.vertices,best_points):v.co=inv@p
    d.update()
    o["with_b24_fit_report"]=json.dumps({
        "beforeOutsideSamples":before[0],"afterOutsideSamples":best[0],
        "beforeMinimumSignedGapM":before[2],"afterMinimumSignedGapM":best[2],
        "beforeCentralMisses":before[1],"afterCentralMisses":best[1],
        "acceptedPasses":accepted,"attempts":attempts,
        "maxDisplacementM":max((p-q).length for p,q in zip(initial,best_points)),
        "scope":"static outer surface before lining; signed nearest-surface samples are advisory, not full collision certification"
    })
    # Audit static coverage against the actual body, excluding the rim.
    from mathutils.bvhtree import BVHTree
    bpy.context.view_layer.update()
    xyz=[o.matrix_world@v.co for v in d.vertices]
    tree=BVHTree.FromPolygons(xyz,[list(p.vertices) for p in d.polygons])
    inside_count=outside_count=0;min_gap=1.0
    for v in body.data.vertices:
        p=body.matrix_world@v.co
        if not (hem+.012<p.z<.986 and abs(p.x)<.205):continue
        hit,n,idx,dist=tree.find_nearest(p)
        if hit is None:continue
        signed=(hit-p).dot(n)
        min_gap=min(min_gap,signed)
        if signed<-.001:outside_count+=1
        else:inside_count+=1
    # Explicit front/back ray coverage of the central panel. A geometry
    # count or three opening loops alone cannot detect a visible crotch gap.
    center_total=center_misses=0
    for v in body.data.vertices:
        p=body.matrix_world@v.co
        if not (.801<p.z<.946 and abs(p.x)<.042):continue
        for direction in (-1,1):
            origin=Vector((p.x,direction*.30,p.z))
            hit,n,idx,dist=tree.ray_cast(origin,Vector((0,-direction,0)),.6)
            center_total+=1
            if hit is None or (hit.y-p.y)*direction<.001:center_misses+=1
    o["with_center_coverage_samples"]=center_total
    o["with_center_coverage_misses"]=center_misses
    assert center_total>0 and center_misses==0,(name,"central cloth coverage",center_misses,center_total)
    o["with_static_sample_count"]=inside_count+outside_count
    o["with_static_outside_samples"]=outside_count
    o["with_static_min_signed_gap_m"]=min_gap
    assert inside_count>100,name
    # Static sample report is advisory, not dynamic collision certification.
    mod=o.modifiers.new("opaque cloth lining","SOLIDIFY");mod.thickness=.002;mod.offset=-1
    select_only([o]);bpy.ops.object.modifier_apply(modifier=mod.name)
    o=normals_out(o)
    for f in o.data.polygons:f.use_smooth=True
    return o
# Denim uses integrated waistband and cuffs; seams follow actual cloth.
shorts=wear("bottom",tailored_shorts("B9 new ivory cuffed denim shorts",ivory,.726,denim_cuff,denim_waist))
def cloth_detail(o,xz,back=False,offset=.002):
    from mathutils.bvhtree import BVHTree
    bpy.context.view_layer.update()
    verts=[o.matrix_world@v.co for v in o.data.vertices]
    tree=BVHTree.FromPolygons(verts,[list(p.vertices) for p in o.data.polygons])
    pts=[]
    sign=1 if back else -1
    for x,z in xz:
        hit,n,idx,dist=tree.ray_cast(Vector((x,sign*.35,z)),Vector((0,-sign,0)),.7)
        if hit is not None:pts.append((x,hit.y+sign*offset,z))
    assert len(pts)>=2,(o.name,xz)
    return pts
for sign in (-1,1):
    # Slanted front pocket stitch and tidy rear patch pocket outline.
    wear("bottom",stroke("B9 slanted denim pocket "+str(sign),
        cloth_detail(shorts,[(sign*x,z) for x,z in [(.087,.962),(.099,.950),(.111,.938),(.123,.930),(.130,.928)]]),.00115,denim_stitch))
    wear("bottom",stroke("B9 rear patch pocket "+str(sign),
        cloth_detail(shorts,[(sign*x,z) for x,z in [(.037,.946),(.091,.946),(.096,.902),(.066,.889),(.036,.902),(.037,.946)]],back=True),.0011,denim_stitch))
    wear("bottom",stroke("B9 double hem stitch "+str(sign),
        cloth_detail(shorts,[(sign*x,.738) for x in [.028,.043,.060,.080,.100,.118,.132]]),.0007,denim_stitch))
wear("bottom",stroke("B9 discreet front fly stitch",
    cloth_detail(shorts,[(0,.970),(.004,.953),(.006,.932),(.004,.916),(0,.910)]),.0008,denim_stitch))
button_pos=cloth_detail(shorts,[(0,.986),(.001,.986)],offset=.004)[0]
wear("bottom",ball("B9 brushed gold waist button",button_pos,(.005,.0025,.005),metal))
# Broad jacket torso and dropped shoulders: reference sporty silhouette,
# fully covered underlayer, independently removable top slot.
torso_rows=[
    (.984,.105,.074,.012,1),(1.005,.108,.081,.012,1),(1.050,.104,.077,.011,1),
    (1.100,.107,.081,.011,1),(1.158,.120,.086,.012,1),
    (1.220,.138,.092,.015,1),(1.270,.151,.084,.018,1),
    (1.305,.153,.075,.018,1),(1.335,.124,.057,.018,1),(1.353,.083,.046,.018,1),(1.374,.044,.037,.018,1)]
torso=wear("top",open_ringmesh("B2 sporty jacket torso",torso_rows,jacket,56))
wear("top",open_ringmesh("B2 ribbed jacket hem",[(.983,.106,.075,.012,1),(1.006,.110,.084,.012,1)],jacket_light))
wear("top",open_ringmesh("B2 raised neckline",[(1.355,.076,.049,.018,1),(1.375,.044,.037,.018,1)],jacket_light))
for sign in (-1,1):
    # Full sleeves flare around the upper arm, then taper to the wrist.
    sleeve_rows=[
        ((sign*.114,.018,1.302),.060,.059),((sign*.146,.016,1.279),.059,.056),
        ((sign*.182,.012,1.222),.051,.048),((sign*.220,.009,1.156),.046,.043),
        ((sign*.256,.006,1.087),.043,.040),((sign*.286,.002,1.038),.042,.037),
        ((sign*.325,-.004,.978),.035,.031),((sign*.355,-.007,.936),.028,.025),
        ((sign*.369,-.009,.913),.024,.022)]
    sleeve=wear("top",tube("B2 relaxed jacket sleeve "+str(sign),sleeve_rows,jacket,32))
    wear("top",ball("B2 dropped shoulder panel "+str(sign),(sign*.137,.015,1.284),(.059,.057,.066),jacket))
    wear("top",tube("B2 rib cuff "+str(sign),[
        ((sign*.354,-.007,.937),.030,.027),((sign*.369,-.009,.913),.026,.024)],jacket_light,24))
    # Follow the actual sleeve surface with flat cloth panels instead of
    # raised cylindrical stripes that can disappear inside the arm.
    from mathutils.bvhtree import BVHTree
    bpy.context.view_layer.update()
    sv=[sleeve.matrix_world@v.co for v in sleeve.data.vertices]
    sbvh=BVHTree.FromPolygons(sv,[list(p.vertices) for p in sleeve.data.polygons])
    for k in range(2):
        vv=[];ff=[]
        for i in range(35):
            t=i/34
            z=1.246-.126*t
            xc=sign*(.170+(.247-.170)*t+(.011 if k else -.011))
            for j in range(5):
                x=xc+sign*(j/4-.5)*.009
                hit,n,idx,dist=sbvh.ray_cast(Vector((x,-.35,z)),Vector((0,1,0)),.7)
                if hit is None:
                    hit,n,idx,dist=sbvh.find_nearest(Vector((x,-.025,z)))
                    if hit is None:raise ValueError(("sleeve stripe projection missed",sign,k,x,z))
                    x=hit.x;z=hit.z
                vv.append((x,hit.y-.0024,z))
            if i:
                for j in range(4):
                    a=(i-1)*5+j;b=i*5+j;ff.append((a,a+1,b+1,b))
        wear("top",mesh("B4 fitted lemon sleeve panel "+str(sign)+" "+str(k),vv,ff,yellow))
# The diagonal panels are projected onto actual jacket geometry by ray
# casting, so they follow the torso rather than float in front of it.
from mathutils.bvhtree import BVHTree
bpy.context.view_layer.update()
jverts=[torso.matrix_world@v.co for v in torso.data.vertices]
jbvh=BVHTree.FromPolygons(jverts,[list(p.vertices) for p in torso.data.polygons])
def jacket_front(x,z,offset=.0045):
    hit,n,idx,dist=jbvh.ray_cast(Vector((x,-.4,z)),Vector((0,1,0)),.8)
    if hit is None:raise ValueError(("jacket decal ray missed",x,z))
    return (x,hit.y-offset,z)
def panel(name,points,m,width):
    # Dense transverse and longitudinal samples prevent decals cutting
    # through a curved textile surface between sparse edge points.
    vv=[];ff=[];cross=7
    for i in range(len(points)-1):
        a=Vector(points[i]);b=Vector(points[i+1]);t=(b-a).normalized()
        n=Vector((-t.y,t.x))
        steps=max(8,math.ceil((b-a).length/.004))
        for j in range(steps+1):
            if i and j==0:continue
            center=a.lerp(b,j/steps)
            for k in range(cross):
                offset=(k/(cross-1)-.5)*width
                p=center+n*offset
                vv.append(jacket_front(p.x,p.y))
            if len(vv)>cross:
                z=len(vv)-cross
                for k in range(cross-1):
                    a0=z-cross+k;b0=z+k;ff.append((a0,a0+1,b0+1,b0))
    return wear("top",mesh(name,vv,ff,m))
panel("B2 diagonal vivid pink front stripe",[(-.102,1.240),(-.030,1.204),(.099,1.150)],pink,.035)
panel("B2 diagonal ivory front stripe",[(-.094,1.213),(-.028,1.181),(.091,1.129)],ivory,.022)
panel("B2 fine aqua diagonal trim",[(-.090,1.196),(-.028,1.168),(.087,1.117)],aqua,.009)
# Tiny front pockets and zipper seams, independent of skin.
for sign in (-1,1):
    panel("B2 pocket opening "+str(sign),[(sign*.035,1.065),(sign*.079,1.082)],jacket_light,.012)
    panel("B2 pocket pink piping "+str(sign),[(sign*.038,1.062),(sign*.077,1.078)],pink,.003)
# Tailored raised back emblem, projected onto the back textile.
# Original stylized rabbit badge; not a copied game asset.
def jacket_back(x,z):
    hit,n,idx,dist=jbvh.ray_cast(Vector((x,.4,z)),Vector((0,-1,0)),.8)
    if hit is None:raise ValueError(("back badge ray missed",x,z))
    return (x,hit.y+.0028,z)
def ellipse_badge(name,cx,cz,rx,rz,tilt,m):
    vv=[jacket_back(cx,cz)];ff=[]
    n=32
    for r in range(1,5):
        q=r/4
        for i in range(n):
            a=2*pi*i/n;u=rx*q*cos(a);v=rz*q*sin(a)
            x=cx+u*cos(tilt)-v*sin(tilt);z=cz+u*sin(tilt)+v*cos(tilt)
            vv.append(jacket_back(x,z))
            if r==1:ff.append((0,1+(i+1)%n,1+i))
            else:
                k=1+(r-2)*n+i;l=1+(r-2)*n+(i+1)%n
                ff.append((k,l,l+n,k+n))
    return wear("top",mesh(name,vv,ff,m))
ellipse_badge("B4 pink rabbit back emblem",0,1.173,.035,.026,0,pink)
ellipse_badge("B4 left rabbit emblem ear",-.018,1.215,.010,.032,.30,pink)
ellipse_badge("B4 right rabbit emblem ear",.018,1.215,.010,.032,-.30,pink)
# Fine front zipper, on the fabric rather than through the color panels.
# Break the zipper into upper and lower segments to avoid z-fighting.
for za,zb in [(1.25,1.342),(1.018,1.108)]:
    wear("top",stroke("B4 fitted graphite zipper "+str(za),[jacket_front(0,za+(zb-za)*i/24,.0049) for i in range(25)],.0017,jacket_light))
# Keep socks and sneakers as independent slots.
for sign in (-1,1):
    smat=pink if sign<0 else dark
    wear("socks",tube("B2 asymmetric knee sock "+str(sign),[
        ((sign*.091,-.002,.070),.027,.030),((sign*.091,.003,.171),.026,.028),
        ((sign*.091,.009,.284),.038,.035),((sign*.090,.008,.374),.043,.041),
        ((sign*.089,-.002,.410),.042,.039)],smat,32))
    wear("socks",tube("B2 sock contrast band "+str(sign),[
        ((sign*.089,-.002,.394),.044,.041),((sign*.089,-.002,.410),.044,.041)],jacket_light if sign<0 else pink,32))
    x=sign*.091
    # Rounded shoe-shaped outsole with tapered heel and wider forefoot.
    def sole_layer(name,z0,z1,m,scale=1):
        vv=[];ff=[];n=48
        for z,r in [(z0,.94),(z0+.003,1),(z1-.003,1),(z1,.95)]:
            for i in range(n):
                a=2*pi*i/n
                width=.046*(1+.14*sin(a))*scale
                vv.append((x+width*cos(a)*r,-.046+.090*scale*sin(a)*r,z))
        for j in range(3):
            for i in range(n):
                a=j*n+i;b=j*n+(i+1)%n;ff.append((a,b,b+n,a+n))
        ff.extend([tuple(reversed(range(n))),tuple(3*n+i for i in range(n))])
        return wear("shoes",normals_out(mesh(name,vv,ff,m)))
    sole_layer("B4 curved charcoal outsole "+str(sign),.007,.018,dark)
    sole_layer("B4 sculpted ivory midsole "+str(sign),.018,.043,sole)
    sole_layer("B4 rose midsole trim "+str(sign),.037,.043,pink,1.015)
    wear("shoes",ball("B2 sneaker upper "+str(sign),(x,-.048,.062),(.046,.084,.042),dark))
    wear("shoes",ball("B2 ivory toe cap "+str(sign),(x,-.104,.050),(.045,.035,.030),ivory))
    wear("shoes",ball("B2 padded ankle collar "+str(sign),(x,-.001,.089),(.036,.040,.040),jacket_light))
    wear("shoes",boxpart("B2 gold tongue badge "+str(sign),(x,-.041,.103),(.026,.021,.021),yellow,.004))
    for i in range(4):
        wear("shoes",stroke("B2 ivory lace "+str(sign)+" "+str(i),[(x-.022,-.060-.009*i,.090-.004*i),(x+.022,-.066-.009*i,.090-.004*i)],.0022,ivory))
    wear("shoes",stroke("B2 pink sneaker accent "+str(sign),[(x+sign*.040,-.078,.052),(x+sign*.042,-.036,.063),(x+sign*.035,.008,.065)],.004,pink))
    wear("shoes",stroke("B4 gold heel piping "+str(sign),[(x+sign*.030,.017,.053),(x+sign*.027,.027,.073),(x+sign*.020,.029,.089)],.0025,yellow))
    wear("shoes",boxpart("B4 heel pull tab "+str(sign),(x,.030,.091),(.020,.007,.028),pink,.002))
# Collar/choker and lanyard are independent neck accessories.
wear("neck",open_ringmesh("B2 black choker",[(1.391,.034,.031,.018,1),(1.409,.033,.030,.018,1)],dark,40))
for sign in (-1,1):
    # Lanyard deliberately follows an independent V path over the jacket.
    points=[(sign*.034,-.023,1.363),(sign*.055,-.077,1.280),(sign*.033,-.090,1.190),(0,-.077,1.096)]
    wear("neck",stroke("B2 pink lanyard "+str(sign),points,.005,pink))
wear("neck",boxpart("B2 hanging pass badge",(0,-.086,1.074),(.035,.007,.050),badge,.003))
wear("neck",boxpart("B2 pass dark inset",(0,-.091,1.079),(.022,.002,.021),dark,.001))
# Colorful bracelets are separate hand-slot items, not body details.
for i,m in enumerate([aqua,pink,yellow]):
    z=.919+.012*i;x=-.365+.006*i
    wear("hand",tube("B2 stacked bracelet "+str(i),[((x,-.009,z),.028,.025),((x+.005,-.009,z+.009),.028,.025)],m,24))
# A separate opaque everyday fitting outfit is always available as a
# future fallback when fashion items are unequipped. It is not underwear
# or baked body geometry. Keep the basic set outside the sporty asset.
basic_m=mat("B3 default soft slate athletic fabric",(.065,.089,.128),.96,.28)
basic_bottom_m=mat("B3 default graphite athletic shorts",(.039,.049,.072),.96,.25)
basic_trim=mat("B3 subtle gray fabric trim",(.20,.24,.30),.96,.25)
basic_items={"top":[],"bottom":[],"shoes":[]}
def basic(slot,o):
    o["with_avatar_slot"]=slot;o["with_avatar_role"]="wearable";o["with_default_item"]=True
    o["with_item_id"]="anime-a-basic-"+slot
    basic_items[slot].append(o)
    return o
basic_short=basic("bottom",tailored_shorts("B9 new relaxed graphite sports shorts",basic_bottom_m,.690,basic_trim,basic_bottom_m,athletic=True))
# Restrained contrasting side piping and drawstring, all part of the removable garment.
for sign in (-1,1):
    basic("bottom",stroke("B9 sports shorts side piping "+str(sign),
        cloth_detail(basic_short,[(sign*x,z) for x,z in [(.105,.969),(.126,.925),(.140,.875),(.147,.825),(.149,.766),(.148,.704)]]),.0015,basic_trim))
    basic("bottom",stroke("B9 sports waistband drawstring "+str(sign),
        cloth_detail(basic_short,[(0,.986),(sign*.014,.978),(sign*.018,.969),(sign*.011,.959)],offset=.003),.0012,basic_trim))
# B18 smooth tailored tank: independently authored quad pattern, no
# copied voxel surface or jagged edge trimming. Shoulder straps share the
# original torso edge vertices, forming a single sewn garment.
tv=[];tf=[];tm=[];n=96
def add_v(p):tv.append(tuple(p));return len(tv)-1
def face(f,matid=0):tf.append(tuple(f));tm.append(matid)
rows=[
    (.982,.102,.076,.012),(.991,.103,.077,.012),
    (1.030,.094,.069,.010),(1.085,.096,.071,.010),
    (1.137,.110,.077,.011),(1.192,.125,.082,.013),
    (1.222,.132,.080,.015)]
for i,(z,rx,ry,cy) in enumerate(rows):
    for j in range(n):
        a=2*pi*j/n
        add_v((rx*sin(a),cy-ry*cos(a),z))
        if i:
            k=i*n+j;l=i*n+(j+1)%n
            face((k-n,l-n,l,k),1 if i==1 else 0)
# Smooth upper edge, underarms remain below the exposed shoulder.
for k in range(1,13):
    t=k/12
    for j in range(n):
        a=2*pi*j/n;front=cos(a)
        edge=1.232+.059*abs(front)**1.25+.015*max(0,-front)
        z=1.222+(edge-1.222)*t
        x=(.132-.023*t)*sin(a)
        y=.015-(.080-.006*t)*cos(a)
        add_v((x,y,z))
        i=len(rows)+k-1;v=i*n+j;u=i*n+(j+1)%n
        face((v-n,u-n,u,v),1 if k==12 else 0)
top=[(len(rows)+11)*n+j for j in range(n)]
strap_vertices={};strap_end_vertices=set()
# Connect the front and rear strap edges directly to the tank perimeter.
# Broad straps are curved across the clavicle rather than upright tabs.
for side in (-1,1):
    front=[top[(side*j)%n] for j in range(7,14)]
    back=[top[(48-side*j)%n] for j in range(7,14)]
    prev=front
    strap_end_vertices.update(front+back)
    for k in range(1,25):
        t=k/25;ids=[]
        for j,(f,b) in enumerate(zip(front,back)):
            p=Vector(tv[f]);q=Vector(tv[b]);v=p.lerp(q,t)
            v.z+=.055*sin(pi*t)
            # Center shoulder slope falls toward the outer edge.
            v.z-=.006*(j/6)*sin(pi*t)
            idx=add_v(v);ids.append(idx);strap_vertices[idx]=t
        for j in range(6):face((prev[j],prev[j+1],ids[j+1],ids[j]),1 if j in (0,5) else 0)
        prev=ids
    for j in range(6):face((prev[j],prev[j+1],back[j+1],back[j]),1 if j in (0,5) else 0)
# Project the cloth outwards only when it intersects the body in front/back.
# This adjusts the smooth panel vertices, never copies body topology.
from mathutils.bvhtree import BVHTree
bpy.context.view_layer.update()
bv=BVHTree.FromPolygons([body.matrix_world@v.co for v in body.data.vertices],[list(f.vertices) for f in body.data.polygons])
tank_fit_adjustments=0
for i,(x,y,z) in enumerate(tv):
    if z>1.318 or abs(y-.015)<.020:continue
    side=1 if y>.015 else -1
    hit,norm,idx,dist=bv.ray_cast(Vector((x,side*.30,z)),Vector((0,-side,0)),.6)
    if hit is not None and (hit.y-.015)*side>.008 and (y-hit.y)*side<.004:
        tv[i]=(x,hit.y+side*.004,z);tank_fit_adjustments+=1
top_shell=basic("top",mesh("B18 smooth continuous tailored sports tank",tv,tf,basic_m))
top_shell.data.materials.append(basic_trim)
for f,i in zip(top_shell.data.polygons,tm):f.material_index=i
bm=bmesh.new();bm.from_mesh(top_shell.data)
bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
assert all(e.is_manifold or e.is_boundary for e in bm.edges)
bm.to_mesh(top_shell.data);bm.free()
select_only([top_shell])
mod=top_shell.modifiers.new("B18 smooth garment surface","SMOOTH");mod.factor=.28;mod.iterations=3
bpy.ops.object.modifier_apply(modifier=mod.name)
# Correct shoulder strap heights AFTER smoothing, before adding lining.
# Vertical rays query the actual upper shoulder; the earlier front/back
# clearance test alone missed this surface, allowing buried straps.
strap_fit_adjustments=0
strap_clearance_samples=0
for idx,t in strap_vertices.items():
    v=top_shell.data.vertices[idx]
    p=top_shell.matrix_world@v.co
    hit,norm,face_idx,dist=bv.ray_cast(Vector((p.x,p.y,1.48)),Vector((0,0,-1)),.29)
    if hit is not None and hit.z>1.245 and norm.z>.12:
        clearance=.005
        strap_clearance_samples+=1
        if p.z<hit.z+clearance:
            p.z=hit.z+clearance
            v.co=top_shell.matrix_world.inverted()@p
            strap_fit_adjustments+=1
top_shell.data.update()
# Verify the outer surface samples, not the full animated garment collision.
strap_clearance_misses=0
for idx,t in strap_vertices.items():
    p=top_shell.matrix_world@top_shell.data.vertices[idx].co
    hit,norm,face_idx,dist=bv.ray_cast(Vector((p.x,p.y,1.48)),Vector((0,0,-1)),.29)
    if hit is not None and hit.z>1.245 and norm.z>.12 and p.z-hit.z<.003:
        strap_clearance_misses+=1
assert strap_clearance_samples>0
assert strap_clearance_misses==0,(strap_clearance_misses,strap_clearance_samples)
mod=top_shell.modifiers.new("B18 fabric lining","SOLIDIFY");mod.thickness=.0025;mod.offset=-1
bpy.ops.object.modifier_apply(modifier=mod.name)
normals_out(top_shell)
for f in top_shell.data.polygons:f.use_smooth=True
top_shell["with_pattern_method"]="independent smooth quad torso with shared shoulder straps"
top_shell["with_fit_adjusted_vertices"]=tank_fit_adjustments
# B12 separate black open-toe slides. No front toe cap, heel enclosure or
# sock geometry. Single wide curved vamp bridges the actual foot instep.
slide_rubber=mat("B12 matte black rubber sole",(.012,.013,.016),.96,.12)
slide_midsole=mat("B12 black molded footbed",(.021,.023,.027),.91,.15)
slide_strap=mat("B12 black soft-touch upper",(.024,.025,.029),.85,.14)
slide_trim=mat("B12 subtle black edge piping",(.036,.038,.043),.91,.12)
for side in (-1,1):
    x=side*.091
    # Asymmetric outline follows toe fan, narrow arch and rounded heel.
    n=96;v=[];f=[]
    for z,inset in [(0.001,.004),(.004,.001),(.012,0),(.017,.0015),(.019,.004)]:
        for j in range(n):
            a=2*pi*j/n
            along=cos(a)
            width=.040+.006*max(0,along)-.006*max(0,-along)-inset
            y=-.045-(.081-inset)*along
            xx=x+width*sin(a)-side*.003*max(0,along)
            v.append((xx,y,z))
    for i in range(4):
        for j in range(n):
            k=i*n+j;l=i*n+(j+1)%n
            f.append((k,l,l+n,k+n))
    f.extend([tuple(reversed(range(n))),tuple(4*n+j for j in range(n))])
    sole=basic("shoes",normals_out(mesh("B12 black slide molded sole "+str(side),v,f,slide_rubber)))
    sole.data.materials.append(slide_midsole)
    for p in sole.data.polygons:
        if p.center.z>.014:p.material_index=1
    # Arc-shaped open-ended wide strap, with solid thickness; the front edge
    # ends behind the toes, and the heel remains entirely uncovered.
    v=[];f=[];nu=56;nv=18
    for i in range(nv+1):
        t=i/nv
        for j in range(nu+1):
            u=-1+2*j/nu
            xx=x+u*(.040+.001*sin(pi*t))
            y=-.068+.042*t+.005*u*u
            z=.013+(.055+.005*sin(pi*t))*max(0,1-u*u)**.65
            v.append((xx,y,z))
            if i and j:
                k=i*(nu+1)+j
                f.append((k-nu-2,k-nu-1,k,k-1))
    upper=basic("shoes",mesh("B12 open toe black slide strap "+str(side),v,f,slide_strap))
    select_only([upper])
    mod=upper.modifiers.new("B12 molded strap thickness","SOLIDIFY");mod.thickness=.0032;mod.offset=0
    bpy.ops.object.modifier_apply(modifier=mod.name)
    normals_out(upper)
    # Subtle rim detail follows the same arc, without crossing toe opening.
    for t in (0.0,1.0):
        pts=[]
        for j in range(33):
            u=-1+2*j/32
            pts.append((x+u*.040,-.068+.042*t+.005*u*u,.014+.055*max(0,1-u*u)**.65))
        basic("shoes",stroke("B12 black slide strap edging "+str(side)+" "+str(t),pts,.0008,slide_trim))
basic_objects=[o for group in basic_items.values() for o in group]
for o in basic_objects:o.hide_render=True
# Metadata is a stable modular slot contract, not the future inventory system.
# A12 cap, ears and bear clip can be selected independently in the full export.
for o in head_meshes:
    if o.name.startswith(("charcoal bunny cap","cap stitched","curved cap visor","A10 fitted fabric fold","left slanted rabbit ear","right upright rabbit ear","bear ")):
        o["with_avatar_slot"]="headwear"
    elif any(k in o.name.lower() for k in ("hair","fringe","pony","cheek ribbon","back bob","temple mantle","rear crown")) and not o.name.startswith("A9 outline A10 tapered"):
        o["with_avatar_role"]="hair"
    else:o["with_avatar_role"]="head"
# Collect and tag separate default outfit meshes, with no baked costume details.
outfit=[o for items in wearables.values() for o in items]
for o in outfit:o["with_avatar_role"]="wearable"
headwear_objects=[o for o in head_meshes if o.get("with_avatar_slot")=="headwear"]
assert headwear_objects
for o in headwear_objects:o["with_avatar_role"]="wearable"
all_parts=head_meshes+body_meshes+outfit
# Explicit standalone headwear asset and separate fully clothed fallback model.
# These exports are still static candidates, not a replacement of live JUNI.
basic_full_parts=[o for o in head_meshes if o not in headwear_objects]+body_meshes+basic_objects
def tri_count(objects):
    return sum(sum(len(p.vertices)-2 for p in o.data.polygons) for o in objects)
body_tri=tri_count(body_meshes)
outfit_tri=tri_count(outfit)
full_tri=tri_count(all_parts)
assert 1000<body_tri<=full_tri,body_tri
# Report triangle counts for review, but do not reject an otherwise valid
# model on an arbitrary mobile polygon budget. Preserve original B4 detail.
quality="high-original"
triangle_limit=None
assert set(wearables)=={"top","bottom","shoes","socks","neck","hand"}
assert all(o not in body_meshes for o in outfit)
# One full GLB plus separate default outfit asset per slot. The base body
# remains distinct inside the full GLB; no inventory or commerce is implemented.
select_only(all_parts)
bpy.ops.export_scene.gltf(filepath=str(OUT/"with-stylized-a-full-body.glb"),export_format="GLB",use_selection=True,export_apply=True,export_extras=True)
select_only(headwear_objects)
bpy.ops.export_scene.gltf(filepath=str(OUT/"default-headwear.glb"),export_format="GLB",use_selection=True,export_apply=True,export_extras=True)
select_only(basic_full_parts)
bpy.ops.export_scene.gltf(filepath=str(OUT/"with-stylized-a-basic-full.glb"),export_format="GLB",use_selection=True,export_apply=True,export_extras=True)
for slot,objects in wearables.items():
    select_only(objects)
    bpy.ops.export_scene.gltf(filepath=str(OUT/("default-"+slot+".glb")),export_format="GLB",use_selection=True,export_apply=True,export_extras=True)
for slot,objects in basic_items.items():
    select_only(objects)
    bpy.ops.export_scene.gltf(filepath=str(OUT/("basic-"+slot+".glb")),export_format="GLB",use_selection=True,export_apply=True,export_extras=True)
for name in ["with-stylized-a-full-body.glb","with-stylized-a-basic-full.glb","default-headwear.glb"]+["default-"+slot+".glb" for slot in wearables]+["basic-"+slot+".glb" for slot in basic_items]:
    assert (OUT/name).read_bytes()[:4]==b"glTF"
# Verify slot tags in exported GLB, not only the Blender scene.
rawfull=(OUT/"with-stylized-a-full-body.glb").read_bytes()
fullgltf=json.loads(rawfull[20:20+struct.unpack_from("<I",rawfull,12)[0]])
nodes=fullgltf["nodes"]
slots={n.get("extras",{}).get("with_avatar_slot") for n in nodes}
assert {"top","bottom","shoes","socks","neck","hand","headwear"}<=slots,slots
assert any(n.get("extras",{}).get("with_avatar_role")=="base_body" for n in nodes)
assert sum(any(p.get("targets") for p in m.get("primitives",[])) for m in fullgltf["meshes"])>=8
# Render the actual clothed model using full-body lighting and camera framing.
for o in list(scene.objects):
    if o.type=="LIGHT":bpy.data.objects.remove(o,do_unlink=True)
for name,pos,power,size in [("body key",(2,-3,3),170,3),("body fill",(-2,-2,1.4),95,2.5),("body rim",(1,2,2.5),125,2)]:
    bpy.ops.object.light_add(type="AREA",location=pos)
    o=bpy.context.object;o.name=name;o.data.energy=power;o.data.size=size;aim(o,(0,0,.95))
cam.data.ortho_scale=2.07
scene.render.resolution_x=768;scene.render.resolution_y=960
for name,pos in {"front":(0,-4,.94),"three-quarter":(2.3,-3.5,1.15),"side":(4,0,.94),"back":(0,4,.94)}.items():
    cam.location=pos;aim(cam,(0,0,.94))
    scene.render.filepath=str(OUT/("body-"+name+".png"))
    bpy.ops.render.render(write_still=True)
    assert (OUT/("body-"+name+".png")).stat().st_size>1000
# Dedicated clothed basic-set and garment detail renders.
for slot in ("top","bottom","neck","hand","socks","shoes"):
    for o in wearables[slot]:o.hide_render=True
for o in headwear_objects:o.hide_render=True
for o in basic_objects:o.hide_render=False
cam.location=(0,-4,.94);aim(cam,(0,0,.94))
scene.render.filepath=str(OUT/"basic-front.png");bpy.ops.render.render(write_still=True)
# Actual open-toe footwear front, side, top and three-quarter views.
scene.render.resolution_x=768;scene.render.resolution_y=768;cam.data.ortho_scale=.34
for name,pos in {"front":(0,-3,.18),"side":(3,0,.15),"top":(0,-.045,3),"three-quarter":(1.8,-2.5,1.1)}.items():
    cam.location=pos;aim(cam,(0,-.045,.055))
    scene.render.filepath=str(OUT/("basic-slides-"+name+".png"));bpy.ops.render.render(write_still=True)
cam.data.ortho_scale=2.07;scene.render.resolution_y=960
# Dedicated cap-off and basic-shorts closeups for user visual review.
cam.data.ortho_scale=.35;scene.render.resolution_x=768;scene.render.resolution_y=768
cam.location=(0,-4,1.60);aim(cam,(0,0,1.60))
scene.render.filepath=str(OUT/"basic-hair-front.png");bpy.ops.render.render(write_still=True)
cam.data.ortho_scale=.27;cam.location=(0,-4,1.56);aim(cam,(0,0,1.56))
scene.render.filepath=str(OUT/"basic-fringe-detail.png");bpy.ops.render.render(write_still=True)
for name,pos in {"side":(4,0,1.55),"back":(0,4,1.55),"three-quarter":(2.2,-3.4,1.55)}.items():
    cam.data.ortho_scale=.65;cam.location=pos;aim(cam,(0,0,1.45))
    scene.render.filepath=str(OUT/("basic-hair-"+name+".png"));bpy.ops.render.render(write_still=True)
# Same sleeveless garment and camera, actual before/after shoulder comparison.
# Temporarily hide long hair to reveal both skin seams, for inspection only.
review_hair=[o for o in head_meshes if o.get("with_avatar_role")=="hair"]
for o in review_hair:o.hide_render=True
cam.data.ortho_scale=.52
for phase,old_visible in [("before",True),("after",False)]:
    shoulder_before.hide_render=not old_visible;body.hide_render=old_visible
    for name,pos in {"front":(0,-4,1.29),"side":(4,0,1.29),"back":(0,4,1.29),"three-quarter":(2.4,-3.2,1.29)}.items():
        cam.location=pos;aim(cam,(0,0,1.29))
        scene.render.filepath=str(OUT/("shoulder-"+phase+"-"+name+".png"));bpy.ops.render.render(write_still=True)
shoulder_before.hide_render=True;body.hide_render=False
for o in review_hair:o.hide_render=False
cam.data.ortho_scale=.48;cam.location=(0,-4,.85);aim(cam,(0,0,.85))
scene.render.filepath=str(OUT/"basic-shorts-front.png");bpy.ops.render.render(write_still=True)
cam.data.ortho_scale=2.07;scene.render.resolution_y=960
for o in basic_objects:o.hide_render=True
for slot in ("top","bottom","neck","hand","socks","shoes"):
    for o in wearables[slot]:o.hide_render=False
for o in headwear_objects:o.hide_render=False
# Close-up of the actual hand and shoulder region with the basic outfit.
cam.data.ortho_scale=.34;scene.render.resolution_x=768;scene.render.resolution_y=768
for name,pos,look in [("hand-front",(.40,-4,.86),(.40,0,.86)),("shoulder-front",(0,-4,1.29),(0,0,1.29))]:
    cam.location=pos;aim(cam,look)
    scene.render.filepath=str(OUT/("detail-"+name+".png"));bpy.ops.render.render(write_still=True)
cam.data.ortho_scale=.60;scene.render.resolution_x=768;scene.render.resolution_y=768
for name,pos in {"front":(0,-4,.86),"side":(4,0,.86),"back":(0,4,.86)}.items():
    cam.location=pos;aim(cam,(0,0,.86))
    scene.render.filepath=str(OUT/("shorts-"+name+".png"));bpy.ops.render.render(write_still=True)
cam.data.ortho_scale=2.07;scene.render.resolution_y=960
cam.location=(0,-4,.94);aim(cam,(0,0,.94))
bpy.data.objects.remove(shoulder_before,do_unlink=True)
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/"with-stylized-a-full-body.blend"))
body_proof={
    "profile":"WITH-ANIME-A","stage":"WITH-ANIME-A-BODY-25","headStage":"WITH-ANIME-A-27",
    "qualityVariant":quality,"triangleBudget":triangle_limit,"additionalMobileDecimation":False,"originalBodyDecimationRatio":None,"newUpperBodyTopology":"shared-vertex branching torso neck and arms","upperBodyPreFusionManifold":True,"visibleNeckReductionM":.020,"originalClothDecimationRatio":None,"newShortsPattern":"continuous authored quad panels; no voxel remesh or decimation","visualApproval":False,"bodyHeightWithoutHatM":1.655,"headMeshUnchanged":False,"bodyVoxelSizeM":.0028,"bodyFocus":"face tone, eye shape, jaw, neck and shoulder silhouette, long layered hair, individual fingers and knee shape",
    "shoulderJointSpanM":.284,"hipWidthM":.238,"soleToHipM":.855,
    "bodyTriangles":body_tri,"defaultOutfitTriangles":outfit_tri,"fullTriangles":full_tri,
    "bodySeparate":True,"wearableSlots":["headwear","top","bottom","shoes","socks","neck","hand"],
    "plannedSlots":["hair","face","back"],
    "conceptTarget":"approved sporty anime design; separate charcoal jacket, white shorts, asymmetrical socks, sneakers and accessories",
    "previousBodyTriangles":55358,"previousFullTriangles":157726,
    "shortsFit":[{"name":o.name,"openingLoops":o["with_opening_loops"],"patternComponents":o["with_pattern_components"],"patternMethod":o["with_pattern_method"],"authoredHipDepthM":o["with_authored_hip_depth_m"],"previousHipDepthM":o["with_previous_hip_depth_m"],"localClearanceAdjustments":o["with_local_clearance_adjustments"],"boundedLocalFit":json.loads(o["with_b24_fit_report"]),"samples":o["with_static_sample_count"],"outsideSamples":o["with_static_outside_samples"],"minSignedGapM":o["with_static_min_signed_gap_m"],"centralCoverageSamples":o["with_center_coverage_samples"],"centralCoverageMisses":o["with_center_coverage_misses"]} for o in (shorts,basic_short)],
    "basicWearables":[{"id":"anime-a-basic-"+slot,"slot":slot,"asset":"basic-"+slot+".glb","defaultOwned":True} for slot in sorted(basic_items)],
    "basicOutfitPreview":"basic-front.png","tankPattern":{"method":"independent quad surface, shared strap edges, integrated binding","bodySurfaceCopied":False,"fitAdjustedVertices":tank_fit_adjustments,"strapTopClearance":{"samples":strap_clearance_samples,"adjustments":strap_fit_adjustments,"misses":strap_clearance_misses,"scope":"outer static vertex samples before lining"},"visualApproval":False},"basicFootwear":{"style":"black open-toe slide sandals","item":"anime-a-basic-shoes","asset":"basic-shoes.glb","sneakersPreserved":True,"toesPerFoot":5,"reviewViews":["front","side","top","three-quarter"],"visualApproval":False},"shoulderReview":{"garment":"B18 independently tailored smooth quad tank","sameCameraBeforeAfter":True,"comparisonScope":"new topology before and after localized smoothing, not old B12","angles":["front","side","back","three-quarter"],"visualApproval":False},"hairReview":{"oldScalpAndTailMeshesReused":False,"capOffViews":["front","side","back","three-quarter"],"style":"asymmetric multi-segment S-wave ponytails and layered wavy rear hair","oldStraightTailMeshesReused":False,"ponyLockCount":42,"rearLockCount":9,"rearReduction":{"previousRearLocks":25,"currentRearLocks":9,"curtainAngularSegmentsBefore":72,"curtainAngularSegmentsAfter":58,"nominalCurtainCenterEndZBeforeM":1.225,"nominalCurtainCenterEndZAfterM":1.329,"previousEndHalfWidthM":.142,"currentEndHalfWidthM":.107,"primaryPonytailUnchanged":False,"fringeUnchanged":False,"geometryDecimation":False,"visualAreaReductionMeasured":False},"flyawayCount":5,"fringeLockCount":24,"primaryFringeLocks":9,"secondaryFringeLocks":15,"fringeFaceClearanceAdjustedVertices":fringe_clearance_adjustments,"visibleTieCount":1},"shortsDetailViews":["shorts-front.png","shorts-side.png","shorts-back.png"],
    "defaultWearables":[{"id":"anime-a-default-"+slot,"slot":slot,"asset":"default-"+slot+".glb","defaultOwned":True} for slot in sorted(set(wearables)|{"headwear"})],
    "fullAsset":"with-stylized-a-full-body.glb","basicFullAsset":"with-stylized-a-basic-full.glb","headwearAsset":"default-headwear.glb","rigged":False,
    "shopImplemented":False,"animationFitVerified":False,"referenceMediaIncluded":False,
    "limitations":["static A-pose only","voxel-fused body is a fitting candidate, not deforming topology","garment clipping and actual visual resemblance not certified","concept-inspired outfit candidate; purchases and equip/unequip are future work"]
}
# Concept match is a human visual assessment. Geometry checks alone cannot
# certify likeness to a differently posed, differently lit illustration.
hair_match_review={
    "targetPercent":90,"status":"unreviewed","actualPercent":None,"reviewedBaseline":"A26 actual hair review 48471987619","baselineFindings":["round thick fringe","visible helmet-like rear boundary","left loose fall resembles second ponytail","finely split pony tips"],"newConstruction":{"continuousCrownRearSurface":True,"fringeSurfaceConforming":True,"fringeRootAndTipTaper":True,"shortSupportingNapeLayer":True,"sculptedFringeRelief":True,"directionalSatinColor":True,"rearSharedTangent":True,"leftDistributedRoots":True,"groupedTailEnds":True},"userReviewChange":"Reduce excess rear hair; retain high ponytail and side fall as primary silhouette.",
    "method":"Review actual front, side, rear and three-quarter renders against the user-approved concept; score each criterion 0 to 1, then weighted sum. Different pose, camera and lighting are confounders. No automatic claim of perceptual similarity.",
    "criteria":[
        {"name":"overall silhouette and asymmetric high ponytail / loose fall","weight":25,"score":None},
        {"name":"off-center layered fringe shape and visible eyes","weight":25,"score":None},
        {"name":"large S-wave curvature and curled ends","weight":20,"score":None},
        {"name":"length, volume and face framing proportions","weight":15,"score":None},
        {"name":"fine strands, highlights and peach-blonde color","weight":10,"score":None},
        {"name":"continuous scalp when hat is removed","weight":5,"score":None}],
    "reviewImages":["basic-fringe-detail.png","face-front.png","face-three-quarter.png","body-front.png","body-side.png","basic-hair-front.png","basic-hair-three-quarter.png","basic-hair-side.png","basic-hair-back.png"],
    "referenceImageIncluded":False,"visualApproval":False
}
assert sum(c["weight"] for c in hair_match_review["criteria"])==100
body_proof["hairMatchReview"]=hair_match_review
# Structural curve metrics are reported separately from the unreviewed visual score.
body_proof["hairCurveAudit"]={"longLockCount":len(hair_curve_audit),"locksWithLateralReversal":sum(x["lateralTurns"]>0 for x in hair_curve_audit),"authoredPaths":hair_curve_audit,"visualScore":None}
assert len(hair_curve_audit)==51,len(hair_curve_audit)
assert sum("S-wave pony hair" in x["name"] for x in hair_curve_audit)==42
assert sum("layered wavy back hair" in x["name"] for x in hair_curve_audit)==9
assert sum(x["lateralTurns"]>0 for x in hair_curve_audit if "S-wave pony hair" in x["name"])>15
(OUT/"hair-curve-audit.json").write_text(json.dumps(body_proof["hairCurveAudit"],indent=2))
(OUT/"hair-match-review.json").write_text(json.dumps(hair_match_review,indent=2))
(OUT/"body-proof.json").write_text(json.dumps(body_proof,indent=2))
(OUT/"avatar-slots.json").write_text(json.dumps({"version":1,"character":"WITH-ANIME-A","baseAsset":body_proof["fullAsset"],"slots":body_proof["wearableSlots"],"defaultItems":body_proof["defaultWearables"],"basicItems":body_proof["basicWearables"],"futureSlots":body_proof["plannedSlots"],"ownershipAndEquipImplemented":False},indent=2))
(OUT/"juni-successor-candidate.json").write_text(json.dumps({"displayName":"JUNI anime successor candidate","asset":body_proof["fullAsset"],"fallbackClothedAsset":body_proof["basicFullAsset"],"liveReplacementAllowed":False,"legacyJuniPreserved":True,"requirementsBeforeReplacement":["approved visual comparison","compatible existing 67-bone skeleton and skin weights","finger and blink control mapping","FIRESTARTER and Arrest animation retarget validation","mobile performance and garment collision review","rollback-ready administrator preview"]},indent=2))
print(json.dumps(body_proof))
