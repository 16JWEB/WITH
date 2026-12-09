"""WITH-ANIME-A-6: fitted temple hair, surface-conforming eyes and shorter face, designed from private reference observations.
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
skin=mat("warm peach cel skin",(.89,.61,.52),.9,.68)
skinlight=mat("soft cheek",(.85,.43,.38),.9,.32)
hair=[mat("peach blonde tone "+str(i),c,.9,.37) for i,c in enumerate([(.58,.33,.29),(.86,.55,.47),(.79,.47,.39),(.92,.65,.55),(.52,.27,.23)])]
ink=mat("espresso anime contour",(.065,.020,.023),.9,.12)
mouth=mat("warm rose mouth",(.45,.14,.14),.9,.20)
white=mat("warm ivory sclera",(.94,.90,.87),.9,.25)
iris=[mat("blue iris "+str(i),c,.75,.25) for i,c in enumerate([(.020,.035,.080),(.040,.095,.20),(.075,.25,.41),(.24,.48,.61)])]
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
def ringmesh(name,rings,m,n=96):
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
rings=densify(rings)
head=ringmesh("A6 shorter smooth anime face mesh",rings,skin)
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
def disk(name,cx,cz,rx,rz,depth,m,clip=None,tilt=0):
    # Conformal UV disc follows face curvature; the eyes are illustrated surface meshes.
    n=64;v=[P(cx,cz,depth)];f=[]
    # Conform each radial ring, rather than spanning the convex cheek with a fan.
    radial=10
    for i in range(1,radial+1):
        q=i/radial
        for k in range(n):
            a=2*pi*k/n;u=q*rx*cos(a);w=q*rz*sin(a)
            x=cx+u;z=cz+w+tilt*u
            if clip:z=clip(x,z)
            v.append(P(x,z,depth))
            if i==1:f.append((0,1+k,1+(k+1)%n))
            else:
                a0=1+(i-2)*n+k;b0=1+(i-2)*n+(k+1)%n
                f.append((a0,a0+n,b0+n,b0))
    return mesh(name,v,f,m)
for s in (-1,1):
    cx=s*.047;cz=1.542;w=.035;h=.0168
    def bound(x,z):
        u=max(-1,min(1,(x-cx)/w))
        mid=cz+s*.185*(x-cx)
        height=(max(0,1-u*u)**.64)*h
        height=max(0,height-.00045)
        return min(mid+height,max(mid-height*.74,z))
    n=80;v=[];f=[]
    outline=[]
    for k in range(n):
        a=2*pi*k/n;u=cos(a);x=cx+w*u
        z=cz+s*.185*(x-cx)+h*math.copysign(abs(sin(a))**1.28,sin(a))*(1 if sin(a)>=0 else .74)
        outline.append((x,z))
    v=[P(cx,cz,.0014)]
    for i in range(1,13):
        q=i/12
        for k,(x,z) in enumerate(outline):
            v.append(P(cx+(x-cx)*q,cz+(z-cz)*q,.0014))
            if i==1:f.append((0,1+k,1+(k+1)%n))
            else:
                a0=1+(i-2)*n+k;b0=1+(i-2)*n+(k+1)%n
                f.append((a0,a0+n,b0+n,b0))
    mesh("conformal almond sclera "+str(s),v,f,white)
    icx=cx-s*.0015;icz=cz+.001
    for i,(rx,rz,d) in enumerate([(.0205,.022,.0018),(.019,.020,.0021),(.017,.018,.0024)]):
        disk("layered blue iris "+str(s)+" "+str(i),icx,icz,rx,rz,d,iris[i],bound)
    disk("upper iris shadow "+str(s),icx,icz+.011,.018,.009,.0027,iris[0],bound)
    disk("lower turquoise crescent "+str(s),icx,icz-.008,.015,.006,.0030,iris[3],bound)
    disk("pupil "+str(s),icx,icz+.003,.008,.012,.0034,pupil,bound)
    disk("large eye glint "+str(s),icx-.006,icz+.009,.0039,.0041,.0038,shine,bound)
    disk("small eye glint "+str(s),icx+.006,icz-.006,.0022,.0019,.0038,shine,bound)
    # A flat tapered eyeliner ribbon rather than a cylindrical brown eyebrow-like lid.
    upper=outline[:41];vv=[];ff=[]
    for j,(x,z) in enumerate(upper):
        q=j/(len(upper)-1)
        thick=.0010+.0030*sin(pi*q)**.75+.0026*(q if s<0 else 1-q)
        vv.extend([P(x,z-.0005,.0036),P(x,z+thick,.0036)])
        if j:ff.append((2*j-2,2*j-1,2*j+1,2*j))
    mesh("tapered black upper eyeliner "+str(s),vv,ff,ink)
    stroke("thin lower lid "+str(s),[P(x,z,.0028) for x,z in outline[40:]+outline[:1]],.00065,ink)
    for j in range(3):
        x=cx+s*(.027+j*.003);z=cz+.009-j*.003
        mesh("flat pointed outer lash "+str(s)+" "+str(j),[P(x,z,.005),P(x-s*.003,z+.002,.005),P(x+s*.006,z+.006-.001*j,.005)],[(0,1,2)],ink)
    stroke("soft brow "+str(s),[P(cx+s*u,1.574+.005*sin(pi*(u+.026)/.052),.002) for u in [-.026,-.02,-.012,0,.012,.020,.026]],.0019,hair[4])
    # Cheek warmth is a subtle conformal overlay, below the eyes.
# Blend cheek color directly into the existing face surface; remove floating patches.
bm=skin.copy();bm.name="A6 face with integrated blush";head.data.materials[0]=bm
col=head.data.color_attributes.new(name="FaceTone",type="FLOAT_COLOR",domain="POINT")
for vert,c in zip(head.data.vertices,col.data):
    x,y,z=vert.co
    g=math.exp(-((abs(x)-.065)/.018)**2-((z-1.508)/.009)**2)*max(0,min(1,(-y-.015)/.035))
    c.color=(.89+.02*g,.61-.11*g,.52-.09*g,1)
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
    pts=interpolate_bezier(*[Vector(p) for p in controls],24)
    v=[];f=[];n=12
    for j,p in enumerate(pts):
        t=j/(len(pts)-1)
        tang=(pts[min(j+1,len(pts)-1)]-pts[max(j-1,0)]).normalized()
        front=Vector((0,-1,0));side=tang.cross(front)
        if side.length<.01:side=tang.cross(Vector((1,0,0)))
        side.normalize();normal=side.cross(tang).normalized()
        k=max(.025,(.70+.43*sin(pi*t))*(1-t)**.55)
        if flat:k*=.84+.16*sin(pi*t)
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
    return obj
# Rounded underlying bob only, visible at back/edges; the front is sculpted locks.
back=uvball("rounded peach bob back",(0,.047,1.562),(.107,.068,.100),hair[1])
# A fitted continuous temple mantle bridges the cap and bob, covering bare
# side scalp without placing geometry across the central eye area.
for sign in (-1,1):
    vv=[];ff=[];nu=32;nv=32
    for i in range(nv+1):
        q=i/nv
        for j in range(nu+1):
            u=j/nu
            a=.86+1.76*u
            z=1.625*(1-q)+(1.470+.014*sin(pi*u))*q
            rx,ry,cy,p=profile(z)
            off=.008+.005*sin(pi*q)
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
fringe=[(-.096,-.068,1.532,-.071,.018),(-.076,-.080,1.560,-.080,.016),
(-.051,-.088,1.566,-.069,.020),(-.021,-.094,1.552,-.045,.021),
(.014,-.094,1.546,-.017,.023),(.041,-.091,1.555,.013,.019),
(.067,-.079,1.558,.042,.017),(.091,-.063,1.543,.070,.016)]
for j,(x,y,z,rootx,w) in enumerate(fringe):
    root=(rootx,-.074+abs(rootx)*.10,1.626)
    b=(rootx-.004,-.094+abs(rootx)*.10,1.600)
    c=(x-.014,-.092+abs(x)*.08,z+.018)
    lock("A6 flowing asymmetrical fringe "+str(j),[root,b,c,(x,y,z)],w,.005,hair[[1,2,1,3,1,2,1,3][j]],flat=True)
# Offset side ponytail from reference summer outfit.
uvball("side pony tie",(.100,.046,1.579),(.008,.009,.011),hair[0])
for j in range(8):
    q=j/7
    lock("side pony lock "+str(j),[(.100,.046,1.579),(.129+.020*q,.063,1.591-.008*q),(.141+.019*q,.054,1.517),(.096+.025*q,.019+.014*q,1.444+.021*q)],.014,.007,hair[[1,2,1,3,2,1,2,0][j]],flat=True)
# Cap dome made of rings and a shallow projecting curved visor.
caprings=[(1.612,.122,.108,.015,1),(1.638,.130,.112,.017,1),(1.660,.122,.107,.020,1),
(1.683,.103,.090,.023,1),(1.704,.069,.060,.025,1),(1.711,.003,.003,.025,1)]
ringmesh("charcoal bunny cap crown",densify(caprings,5),hat)
ringmesh("cap stitched band",[(1.612,.123,.109,.015,1),(1.620,.126,.110,.015,1)],hatband)
v=[];f=[]
for j in range(5):
    t=j/4
    for i in range(41):
        a=-1.21+2.42*i/40
        x=(.115+.018*t)*sin(a);y=.012-(.105+.044*t)*cos(a)
        z=1.618-.010*t+.006*abs(sin(a))
        v.append((x,y,z))
        if j and i:
            k=j*41+i;f.append((k-42,k-41,k,k-1))
visor=mesh("curved cap visor",v,f,hat)
mod=visor.modifiers.new("visor thickness","SOLIDIFY");mod.thickness=.004
bpy.context.view_layer.objects.active=visor;visor.select_set(True);bpy.ops.object.modifier_apply(modifier=mod.name)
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
proof={"profile":"WITH-ANIME-A","stage":"WITH-ANIME-A-6","visualApproval":False,"originalProceduralGeometry":True,"previousHeadReused":False,"referenceMediaIncluded":False,"eyeStyle":"conformal almond blue iris layers","hairStyle":"fitted temple mantle, flowing diagonal bangs and layered bob","renderExposure":-.9,"referenceFitChanges":["shorter lower face and raised smile","subdivided conformal sclera and iris meshes","integrated vertex-color cheek blush","continuous side scalp hair shell","diagonal fringe with buried roots","outward normals for closed hair locks","softer fill light and warmer skin"],"accessory":"charcoal rabbit-ear cap and bear charm","meshObjects":len(meshes),"triangles":sum(sum(len(p.vertices)-2 for p in o.data.polygons) for o in meshes),"rigged":False,"body":False,"limitations":["static head only; illustrative eyes not yet blink-ready; hair/cap intersections and reference resemblance require actual image review; no game deployment"]}
(OUT/"style-proof.json").write_text(json.dumps(proof,indent=2))
(OUT/"manifest.json").write_text(json.dumps(proof,indent=2))
print(json.dumps(proof))
