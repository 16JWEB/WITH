"""Stylized backdancer A: independent CC0-based anime-style head candidate.
No old JUNI geometry or fabricated face primitives. Blender background only.
This is a base sculpt, NOT approved facial appearance, rig or final hairstyle.
"""
import bpy
import hashlib
import json
import math
import os
from pathlib import Path
from urllib.request import urlopen
from mathutils import Vector

REV = "a8bc2d54ff0ac92e78ff71431b1023eda42bf482"
ROOT = "https://raw.githubusercontent.com/makehumancommunity/makehuman/" + REV + "/"
SOURCES = {
    "makehuman/data/3dobjs/base.obj": "d26635e9326e3cca30778fd7b9c00062b03cce09",
    "makehuman/data/targets/macrodetails/asian-female-young.target": "f862c96add11c31ab1ca75c69e1c67ae5e0e3d5f",
    "LICENSE.ASSETS.md": "f3ede1fc3318f8d794e2cb51924186c62f02f71a",
}
OUT = Path(os.environ.get("WITH_STYLIZED_OUTPUT", "artifacts/stylized-backdancer-a")).resolve()
OUT.mkdir(parents=True, exist_ok=True)

def acquire(path, sha):
    with urlopen(ROOT + path, timeout=60) as response:
        data = response.read()
    blob = hashlib.sha1(("blob %d\0" % len(data)).encode() + data).hexdigest()
    if blob != sha:
        raise ValueError("Source blob mismatch: " + path)
    return data.decode("utf-8")

raw, target, license_text = [acquire(p, s) for p, s in SOURCES.items()]
(OUT / "LICENSE.ASSETS.md").write_text(license_text, encoding="utf-8")
verts, uv, body_faces = [], [], []
group = ""
eye_groups = {name: [] for name in ('helper-l-eye','helper-r-eye','joint-l-eye','joint-r-eye')}
for line in raw.splitlines():
    parts = line.split()
    if not parts:
        continue
    if parts[0] == "v":
        verts.append(list(map(float, parts[1:4])))
    elif parts[0] == "vt":
        uv.append(tuple(map(float, parts[1:3])))
    elif parts[0] == "g":
        group = parts[1]
    elif parts[0] == "f" and group == "body":
        body_faces.append([tuple(int(k)-1 for k in p.split("/")[:2]) for p in parts[1:]])
    elif parts[0] == "f" and group in eye_groups:
        eye_groups[group].append([tuple(int(k)-1 for k in p.split("/")[:2]) for p in parts[1:]])
assert len(verts) == 19158 and len(body_faces) == 13378
morphed = 0
for line in target.splitlines():
    parts = line.split()
    if not parts or parts[0].startswith("#"):
        continue
    i, *delta = parts
    i = int(i)
    assert 0 <= i < len(verts) and len(delta) == 3
    for k in range(3):
        verts[i][k] += float(delta[k])
    morphed += 1
assert morphed > 10000
used = {i for f in body_faces for i, _ in f}
bottom = min(verts[i][1] for i in used)
top = max(verts[i][1] for i in used)
scale = 1.67 / (top-bottom)
def position(i):
    x,y,z = verts[i]
    return (x*scale, -z*scale, (y-bottom)*scale)


# Dimensions and feature centers are measured from the morphed CC0 source,
# not guessed from the old JUNI geometry. All units are metres.
def smooth(a,b,x):
    t=max(0.0,min(1.0,(x-a)/(b-a)))
    return t*t*(3-2*t)
def bell(v,c,w):
    return math.exp(-((v-c)/w)**2)
def center(faces):
    ids={i for f in faces for i,_ in f}
    points=[Vector(position(i)) for i in ids]
    return sum(points,Vector((0,0,0)))/len(points)
eye_centers={s:center(eye_groups["joint-"+s+"-eye"]) for s in ("l","r")}
eye_x=abs(eye_centers["l"].x)
eye_z=eye_centers["l"].z
assert .025<eye_x<.040 and 1.54<eye_z<1.58
def sculpt_2i2(p):
    x,y,z=p
    ax=abs(x)
    front=1-smooth(-.115,-.075,y)
    jaw=bell(z,1.474,.026)*smooth(.016,.052,ax)
    dx=-x*.070*jaw*front
    # Larger but natural almond eye opening. Keep globe centers unchanged.
    eye=bell(ax,eye_x,.015)*bell(z,eye_z,.012)*front
    dz=(z-eye_z)*.25*eye + .0007*eye*max(-1,min(1,(ax-eye_x)/.011))
    dx+=math.copysign(1,x)*(ax-eye_x)*.075*eye
    # Subtle bridge, tip, lip contour and cheek definition, localized to front.
    bridge=bell(x,0,.010)*bell(z,1.543,.026)
    tip=bell(x,0,.012)*bell(z,1.523,.009)
    alar=bell(ax,.014,.006)*bell(z,1.515,.008)
    lip=bell(x,0,.025)*(bell(z,1.497,.005)+.7*bell(z,1.481,.006))
    cheek=bell(ax,.045,.017)*bell(z,1.534,.020)
    chin=bell(x,0,.020)*bell(z,1.462,.012)
    dy=front*(-.0035*bridge-.0015*tip+.0011*alar-.0018*lip-.0017*cheek+.0011*chin)
    dx-=x*.025*bell(z,1.515,.013)*bell(x,0,.021)*front
    # Only the outer ear contour is tucked slightly, never replaced.
    ear=smooth(.070,.086,ax)*bell(z,1.546,.037)
    dx-=x*.035*ear
    return (x+dx,y+dy,z+dz)
# 2I-3: secondary sculpt on the 2I-2 topology, smooth bilateral fields.
# Eye helpers and neck/body are preserved.
def sculpt(p):
    bx,by,bz=sculpt_2i2(p)
    x,y,z=p
    ax=abs(x)
    anterior=1-smooth(-.115,-.069,y)
    cheek_side=1-smooth(-.090,-.042,y)
    jaw=bell(z,1.481,.026)*smooth(.019,.059,ax)*cheek_side
    lower=bell(z,1.465,.018)*smooth(.012,.045,ax)*anterior
    dx=-x*(.103*jaw+.060*lower)
    chin=bell(x,0,.022)*bell(z,1.463,.012)*anterior
    dz=.0018*chin+.0010*bell(z,1.490,.019)*anterior*bell(x,0,.047)
    dy=-.0012*chin
    cheek=bell(ax,.046,.018)*bell(z,1.529,.020)*anterior
    hollow=bell(ax,.042,.017)*bell(z,1.499,.017)*anterior
    dy+=-.0022*cheek-.0010*hollow
    bridge=bell(x,0,.009)*bell(z,1.542,.017)*anterior
    tip=bell(x,0,.010)*bell(z,1.523,.0075)*anterior
    alar=bell(ax,.013,.006)*bell(z,1.516,.007)*anterior
    dz+=.0014*tip+.0011*alar
    dy+=-.0011*bridge-.0007*tip+.0005*alar
    dx-=x*.055*alar
    upper=bell(x,0,.021)*bell(z,1.495,.004)*anterior
    lower_lip=bell(x,0,.021)*bell(z,1.483,.005)*anterior
    corner=bell(ax,.021,.005)*bell(z,1.490,.007)*anterior
    dy+=.00125*upper+.00085*lower_lip
    dz+=.00165*corner+.0005*upper-.0002*lower_lip
    eye_outer=bell(ax,eye_x+.011,.0045)*bell(z,eye_z,.007)*anterior
    dz+=.00060*eye_outer
    fade=smooth(1.40,1.445,z)
    return (bx+dx*fade,by+dy*fade,bz+dz*fade)

original_position=position
region_bounds={
    "jaw":(1.450,1.505,.020,.075),
    "midface":(1.505,1.545,.025,.065),
    "nose":(1.510,1.550,0,.018),
    "mouth":(1.477,1.502,0,.025),
    "outerEye":(eye_z-.010,eye_z+.010,eye_x+.005,eye_x+.018)
}
regional={k:[] for k in region_bounds}
delta=[]
for i in sorted(used):
    p=original_position(i)
    a=Vector(sculpt_2i2(p)); b=Vector(sculpt(p))
    d=(b-a).length
    if p[2]>=1.40:
        delta.append(d)
        for name,(lo,hi,xlo,xhi) in region_bounds.items():
            if lo<=p[2]<=hi and xlo<=abs(p[0])<=xhi and p[1]<-.075:
                regional[name].append(d)
    else:
        assert d<.00005, ("body changed",i,d)
assert delta and max(delta)<.007, max(delta)
sculpt_proof={"baseline":"2I-2 de86edc","method":"original source vertices; Euclidean displacement before subdivision",
              "maxMm":max(delta)*1000,"changedHeadVertices":sum(d>.00005 for d in delta),
              "regions":{k:{"samples":len(v),"maxMm":max(v,default=0)*1000} for k,v in regional.items()},
              "visualApproval":False}
(OUT/"face-sculpt-proof.json").write_text(json.dumps(sculpt_proof,indent=2))
assert all(r["samples"]>0 and r["maxMm"]>.05 for r in sculpt_proof["regions"].values()), sculpt_proof
def position(i):
    p=original_position(i)
    return sculpt(p) if i in used else p

bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)
def mesh_from_faces(name, faces):
    ids = sorted({i for f in faces for i,_ in f})
    remap = {i:j for j,i in enumerate(ids)}
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([position(i) for i in ids], [], [[remap[i] for i,_ in f] for f in faces])
    if mesh.validate(verbose=True):
        raise ValueError("Invalid source topology")
    mesh.update()
    layer = mesh.uv_layers.new(name="Source UV")
    for poly, face in zip(mesh.polygons, faces):
        poly.use_smooth = True
        for loop, (_, tex) in zip(poly.loop_indices, face):
            layer.data[loop].uv = uv[tex]
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return obj

skin = bpy.data.materials.new("JUNI V3 provisional skin PBR")
skin.use_nodes = True
p = skin.node_tree.nodes.get("Principled BSDF")
p.inputs["Base Color"].default_value = (.48,.29,.21,1)
p.inputs["Roughness"].default_value = .56
p.inputs["Subsurface Weight"].default_value = .07
skin.diffuse_color = (.48,.29,.21,1)

body = mesh_from_faces("JUNI V3 CC0 body source", body_faces)
body.data.materials.append(skin)
# Preserve the complete base in the .blend, but only the neck/head is rendered/exported.
# The open lower boundary is a deliberate preview crop, not a finished neck seam.
head_faces = [f for f in body_faces if all(position(i)[2] >= 1.40 for i,_ in f)]
assert len(head_faces) > 1000
head = mesh_from_faces("JUNI V3 2I head and neck", head_faces)
head.data.materials.append(skin)
body.hide_render = True
body.hide_set(True)

# Anatomically positioned source eye geometry, not a floating primitive.
# Subdivide only the original eye helpers; bake iris and pupil into vertex colors
# so the actual GLB retains their appearance without custom browser shaders.
def rgba(rgb):
    return (*rgb,1.0)
def mix(a,b,t):
    return tuple(a[i]*(1-t)+b[i]*t for i in range(3))
def make_eye(side):
    obj=mesh_from_faces("JUNI V3 source eye "+side,eye_groups["helper-"+side+"-eye"])
    bpy.context.view_layer.objects.active=obj
    mod=obj.modifiers.new("Refine original eyeball surface","SUBSURF")
    mod.levels=2
    bpy.ops.object.modifier_apply(modifier=mod.name)
    # A small anterior adjustment compensates for subdivision shrinkage.
    for v in obj.data.vertices:
        v.co.y-=.0008
    ctr=eye_centers[side]
    colors=obj.data.color_attributes.new(name="EyeColor",type="FLOAT_COLOR",domain="POINT")
    obj.data.color_attributes.active_color=colors
    for v in obj.data.vertices:
        x,y,z=v.co
        radius=math.hypot(x-ctr.x,z-ctr.z)
        color=(.78,.73,.69)
        if y<ctr.y-.007:
            t=math.atan2(z-ctr.z,x-ctr.x)
            r=radius/.0068
            iris=mix((.30,.16,.13),(.046,.019,.025),smooth(.73,1.0,r))
            fiber=.87+.13*math.sin(t*31+radius*1600)
            iris=tuple(k*fiber for k in iris)
            color=mix(iris,color,smooth(.94,1.10,r))
            color=mix((.009,.006,.005),color,smooth(.40,.50,r))
        colors.data[v.index].color=rgba(color)
    mat=bpy.data.materials.new("JUNI V3 iris-sclera "+side)
    mat.use_nodes=True
    nodes=mat.node_tree.nodes
    shader=nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value=.23
    shader.inputs["IOR"].default_value=1.38
    vc=nodes.new("ShaderNodeVertexColor")
    vc.layer_name="EyeColor"
    mat.node_tree.links.new(vc.outputs["Color"],shader.inputs["Base Color"])
    obj.data.materials.append(mat)
    return obj
eyes=[make_eye(s) for s in ("l","r")]
# Smooth the head for a close-up without changing the preserved source topology.
sub=head.modifiers.new("Close-up surface refinement","SUBSURF")
sub.levels=1
sub.render_levels=1


# Quantify eye exposure on evaluated surfaces, rather than using draw calls as
# an anatomical validation. Skin/eye contact around the lid is intentional;
# this front-projection gate cannot certify absence of every 3D intersection.
from mathutils.bvhtree import BVHTree
deps=bpy.context.evaluated_depsgraph_get()
skin_bvh=BVHTree.FromObject(head,deps)
eye_report={}
for side,obj in zip(("l","r"),eyes):
    tree=BVHTree.FromObject(obj,deps)
    ctr=eye_centers[side]
    visible=[]
    outside=0
    for i in range(121):
        for j in range(101):
            x=ctr.x-.018+i*.0003
            z=ctr.z-.015+j*.0003
            origin=Vector((x,-.30,z))
            direction=Vector((0,1,0))
            hit,_,_,d=tree.ray_cast(origin,direction,.50)
            if hit is None:
                continue
            skin_hit,_,_,sd=skin_bvh.ray_cast(origin,direction,.50)
            if skin_hit is None or d+.00005<sd:
                visible.append((x,z))
                if skin_hit is None:
                    outside+=1
    assert visible, "No visible eyeball: "+side
    width=max(x for x,z in visible)-min(x for x,z in visible)
    height=max(z for x,z in visible)-min(z for x,z in visible)
    eye_report[side]={"widthMm":round(width*1000,3),"heightMm":round(height*1000,3),
                      "visibleSamples":len(visible),"outsideSkinProjection":outside}
    assert .017<=width<=.027 and .006<=height<=.013, eye_report
    assert outside==0, eye_report
assert abs(eye_report["l"]["widthMm"]-eye_report["r"]["widthMm"])<=.6,eye_report
assert abs(eye_report["l"]["heightMm"]-eye_report["r"]["heightMm"])<=.6,eye_report
(OUT/"eye-fit-proof.json").write_text(json.dumps({"method":"front orthographic depth rays, 0.3 mm grid","baselineWidthMm":21.9,"baselineHeightMm":8.7,"eyes":eye_report,"full3DIntersectionCertified":False},indent=2),encoding="utf-8")
print("Eye fit:",json.dumps(eye_report))


# 2H: cosmetics on the validated 2G-2 anatomy; do not move a single
# anatomical vertex. All shader colors are linear RGB, exported via COLOR_0.
import random
rng=random.Random(7219)
bpy.context.view_layer.objects.active=head
bpy.ops.object.modifier_apply(modifier=sub.name)
skin.name="JUNI V3 2H skin PBR"
shader=skin.node_tree.nodes.get("Principled BSDF")
shader.inputs["Roughness"].default_value=.48
shader.inputs["Subsurface Weight"].default_value=.045
shader.inputs["Specular IOR Level"].default_value=.30
shader.inputs["Metallic"].default_value=0
base=(.82,.59,.53)
skin.diffuse_color=rgba(base)
colors=head.data.color_attributes.new(name="SkinMakeup",type="FLOAT_COLOR",domain="POINT")
head.data.color_attributes.active_color=colors
for v in head.data.vertices:
    x,y,z=v.co
    ax=abs(x)
    face=1-smooth(-.124,-.092,y)
    blush=bell(ax,.047,.019)*bell(z,1.531,.020)*face
    eyeshadow=bell(ax,eye_x,.017)*bell(z,eye_z+.007,.008)*face
    tear=bell(ax,eye_x,.014)*bell(z,eye_z-.006,.004)*face
    nose=bell(x,0,.011)*bell(z,1.523,.014)*face
    lip_width=max(0.,1-(ax/.024)**2)
    # Narrow, softly feathered lip color, respecting original mouth topology.
    top_lip=bell(z,1.495+.0018*bell(ax,.008,.005),.0048)
    bottom_lip=bell(z,1.483,.0062)
    lip=max(top_lip,bottom_lip)*smooth(0,.38,lip_width)*(1-smooth(-.147,-.131,y))
    c=mix(base,(.64,.34,.35),.22*blush)
    c=mix(c,(.43,.26,.25),.20*eyeshadow)
    c=mix(c,(.72,.48,.39),.12*tear)
    c=mix(c,(.68,.39,.30),.12*nose)
    c=mix(c,(.56,.25,.29),.70*lip)
    # Soft underlying brow pigment unifies the individually groomed strands.
    bt=(ax-.014)/.037
    if 0<bt<1:
        bz=eye_z+.014+.0038*math.sin(math.pi*bt)-.0015*bt+.0012
        brow_mask=bell(z,bz,.0017)*smooth(0,.14,bt)*(1-smooth(.78,1,bt))*face
        c=mix(c,(.10,.055,.035),.34*brow_mask)
    grain=.994+.006*math.sin(x*2100+z*2300)*math.sin(y*1900-z*1300)
    colors.data[v.index].color=rgba(tuple(a*grain for a in c))
vc=skin.node_tree.nodes.new("ShaderNodeVertexColor")
vc.layer_name="SkinMakeup"
skin.node_tree.links.new(vc.outputs["Color"],shader.inputs["Base Color"])

# Groomed tapered brow/lash ribbons follow the actual skin ray intersection,
# never a guessed flat face plane. Each strand has a small 3D curved profile.
bpy.context.view_layer.update()
deps=bpy.context.evaluated_depsgraph_get()
skin_bvh=BVHTree.FromObject(head,deps)
direction=Vector((0,1,0))
def surface(x,z):
    hit,normal,_,_=skin_bvh.ray_cast(Vector((x,-.30,z)),direction,.50)
    return hit,normal
def hair_material(name,color):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    q=m.node_tree.nodes.get("Principled BSDF")
    q.inputs["Base Color"].default_value=rgba(color)
    q.inputs["Roughness"].default_value=.70
    m.diffuse_color=rgba(color)
    m.use_backface_culling=False
    return m
brow_mat=hair_material("JUNI V3 espresso brow",(.027,.014,.009))
lash_mat=hair_material("JUNI V3 dark lash",(.012,.008,.006))
def ribbons(name,strands,material):
    pp,ff=[],[]
    for points,width in strands:
        start=len(pp)
        for j,p in enumerate(points):
            t=j/(len(points)-1)
            tangent=points[min(j+1,len(points)-1)]-points[max(0,j-1)]
            side=tangent.cross(Vector((0,-1,0)))
            if side.length<1e-8:
                side=Vector((1,0,0))
            side.normalize()
            w=width*max(.08,1-t)**.7
            pp.extend([tuple(p-side*w),tuple(p+side*w)])
            if j:
                a=start+2*(j-1)
                ff.append((a,a+1,a+3,a+2))
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(pp,[],ff)
    mesh.update()
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(material)
    return obj
cosmetics=[]
groom={}
for s,eye_obj in zip(("l","r"),eyes):
    sign=1 if eye_centers[s].x>0 else -1
    ctr=eye_centers[s]
    brow=[]
    for i in range(176):
        t=i/175
        ax=.014+.037*t
        z=eye_z+.014+.0038*math.sin(math.pi*t)-.0015*t+rng.uniform(-.00135,.00135)
        length=.0039*(1-.54*t)+rng.uniform(0,.00065)
        pts=[]
        for j in range(5):
            q=j/4
            px=sign*(ax+length*q*(.36+.55*t))
            pz=z+length*q*(.90-.65*t)
            p,n=surface(px,pz)
            if p is not None:
                pts.append(p+n*.00023)
        if len(pts)==5:
            brow.append((pts,.000105))
    eye_tree=BVHTree.FromObject(eye_obj,deps)
    lash=[]
    liner=[]
    for i in range(42):
        t=(i+1)/43
        x=ctr.x+sign*(-.0104+.0208*t)
        visible=[]
        for j in range(70):
            z=eye_z-.006+j*.0002
            origin=Vector((x,-.30,z))
            eh,_,_,ed=eye_tree.ray_cast(origin,direction,.50)
            sh,_,_,sd=skin_bvh.ray_cast(origin,direction,.50)
            if eh is not None and sh is not None and ed+.00005<sd:
                visible.append(z)
        if not visible:
            continue
        z=max(visible)+.00035
        p,n=surface(x,z)
        if p is None:
            continue
        root=p+n*.00023
        liner.append(root)
        length=.0027+.0018*t+.00045*math.sin(math.pi*t)
        points=[root+Vector((sign*.0018*t*q,-length*(.73*q-.23*q*q),length*(.35*q+.65*q*q))) for q in (0,.25,.5,.75,1)]
        lash.append((points,.000095))
    assert len(brow)>=150 and len(lash)>=30,(s,len(brow),len(lash))
    # Continuous thin upper liner follows the sampled eyelid. Break it at
    # any missing samples rather than bridging across unsupported geometry.
    liner_segments=[]
    for a,b in zip(liner,liner[1:]):
        if (b-a).length<.0015:
            liner_segments.append(([a,b],.00022))
    assert len(liner_segments)>=25,(s,len(liner_segments))
    cosmetics.extend([ribbons("JUNI V3 brow "+s,brow,brow_mat),ribbons("JUNI V3 lashes "+s,lash,lash_mat),ribbons("JUNI V3 liner "+s,liner_segments,lash_mat)])
    groom[s]={"browStrands":len(brow),"lashStrands":len(lash),"linerSegments":len(liner_segments)}
(OUT/"makeup-proof.json").write_text(json.dumps({"skinVertexColors":len(colors.data),"groom":groom,"geometryChanged":False,"visualApproval":False},indent=2),encoding="utf-8")


# Stage 2I: original procedural strand atlas + fitted scalp + UV hair cards.
# The head remains the approved technical 2H-2 source. No old hair geometry.
import numpy as np
from mathutils.geometry import interpolate_bezier
hair_rng=random.Random(4311)
W,H=512,1024
u=np.linspace(0,1,W,dtype=np.float32)[None,:]
v=np.linspace(0,1,H,dtype=np.float32)[:,None]
atlas=np.zeros((H,W,4),dtype=np.float32)
coverage=np.zeros((H,W),dtype=np.float32)
tone=np.zeros((H,W),dtype=np.float32)
for i in range(96):
    pos=(i+.5)/96+hair_rng.uniform(-.004,.004)
    wav=.0035*np.sin(v*7.5+hair_rng.uniform(0,6.28))
    w=hair_rng.uniform(.0024,.0050)
    mask=np.exp(-((u-pos-wav)/w)**2)
    end=hair_rng.uniform(.80,1.12)
    mask*=np.clip((end-v)*16,0,1)
    coverage=np.maximum(coverage,mask)
    tone+=mask*hair_rng.uniform(.025,.10)
edge=np.clip(np.minimum(u,1-u)*18,0,1)
tip=np.clip((1-v)*13,0,1)
atlas[:,:,3]=np.clip(coverage*2.25,0,1)*edge*tip
shade=np.clip(.075+tone*.95+.030*np.sin(v*4+u*19)**2,0,1)
atlas[:,:,0]=np.clip(.48+shade*.90,0,1)
atlas[:,:,1]=np.clip(.25+shade*.62,0,1)
atlas[:,:,2]=np.clip(.20+shade*.58,0,1)
# numpy row zero is the UV bottom/root, not the file's top.
tex=bpy.data.images.new("JUNI original espresso strand atlas",width=W,height=H,alpha=True)
tex.pixels.foreach_set(atlas.ravel())
tex.update()
tex.filepath_raw=str(OUT/"juni-original-hair-atlas.png")
tex.file_format="PNG"
tex.save()
tex.pack()
hairmat=hair_material("JUNI V3 strand alpha PBR",(.036,.021,.014))
hairmat.blend_method="HASHED"
hairmat.shadow_method="HASHED"
shader=hairmat.node_tree.nodes.get("Principled BSDF")
shader.inputs["Roughness"].default_value=.68
shader.inputs["Specular IOR Level"].default_value=.19
shader.inputs["Anisotropic IOR Level" if "Anisotropic IOR Level" in shader.inputs else "Anisotropic"].default_value=.28
image=hairmat.node_tree.nodes.new("ShaderNodeTexImage")
image.image=tex
hairmat.node_tree.links.new(image.outputs["Color"],shader.inputs["Base Color"])
hairmat.node_tree.links.new(image.outputs["Alpha"],shader.inputs["Alpha"])
capmat=hair_material("JUNI V3 scalp espresso",(.018,.010,.007))
capmat.node_tree.nodes.get("Principled BSDF").inputs["Specular IOR Level"].default_value=.18
# Locate scalp by casting inwards along actual head normals from a measured
# cranial center. At the front, stop above eyebrows; behind, cover the nape.
cranial=Vector((0,-.050,1.580))
def skull(theta,phi,offset=.002):
    d=Vector((math.sin(phi)*math.sin(theta),-math.sin(phi)*math.cos(theta),math.cos(phi)))
    p,n,_,_=skin_bvh.ray_cast(cranial+d*.40,-d,.40)
    if p is None:
        raise RuntimeError("Missing scalp ray: "+str((theta,phi)))
    return p+d*offset
def edge_phi(t):
    front=max(0,math.cos(t))
    back=max(0,-math.cos(t))
    # Retreat the opaque front boundary; fringe cards supply the feathered edge.
    taper=front**3
    detail=(.016*math.sin(t*17)+.011*math.cos(t*29))*taper
    return 1.57-.42*front+.64*back+.035*math.cos(t*4)-.045*math.cos(t*2)+.045*front*math.cos(t*3)+.025*math.sin(t*2)**2-.115*taper+detail
def create_hair_mesh(name,pp,ff,uvs,mat):
    m=bpy.data.meshes.new(name)
    m.from_pydata(pp,[],ff)
    m.update()
    layer=m.uv_layers.new(name="Hair UV")
    for p in m.polygons:
        p.use_smooth=True
        for loop_id in p.loop_indices:
            layer.data[loop_id].uv=uvs[m.loops[loop_id].vertex_index]
    o=bpy.data.objects.new(name,m)
    bpy.context.collection.objects.link(o)
    o.data.materials.append(mat)
    return o
pp,ff,uvs=[],[],[]
N,R=96,26
for j in range(R+1):
    for i in range(N+1):
        t=2*math.pi*i/N
        phi=.003+(edge_phi(t)-.003)*j/R
        p=skull(t,phi,.0022+.0008*math.sin(phi)+.00065*math.cos(t*16)*math.sin(phi)**2+.0014*math.sin(phi)**2*(.5+.5*math.sin(t*9+phi*3)))
        pp.append(tuple(p));uvs.append((i/N,j/R))
        if j<R and i<N:
            a=j*(N+1)+i
            ff.append((a,a+N+1,a+N+2,a+1))
hair_objects=[create_hair_mesh("JUNI V3 fitted scalp",pp,ff,uvs,capmat)]
cap=hair_objects[0]
# Texture is the sole scalp albedo. Do not export an unused dark COLOR_0.
# Bake an opaque, high-resolution directional root texture. Unlike sparse
# vertex colors, its fine strands survive GLB export at close-up.
CW,CH=1024,512
cu=np.arange(CW,dtype=np.float32)[None,:]/CW
cv=np.linspace(0,1,CH,dtype=np.float32)[:,None]
phase=2*np.pi*(cu*126+.11*np.sin(cv*5+cu*2*np.pi*4))
fine=.5+.5*np.sin(phase)
bundles=.5+.5*np.sin(2*np.pi*(cu*17+.12*np.sin(cv*4)))
root_value=.73+.27*fine+.35*bundles
# Fade root color variation near the polar UV singularity.
root_value=1+(root_value-1)*np.clip(cv*5,0,1)
root_pixels=np.ones((CH,CW,4),dtype=np.float32)
for channel,color in enumerate((.59,.34,.28)):
    root_pixels[:,:,channel]=color*root_value
root_atlas=bpy.data.images.new("JUNI opaque directional root texture",width=CW,height=CH,alpha=False)
root_atlas.pixels.foreach_set(root_pixels.ravel())
root_atlas.update()
root_atlas.filepath_raw=str(OUT/"juni-root-strands.png")
root_atlas.file_format="PNG"
root_atlas.save()
root_atlas.pack()
root_node=capmat.node_tree.nodes.new("ShaderNodeTexImage")
root_node.image=root_atlas
cap_shader=capmat.node_tree.nodes.get("Principled BSDF")
capmat.node_tree.links.new(root_node.outputs["Color"],cap_shader.inputs["Base Color"])
cap_shader.inputs["Roughness"].default_value=.64
cap_shader.inputs["Specular IOR Level"].default_value=.23
tiemat=hair_material("JUNI V3 matte hair tie",(.012,.008,.006))
outward=sum(p.normal.dot(p.center-cranial)>0 for p in cap.data.polygons)
assert outward/len(cap.data.polygons)>.95, ("scalp winding",outward)
def clearance(p, margin=.0018):
    hit,n,_,_=skin_bvh.find_nearest(p)
    if hit is not None and (p-hit).dot(n)<margin:
        return hit+n*margin
    return p

def card_mesh(name,paths,protect=False,twist=0.0):
    pp,ff,uvs=[],[],[]
    for idx,(pts,width) in enumerate(paths):
        a=len(pp)
        for j,p in enumerate(pts):
            t=j/(len(pts)-1)
            tangent=pts[min(j+1,len(pts)-1)]-pts[max(0,j-1)]
            radial=p-cranial
            side=tangent.cross(radial)
            if side.length<1e-6:
                side=tangent.cross(Vector((0,1,0)))
            if side.length<1e-6:
                side=Vector((1,0,0))
            side.normalize()
            if twist and tangent.length>1e-6:
                from mathutils import Quaternion
                side=Quaternion(tangent.normalized(),twist*math.sin(idx*2.399963+t*1.4))@side
            w=width*(.64+.50*math.sin(math.pi*t))*max(.055,(1-t)**.37)
            for k in range(3):
                s=k-1
                q=p+side*w*s
                # A crowned cross-section makes the ribbon less flat.
                if k==1 and radial.length>1e-6:
                    q+=radial.normalized()*w*.12
                if protect: q=clearance(q)
                pp.append(tuple(q));uvs.append((k/2,t))
            if j:
                for k in range(2):
                    i=a+(j-1)*3+k
                    ff.append((i,i+1,i+4,i+3))
    return create_hair_mesh(name,pp,ff,uvs,hairmat)
def bez(a,b,c,d,n=17):
    return list(interpolate_bezier(Vector(a),Vector(b),Vector(c),Vector(d),n))
# Crown meridians traverse the actual top rather than orbiting below it.
crown=[]
for i in range(144):
    lat=-1.14+2.28*(i+.5)/144
    pts=[]
    for j in range(21):
        q=j/20
        a=(1.12+.22*abs(lat))*(1-q)-1.87*q
        l=lat*(.96+.07*math.sin(math.pi*q))*(1-.35*smooth(.55,1,q))
        d=Vector((math.sin(l),-math.cos(l)*math.sin(a),math.cos(l)*math.cos(a)))
        theta=math.atan2(d.x,-d.y)
        phi=math.acos(max(-1,min(1,d.z)))
        phi=min(phi,edge_phi(theta)-.025)
        pts.append(skull(theta,max(.002,phi),.0048+.0022*math.sin(math.pi*q)+.0011*(.5+.5*math.sin(i*1.71+q*5))+hair_rng.uniform(0,.0005)))
    crown.append((pts,.0035+hair_rng.uniform(0,.0030)))
# Reallocate existing crown-card budget: 112 meridians plus 32 side-swept locks.
# The temple locks follow the scalp toward the ponytail instead of cutting
# across the ear as a hard opaque band. Paths use the same fitted surface.
crown=crown[:0]+[crown[round(i*143/111)] for i in range(112)]
for sign in (-1,1):
    for i in range(16):
        q=i/15
        pts=[]
        for j in range(21):
            t=j/20
            theta=sign*((.62+.83*q)*(1-t)+(math.pi-.08-.32*q)*t)
            phi0=edge_phi(sign*(.62+.83*q))-.015
            phi=phi0*(1-t)+(1.10+.17*q)*t-.08*math.sin(math.pi*t)+.025*math.sin(t*math.pi*2+i*.63)
            phi=min(phi,edge_phi(theta)-.005)
            pts.append(skull(theta,max(.01,phi),.0042+.0025*math.sin(math.pi*t)+.0008*math.sin(i*1.4+t*4)**2))
        crown.append((pts,.0044+.0019*q))
hair_objects.append(card_mesh("JUNI V3 swept crown cards",crown,protect=True))
assert max(v.co.z for v in hair_objects[-1].data.vertices)>max(v.co.z for v in cap.data.vertices), "crown does not cover top"
# See-through fringe: separate tapered locks, with a deliberate central break.
fringe=[]
for s in (-1,1):
    for i in range(30):
        q=i/29
        t=.06+1.00*q
        root=skull(s*t,.74+.14*q,.0055+.0012*math.sin(i*1.7)**2)
        x=s*(.005+.047*q+.005*math.sin(i*.69))
        z=eye_z+.009+.021*q*q+.004*math.sin(i*.69)+hair_rng.uniform(-.003,.003)
        hit,n=surface(x,z)
        if hit is None: continue
        end=hit+Vector((0,-.0045-hair_rng.uniform(0,.002),.001))
        b=root+Vector((s*(.013+.019*q),-.026,.001))
        c=end+Vector((-s*(.013+.009*q),-.013,.021))
        fringe.append((bez(root,b,c,end),hair_rng.uniform(.0018,.0032)))
hair_objects.append(card_mesh("JUNI V3 see through fringe cards",fringe,protect=True,twist=.13))
side_paths=[]
for s in (-1,1):
    for i in range(22):
        q=i/21
        root=skull(s*(.91+.38*q),.83+.22*q,.0058)
        # Three distinct loose locks with unequal tips, rather than a curtain.
        group=i%3
        drift=.0035*math.sin(i*1.71)
        end=Vector((s*(.052+.009*group+.007*q+drift),-.119+.022*group+.009*q,1.466+.023*group+.013*q+hair_rng.uniform(-.010,.010)))
        b=root+Vector((s*(.009+.004*group),-.023,-.021))
        c=end+Vector((s*(.013+.005*group),-.010,.036))
        side_paths.append((bez(root,b,c,end,21),.0009+.0009*q+hair_rng.uniform(0,.0006)))
hair_objects.append(card_mesh("JUNI V3 face framing side cards",side_paths,protect=True,twist=.22))
# Loose peach-pink layered locks, independent of the future costume and rig.
# Use fitted scalp roots; long lengths are preview geometry, not collision-certified.
pony=[]
for i in range(128):
    q=(i+.5)/128
    theta=math.pi+(q-.5)*2.85
    sign=1 if q<.5 else -1
    root=skull(theta,.92+.25*math.sin(i*2.399963)**2,.006)
    lateral=root.x
    end=Vector((lateral*1.32+sign*.012*math.sin(i*.61),.055+.025*math.cos(i*.67),1.315+.085*math.sin(i*1.71)**2))
    b=root+Vector((lateral*.25,.034,-.040))
    c=end+Vector((lateral*.28,.015,.095))
    pony.append((bez(root,b,c,end,25),hair_rng.uniform(.0035,.0062)))
hair_objects.append(card_mesh("WITH A loose layered back hair",pony,protect=False,twist=.24))
hair_counts={"crown":len(crown),"fringe":len(fringe),"side":len(side_paths),"looseBack":len(pony)}
assert hair_counts["fringe"]>=40 and sum(hair_counts.values())>=300
hair_triangles=sum(sum(len(p.vertices)-2 for p in o.data.polygons) for o in hair_objects)
assert hair_triangles<40000
clearance_report={}
for o in hair_objects[:4]:
    signed=[]
    for vtx in o.data.vertices:
        hit,n,_,_=skin_bvh.find_nearest(vtx.co)
        if hit is not None: signed.append((vtx.co-hit).dot(n))
    clearance_report[o.name]={"samples":len(signed),"negativeOver0_5mm":sum(d<-.0005 for d in signed),"minimumMm":round(min(signed)*1000,3)}
(OUT/"hair-clearance.json").write_text(json.dumps({"method":"nearest evaluated skin point and normal, vertex samples only","scalpOutwardRatio":outward/len(cap.data.polygons),"parts":clearance_report,"visualApproval":False},indent=2))
assert all(r["negativeOver0_5mm"]==0 for r in clearance_report.values()), clearance_report

(OUT/"hair-proof.json").write_text(json.dumps({"cards":hair_counts,"triangles":hair_triangles,"atlasSize":[W,H],"originalAtlas":True,"rootAtlasSize":[CW,CH],"crownMeridians":112,"templeSweepCards":32,"visualApproval":False,"staticOnly":True},indent=2),encoding="utf-8")

# Apply a shared, continuous deformation to face, eyes, grooming and scalp.
# This is a new style pass, not a claim that the prior anatomical checks certify it.
def style_position(p):
    x,y,z=p
    neck=smooth(1.455,1.515,z)
    head_w=1+.15*neck
    head_h=1+.07*neck
    eye_zone=bell(abs(x),eye_x,.024)*bell(z,eye_z,.026)
    front=1-smooth(-.095,-.045,y)
    eye_stretch=.42*eye_zone*front
    xx=x*head_w
    zz=1.49+(z-1.49)*head_h+(z-eye_z)*eye_stretch
    # A softer, shorter nose projection; no change below the neck.
    nose=bell(x,0,.019)*bell(z,1.524,.026)*front
    yy=y+.007*nose*neck
    # Continuous neck blend, preserving the crop boundary.
    return (x+(xx-x)*neck,yy,z+(zz-z)*neck)
style_objects=[head]+eyes+cosmetics+hair_objects
max_shift=0.0
for obj in style_objects:
    for vertex in obj.data.vertices:
        old=vertex.co.copy()
        vertex.co=style_position(old)
        max_shift=max(max_shift,(vertex.co-old).length)
    obj.data.update()
assert 0<max_shift<.07
(OUT/"style-proof.json").write_text(json.dumps({
    "profile":"WITH-ANIME-A","visualApproval":False,
    "maxDisplacementMm":max_shift*1000,
    "baselineEyeFitOnly":True,"postStyleEyeFitPending":True,
    "neckBoundaryPreserved":True,"rigged":False,
    "costumeSeparate":True,"referenceMediaIncluded":False
},indent=2))
scene = bpy.context.scene
scene.render.engine = "BLENDER_EEVEE_NEXT" if bpy.app.version >= (4,2,0) else "BLENDER_EEVEE"
scene.render.resolution_x = 768
scene.render.resolution_y = 768
scene.render.resolution_percentage = 100
scene.world.color = (.12,.12,.12)
scene.view_settings.view_transform = "AgX"
def aim(obj, target):
    obj.rotation_euler = (Vector(target)-obj.location).to_track_quat("-Z","Y").to_euler()
def area(name, pos, energy, size):
    bpy.ops.object.light_add(type="AREA", location=pos)
    obj=bpy.context.object
    obj.name=name
    obj.data.energy=energy
    obj.data.shape="DISK"
    obj.data.size=size
    aim(obj,(0,-.06,1.55))
area("Key",(.45,-.65,2.0),28,.50)
area("Fill",(-.50,-.50,1.65),15,.45)
area("Rim",(.20,.40,1.9),24,.35)
bpy.ops.object.camera_add()
cam=bpy.context.object
scene.camera=cam
cam.data.type="ORTHO"
cam.data.ortho_scale=.60
views={"front":(0,-1.0,1.55),"three-quarter":(.65,-.8,1.58),"side":(1.0,-.06,1.55),"back":(0,.9,1.55),"top":(0,-.12,2.40)}
for name,pos in views.items():
    cam.location=pos
    aim(cam,(0,-.015,1.51))
    scene.render.filepath=str(OUT/("face-"+name+".png"))
    bpy.ops.render.render(write_still=True)
cam.location=views["front"]
aim(cam,(0,-.015,1.51))
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/"with-stylized-a-source.blend"))
bpy.ops.object.select_all(action="DESELECT")
head.select_set(True)
for obj in eyes+cosmetics+hair_objects:
    obj.select_set(True)
bpy.context.view_layer.objects.active=head
bpy.ops.export_scene.gltf(filepath=str(OUT/"with-stylized-a-head.glb"),export_format="GLB",use_selection=True,export_apply=True)
glb=OUT/"with-stylized-a-head.glb"
assert glb.stat().st_size > 10000 and glb.read_bytes()[:4] == b"glTF"
# Check the exported GLB itself, not only Blender's material graph.
import struct
raw_glb=glb.read_bytes()
json_size=struct.unpack_from("<I",raw_glb,12)[0]
gltf=json.loads(raw_glb[20:20+json_size])
scalp_mesh=next(m for m in gltf["meshes"] if "fitted scalp" in m["name"])
for primitive in scalp_mesh["primitives"]:
    assert "COLOR_0" not in primitive["attributes"], "Scalp albedo multiplied by obsolete vertex colors"
    assert "baseColorTexture" in gltf["materials"][primitive["material"]]["pbrMetallicRoughness"]
(OUT/"scalp-export-proof.json").write_text(json.dumps({"textureOnly":True,"scalpColor0":False,"visualApproval":False},indent=2))
report={
    "stage":"WITH-ANIME-A-1","visualApproval":False,"sourceRevision":REV,"sourceLicense":"CC0-1.0",
    "sourceBlobs":SOURCES,"blender":bpy.app.version_string,"sourceVertexCount":len(verts),
    "bodyFaceCount":len(body_faces),"morphedVertexCount":morphed,"headVertexCount":len(head.data.vertices),
    "headFaceCount":len(head.data.polygons),"sourceHeightMetres":1.67,
    "eyeCenters":{s:list(v) for s,v in eye_centers.items()}, "eyeMeshes":len(eyes), "eyeFit":eye_report, "hairCards":hair_counts, "hairTriangles":hair_triangles, "makeup":groom, "skinVertexColors":len(colors.data),
    "limitations":["Unapproved stylized candidate; peach hair, larger eye region, softer nose; post-style collision and visual review, rig, body and garments pending. Earlier eye/hair measurements are pre-style only.",
                   "Preview head has deliberate open crop; complete body retained separately in blend"],
    "faceSculpt":sculpt_proof,
    "renders":["face-"+name+".png" for name in views]
}
(OUT/"manifest.json").write_text(json.dumps(report,indent=2),encoding="utf-8")
print(json.dumps(report))
