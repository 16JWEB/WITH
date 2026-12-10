"""Fit the Royal V2 outfit to a captured WITH avatar. Blender 4.5 and Cycles OptiX."""
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

pi = math.pi
sin, cos, sqrt = math.sin, math.cos, math.sqrt
out = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
out.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)

def material(name, color, roughness=.45, metal=0, sheen=0, grain=0):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    bsdf = nodes.get("Principled BSDF")
    for key, value in {
        "Base Color": (*color, 1), "Roughness": roughness,
        "Metallic": metal, "Sheen Weight": sheen,
    }.items():
        bsdf.inputs[key].default_value = value
    if grain:
        tex = nodes.new("ShaderNodeTexNoise")
        tex.inputs["Scale"].default_value = 180
        bump = nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = grain
        bump.inputs["Distance"].default_value = .012
        mat.node_tree.links.new(tex.outputs["Fac"], bump.inputs["Height"])
        mat.node_tree.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return mat

gold = material("Gilt relief", (.82,.42,.066), .28, .72)
thread = material("Twisted gold yarn", (.94,.48,.09), .41, .42, .27, .22)
silk = material("Vermilion silk", (.48,.012,.027), .35, sheen=.38, grain=.18)
shadow = material("Crimson lining", (.19,.006,.02), .49, sheen=.21)
black = material("Black silk gauze", (.009,.007,.016), .41, sheen=.29, grain=.2)
leaf = material("Carbon black pleated silk", (.012,.009,.017), .48, sheen=.23)
leather = material("Black oiled leather", (.019,.01,.015), .32, grain=.16)
trouser = material("Dark brown woven undergarment", (.062,.024,.021), .68, grain=.24)
jade = material("Polished nephrite", (.08,.44,.265), .22)
jade.node_tree.nodes.get("Principled BSDF").inputs["Subsurface Weight"].default_value = .11
yellow = material("Usagi golden plush", (1,.57,.067), .41, sheen=.19)
pink = material("Coral pink", (.96,.23,.23), .5)
ink = material("Face ink", (.009,.004,.006), .4)
ivory = material("Ivory collar", (.95,.8,.60), .48)
ruby = material("Cinnabar red silk cord", (.55,.008,.023), .41, sheen=.22)

def finish(obj, name, mat, smooth=True):
    obj.name = name
    obj.data.materials.append(mat)
    if smooth and obj.type == "MESH":
        for face in obj.data.polygons:
            face.use_smooth = True
    return obj

def ell(name, center, scale, mat, tilt=0):
    segments,rings=(12,8) if max(scale)<.082 else (32,20)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=rings, location=center)
    obj = bpy.context.object
    obj.scale = scale
    obj.rotation_euler.y = tilt
    return finish(obj, name, mat)

def mesh(name, verts, faces, mat, thick=0):
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    if thick:
        solid = obj.modifiers.new("Woven thickness", "SOLIDIFY")
        solid.thickness = thick
        bevel = obj.modifiers.new("Rounded edges", "BEVEL")
        bevel.width = thick*.35
        bevel.segments = 2
    return finish(obj, name, mat)

def line(name, points, radius, mat, closed=False, parent=None):
    data = bpy.data.curves.new(name, "CURVE")
    data.dimensions = "3D"
    data.bevel_depth = radius
    data.bevel_resolution = 2
    spline = data.splines.new("POLY")
    spline.points.add(len(points)-1)
    for p, v in zip(spline.points, points):
        p.co = (*v, 1)
    spline.use_cyclic_u = closed
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    return finish(obj, name, mat)

def grid(name, rows, cols, fn, mat, thick=0, wrap=False):
    verts = [fn(i/rows,j/cols) for i in range(rows+1) for j in range(cols+int(not wrap))]
    stride = cols+int(not wrap)
    faces = []
    for i in range(rows):
        for j in range(cols):
            a, b = i*stride+j, i*stride+(j+1)%stride
            faces.append((a,b,b+stride,a+stride))
    return mesh(name, verts, faces, mat, thick)

def ring(fn, n=100):
    return [fn(i*2*pi/n) for i in range(n)]


import json

with (out/"native-usagi.json").open(encoding="utf-8") as stream:
    native=json.load(stream)
bpy.ops.import_scene.gltf(filepath=str(out/"native-usagi.glb"))
avatar_objects=set(bpy.context.scene.objects)
avatar_collection=bpy.data.collections.new("WITH native avatar · original geometry and skins")
bpy.context.scene.collection.children.link(avatar_collection)
for obj in avatar_objects:
    if any(c.name=="glTF_not_exported" for c in obj.users_collection):
        continue
    for collection in list(obj.users_collection):
        collection.objects.unlink(obj)
    avatar_collection.objects.link(obj)
    # The WITH body textures remain as exported. Maintain an empty selection for the outfit export.
    obj.select_set(False)

def collection(name):
    group=bpy.data.objects.new(name,None)
    bpy.context.collection.objects.link(group)
    return group

def group_new(group, original):
    for obj in set(bpy.context.scene.objects)-original:
        if obj.parent is None:
            obj.parent=group

def v3(xyz):
    x,y,z=xyz
    return Vector((x,-z,y))

def part(name, parent=None):
    return next(p for p in native["parts"] if p["name"]==name and (parent is None or p["parent"]==parent))

def origin(name,parent):
    return v3(part(name,parent)["matrix"][12:15])

sections=native["sections"]
heights=[row[0] for row in sections]
def body(z,a,clearance=0):
    t=(z-heights[0])/(heights[1]-heights[0])
    t=max(0,min(t,len(sections)-1.001))
    i=int(t)
    f=t-i
    u=a/(2*pi)*120%120
    idx=int(u)
    j=(idx+1)%120
    frac=u-idx
    p=[]
    for index in (0,2):
        p0=sections[i][1][idx][index]*(1-frac)+sections[i][1][j][index]*frac
        p1=sections[i+1][1][idx][index]*(1-frac)+sections[i+1][1][j][index]*frac
        p.append(p0+(p1-p0)*f)
    return Vector((p[0]+sin(a)*clearance,-p[1]-cos(a)*clearance,z))

def mapped_material(name,key,metal=.24):
    mat=material(name,(.38,.06,.02),.38,metal,.25)
    tree=mat.node_tree
    bsdf=tree.nodes.get("Principled BSDF")
    color=tree.nodes.new("ShaderNodeTexImage")
    color.image=bpy.data.images.load(str(out/(key+".png")))
    normal=tree.nodes.new("ShaderNodeTexImage")
    normal.image=bpy.data.images.load(str(out/(key+"-normal.png")))
    normal.image.colorspace_settings.name="Non-Color"
    node=tree.nodes.new("ShaderNodeNormalMap")
    node.inputs["Strength"].default_value=.80
    tree.links.new(normal.outputs["Color"],node.inputs["Color"])
    tree.links.new(node.outputs["Normal"],bsdf.inputs["Normal"])
    tree.links.new(color.outputs["Color"],bsdf.inputs["Base Color"])
    return mat

brocade=mapped_material("Gold five-clawed dragon silk and embroidery","dragon-brocade",.25)
fan_silk=mapped_material("Black silk with four gold botanical embroideries","four-gentlemen",.19)
red=material("Scarlet figured silk dyelot",(.57,.014,.023),.42,sheen=.36,grain=.13)
red.node_tree.nodes.get("Principled BSDF").inputs["Specular IOR Level"].default_value=.37
darkred=material("Oxblood sleeve facing",(.16,.008,.012),.45,sheen=.20)
thread=material("Warm filament gold",(.91,.48,.047),.38,.47,.25)
black=material("Ikseongwan black silk gauze",(.008,.006,.009),.39,sheen=.26,grain=.28)
braid=material("Polished black binding",(.022,.014,.016),.31,sheen=.19)
stone=material("Pale apple nephrite",(.19,.48,.30),.22)
stone.node_tree.nodes.get("Principled BSDF").inputs["Subsurface Weight"].default_value=.09

def apply_uv(obj, coords):
    uv=obj.data.uv_layers.new(name="Embroidery UV")
    for loop in obj.data.loops:
        uv.data[loop.index].uv=coords[loop.vertex_index]

def medallion(name,center,right,up,normal,width,height,bulge):
    center,right,up,normal=map(Vector,(center,right,up,normal))
    def surface(r,a,extra=0):
        return center+right*(width*r*cos(a))+up*(height*r*sin(a))+normal*(bulge*(1-r*r)+extra)
    obj=grid(name,20,96,lambda t,u:surface(max(t,.0001),u*2*pi),brocade,.006,True)
    apply_uv(obj,[(.5+.5*i/20*cos(j*2*pi/96),.5+.5*i/20*sin(j*2*pi/96))
                  for i in range(21) for j in range(96)])
    line(name+" gold bound edge",ring(lambda a:surface(1,a,.002)),.006,thread,True)

def rounded_shape(name,center,dimensions,mat,bevel=.018):
    bpy.ops.mesh.primitive_cube_add(size=1,location=center)
    obj=bpy.context.object
    obj.scale=dimensions
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    bevel_mod=obj.modifiers.new("Rounded metal edges","BEVEL")
    bevel_mod.width=bevel
    bevel_mod.segments=4
    obj.modifiers.new("Face normals","WEIGHTED_NORMAL")
    return finish(obj,name,mat,False)

hat=collection("HAT")
start=set(bpy.context.scene.objects)
def crown(t,a):
    lower=1.70+.017*cos(a)+.072*sin(a)**2
    z=lower+.397*t
    p=body(z,a,.040+.042*(1-t))
    # Extra gauze bridges over the lobes of the head and closes around the ear roots.
    strength=.035*sin(pi*t)
    p.x+=strength*sin(a)
    p.y-=strength*cos(a)
    return p

grid("Low tailored black crown",42,128,lambda t,u:crown(t,u*2*pi),black,.029,True)
def apron(t,a):
    p=crown(.035+.53*t,a)
    edge=(.003+.020*sin(pi*t))*(1-.18*cos(a))
    return p+Vector((edge*sin(a),-edge*cos(a),0))
grid("Upright curved front and side band",15,128,lambda t,u:apron(t,u*2*pi),black,.016,True)
for v,r in [(0,.017),(.97,.011)]:
    line("Folded black edge binding",ring(lambda a:apron(v,a),160),r,braid,True)
line("Tailored vertical front seam",[apron(i/42,0)+Vector((0,-.002,0)) for i in range(43)],.004,braid)
# A distinct raised rear boss and two folded horns clear the actual ear roots.
ell("Raised silk upper crown",(0,.118,2.015),(.569,.367,.258),black)
for side in (-1,1):
    def wing(t,u):
        radius=(.101+.051*sin(pi*t))*(max(.0001,sin(pi*t))**.46)
        return (side*(.246+.18*t)+radius*cos(u*2*pi),.29+.059*t+.060*sin(u*2*pi)*sin(pi*t),2.00+.49*t)
    grid("Upturned wing with rounded closed edges",31,64,wing,black,.009,True)
    line("Wing folded seam",[wing(i/54,.10) for i in range(4,51)],.005,braid)
    a=side*.83
    p=apron(.58,a)
    tangent=Vector((cos(a),sin(a),0))
    normal=Vector((sin(a),-cos(a),0))
    badge=ell("Solid chased-gold side plaque",p+normal*.016,(.123,.042,.143),gold)
    badge.rotation_euler.z=a
    inner=ell("Recessed bronze enamel on plaque",p+normal*.041,(.095,.017,.115),
              material("Warm dark gold plaque recess "+str(side),(.32,.105,.014),.34,.72))
    inner.rotation_euler.z=a
    for rad,dy in [(.120,.024),(.108,.047)]:

        line("Gilt dragon plaque border",ring(lambda q:p+tangent*rad*cos(q)+Vector((0,0,.139*sin(q)))+normal*dy),
             .011,thread,True)
    for s in [-1,1]:
        points=[p+tangent*(s*(.026+.066*cos(q)))*cos(.1*q)+Vector((0,0,.078*sin(q)))+normal*.071
                for q in [i*.10 for i in range(29)]]
        line("Cloud and dragon crest chasing",points,.009,gold)
    for i in range(19):
        q=i*pi/9
        position=p+tangent*(.102*cos(q))+Vector((0,0,.137*sin(q)))+normal*.054
        ell("Plaque hammered gold bead",position,(.011,.008,.013),thread)
    for i in range(11):
        t=.43+.043*i
        p=crown(t,side*.039)
        o=rounded_shape("Couched crown braid link",p+Vector((0,-.017,.004)),(.031,.035,.019),gold,.007)
group_new(hat,start)

robe=collection("ROBE")
start=set(bpy.context.scene.objects)
def robe_pt(t,a):
    hem=.165+.022*cos(2*a)+.020*sin(5*a)
    top=.756-.041*max(0,cos(a))
    z=hem+(top-hem)*t+.009*sin(9*a)*(1-t)**1.8
    fitted=body(z,a,.067)
    lined=(1-t)**1.4
    fold=(.018*cos(7*a+.94*t)+.024*sin(11*a+2.7*t)+.006*sin(18*a+5*t))*lined
    flare=max(0,.716-(z-.165)*.38)
    fitted.x=(abs(fitted.x)+(max(0,flare-.07)*abs(sin(a))-abs(fitted.x))*lined)*(-1 if sin(a)<0 else 1)
    front_target=.596
    fitted.y=fitted.y*(1-lined)-front_target*cos(a)*lined
    fitted.x+=(.038*lined+fold)*sin(a)
    fitted.y-=(.047*lined+fold)*cos(a)
    return fitted

# The outer overlaps are segmented in cut and drift while the inner placket stays closed.
grid("Tailored vermilion body and underlying skirt",43,144,lambda t,u:robe_pt(t,u*2*pi),red,.034,True)
for side in (-1,1):
    def panel(t,u):
        a=side*(.035+(.91+.13*(1-t))*u+.05*(1-t))
        v=robe_pt(t*.79,a)
        offset=.018+.018*sin(pi*u)*sin(pi*(.30+.70*t))
        return v+Vector((offset*sin(a),-offset*cos(a),.006))
    grid("Overlapping front silk skirt gore",33,27,panel,red,.025)
    line("Fine red reveal along overlap",[panel(i/45,0) for i in range(46)],.013,darkred)
    line("Fine gold traced hem",[panel(0,i/50) for i in range(51)],.004,thread)
for a in (pi*.77,pi*1.23):
    line("Back skirt tailoring seam",[robe_pt(i/54,a)+Vector((.003*sin(a),-.003*cos(a),0)) for i in range(55)],.005,darkred)
line("Skirt bound lower edge",ring(lambda a:robe_pt(.016,a),160),.008,darkred,True)
for s in (-1,1):
    def lapel(t,u):
        z=.689+.069*t+(u-.5)*.023
        return body(z,s*(.054+.56*t),.100)+Vector((0,-.003,0))
    grid("Flat crossed ivory collar",34,5,lapel,ivory,.007)
medallion("Front dragon roundel",(0,-.678,.602),(1,0,0),(0,0,1),(0,-1,0),.252,.154,.086)
medallion("Front skirt dragon roundel",(0,-.695,.305),(1,0,0),(0,0,1),(0,-1,0),.184,.111,.021)
medallion("Back dragon roundel",(0,.663,.545),(-1,0,0),(0,0,1),(0,1,0),.242,.192,.071)
group_new(robe,start)

for side,letter in [(-1,"L"),(1,"R")]:
    sleeve=collection(letter+"_SLEEVE")
    start=set(bpy.context.scene.objects)
    shoulder=origin("Shoulder",letter+" arm skin")
    # Match the named shoulder and wrist pair by taking the side of the native matrix.
    wrist=v3(next(p for p in native["parts"] if p["name"]=="Wrist" and p["matrix"][12]*side>0)["matrix"][12:15])
    direction=(wrist-shoulder).normalized()
    front=Vector((0,-1,0))
    u=direction.cross(front).normalized()
    v=u.cross(direction).normalized()
    def cuff(t,a):
        p=shoulder+(wrist-shoulder)*(.07+.78*t)+Vector((side*.022*t,0,.006))
        radius=.137+.054*t**1.5+.016*sin(pi*t)+.008*cos(5*a+1.7*t)
        return p+radius*(u*sin(a)+v*cos(a)) + v*.012*t
    grid(letter+" flared sleeve and genuine hem thickness",30,72,lambda t,q:cuff(t,q*2*pi),red,.024,True)
    grid(letter+" inside cuff facing",7,72,lambda t,q:cuff(.82+.18*t,2*pi*q)-.011*(u*sin(2*pi*q)+v*cos(2*pi*q)),
         darkred,.014,True)
    for t in (.88,.97):
        line("Sleeve band couched hem",ring(lambda a:cuff(t,a)+.005*(u*sin(a)+v*cos(a))),.005,thread,True)
    center=cuff(.34,0)+v*.002
    medallion("Sleeve gold roundel",center,u,-direction,v,.111,.118,.030)
    group_new(sleeve,start)

belt=collection("BELT")
start=set(bpy.context.scene.objects)
def belt_pt(t,a):
    p=robe_pt(.57+.14*t,a)
    return p+Vector((sin(a)*.029,-cos(a)*.029,0))
grid("Separate dark red lacquered leather belt",8,110,lambda t,u:belt_pt(t,u*2*pi),darkred,.026,True)
for t in (0,1):
    line("Delicate gold belt piping",ring(lambda a:belt_pt(t,a),128),.0065,gold,True)
for i in range(-7,8):
    a=i*2*pi/15
    pos=belt_pt(.5,a)
    normal=Vector((sin(a),-cos(a),0))
    large=i==0
    for name,center,dim,mat,bevel in [
      ("Soft corner chased gold bezel",pos+normal*.018,(.205 if large else .108,.050,.099),gold,.020),
      ("Framed nephrite inset",pos+normal*.046,(.169 if large else .086,.039,.073),stone,.016)]:
        if not large and i%2:
            ob=ell(name,center,tuple(d/2 for d in dim),mat)
        else:
            ob=rounded_shape(name,center,dim,mat,bevel)
        ob.rotation_euler.z=a
    pos=belt_pt(.44,a+pi/15)
    ell("Chased gold separator",pos+Vector((.025*sin(a+pi/15),-.025*cos(a+pi/15),0)),(.025,.022,.025),gold)
group_new(belt,start)

trousers=collection("TROUSERS")
start=set(bpy.context.scene.objects)
for side,letter in [(-1,"L"),(1,"R")]:
    leg=collection(letter+"_TROUSER")
    leg.parent=trousers
    leg_start=set(bpy.context.scene.objects)
    ankle=v3(next(p for p in native["parts"] if p["name"]=="Ankle" and p["matrix"][12]*side>0)["matrix"][12:15])
    ell("Separate brown woven trouser leg",ankle+Vector((0,.035,.154)),(.218,.204,.177),trouser)
    group_new(leg,leg_start)

group_new(trousers,start)
for side,letter in [(-1,"L"),(1,"R")]:
    boot=collection(letter+"_BOOT")
    start=set(bpy.context.scene.objects)
    ankle=v3(next(p for p in native["parts"] if p["name"]=="Ankle" and p["matrix"][12]*side>0)["matrix"][12:15])
    z=-.057
    x=ankle.x
    y=ankle.y-.056
    def shoe(t,a):
        stretch=max(.001,cos(.5*pi*t))**.45
        return (x+.220*stretch*sin(a),y-.244*stretch*cos(a)-.025*max(cos(a),0),z+.253*t)
    grid("Mokhwa leather rounded toe and tall instep",29,90,lambda t,u:shoe(min(t,.9999),2*pi*u),leather,.017,True)
    for h,mat in [(0,darkred),(.023,gold),(.047,leather)]:
        line("Stacked shoe welt",ring(lambda a:Vector(shoe(0,a))+Vector((0,0,h)),120),.013,mat,True)
    for j in range(3):
        x0=x+(j-1)*.084
        line("Gold cloud curl on shoe toe",[(x0+.044*cos(t),y-.264+.022*abs(j-1),
              z+.088+.024*sin(t)) for t in [i*.22 for i in range(24)]],.0085,thread)
    line("Shoe gold stem",[(x+.165*sin(t),y-.245-.025*cos(t),z+.082+.014*sin(2*t))
                            for t in [-pi/2+i*pi/60 for i in range(61)]],.006,gold)
    group_new(boot,start)

fan=collection("FAN")
start=set(bpy.context.scene.objects)
span=2.32
count=16
fan_shutter=[]
for i in range(count):
    group=collection("Fan section %02d"%i)
    group.parent=fan
    original=set(bpy.context.scene.objects)
    a=(i-count/2)*span/count
    group.rotation_euler.y=a
    def leaf_point(t,u):
        angle=span/count*u
        radius=.275+.754*t+.008*cos(2*pi*u)*t
        return (sin(angle)*radius,.014*sin(pi*u)*t+i*.0011,cos(angle)*radius)
    obj=grid("Black silk gold embroidered leaf",20,10,leaf_point,fan_silk,.005)
    coords=[]
    for k in range(21):
        for j in range(11):
            p=Vector(leaf_point(k/20,j/10))
            x=cos(a)*p.x+sin(a)*p.z
            z=-sin(a)*p.x+cos(a)*p.z
            coords.append(((512+477*x)/1024,1-(814-520*z)/1024))
    apply_uv(obj,coords)
    line("Folding gold lacquered stave",[(0,.012,-.089),(0,-.002,.27),(0,.006,1.028)],
         .010 if i in (0,count-1) else .0065,gold)
    line("Outer fan bound gold rim",[leaf_point(1,j/30) for j in range(31)],.010,thread)
    line("Fine gilt line inside fan guard",[leaf_point(.970,j/32) for j in range(33)],.0037,thread)
    for j in range(2,9):
        p=Vector(leaf_point(.988,j/10))
        ell("Hammered rim seed",p+Vector((0,-.008,0)),(.006,.004,.006),gold)
    if i==count-1:
        q=span/count
        line("Outer guard stick",[(0,.01,-.08),(sin(q)*.27,.001,cos(q)*.27),
            (sin(q)*1.03,.007,cos(q)*1.03)],.012,gold)
    group_new(group,original)
    group["open_angle"]=a
for name,center,scale,mat in [("Gilt gilded pivot bezel",(0,-.028,0),(.055,.029,.061),gold),
                            ("Ruby pivot cap",(0,-.049,0),(.027,.019,.031),ruby),
                            ("Small lower eyelet",(0,-.006,-.103),(.017,.014,.016),gold)]:
    ell(name,center,scale,mat)
redcord=collection("Red tassel suspension")
redcord.parent=fan
cord_start=set(bpy.context.scene.objects)
for sign in (-1,1):
    line("Loop of the knotted cord",[(sign*.030*(1-cos(t)), -.010-.006*sin(t), -.107-.023*sin(t)) for t in [j*2*pi/40 for j in range(41)]],
         .0065,ruby,True)
line("Suspension silk cord",[(0,0,-.103),(0,-.004,-.138),(.005,-.004,-.161)],.009,ruby)
ell("Tassel wrapped neck",(0,-.004,-.168),(.027,.024,.030),ruby)
for i in range(44):
    a=i*2*pi/44
    line("Individual scarlet silk tassel strand",[(.013*cos(a),.011*sin(a),-.165),
        (.021*cos(a),.019*sin(a),-.223),(.036*cos(a)+.009,.032*sin(a),-.327-.010*cos(4*a))],.0032,ruby)
group_new(redcord,cord_start)
group_new(fan,start)
left=v3(next(p for p in native["parts"] if p["name"]=="Wrist" and p["matrix"][12]<0)["matrix"][12:15])
fan.location=left+Vector((-.075,-.105,-.006))
fan.rotation_euler=(.025,-.55,-.045)
fan.scale=(.80,)*3
redcord.rotation_euler.y=.57
# Batch by node and material for the game review export. The authored curves stay editable.
outfit=set(bpy.context.scene.objects)-avatar_objects
draft="--draft" in sys.argv
if not draft:
    from collections import defaultdict
    export_nodes={}
    groups=defaultdict(list)
    deps=bpy.context.evaluated_depsgraph_get()
    for node in sorted(outfit,key=lambda n:n.name):
        if node.type=="EMPTY":
            copy=node.copy()
            copy.name="Export_"+node.name
            copy["outfit_node"]=node.name
            bpy.context.scene.collection.objects.link(copy)
            export_nodes[node]=copy
    for node,copy in export_nodes.items():
        copy.parent=export_nodes.get(node.parent)
    for source in sorted(outfit,key=lambda n:n.name):
        if source.type not in {"MESH","CURVE"}:
            continue
        obj_eval=source.evaluated_get(deps)
        mesh_data=bpy.data.meshes.new_from_object(obj_eval,depsgraph=deps)
        obj=bpy.data.objects.new("Baked "+source.name,mesh_data)
        bpy.context.scene.collection.objects.link(obj)
        obj.parent=export_nodes[source.parent]
        obj.matrix_local=source.matrix_local
        groups[(obj.parent,mesh_data.materials[0])].append(obj)

    batches=[]
    for (parent,mat),objects in groups.items():
        bpy.ops.object.select_all(action="DESELECT")
        for obj in objects:
            obj.select_set(True)
        bpy.context.view_layer.objects.active=objects[0]
        if len(objects)>1:
            bpy.ops.object.join()
        obj=bpy.context.object
        if len(obj.data.polygons)>650:
            mod=obj.modifiers.new("Inspection export geometry budget","DECIMATE")
            mod.ratio=.43
            bpy.ops.object.modifier_apply(modifier=mod.name)
        obj.name="Batch "+mat.name
        batches.append(obj)
    bpy.ops.object.select_all(action="DESELECT")
    faces=0
    for obj in batches+list(export_nodes.values()):
        obj.select_set(True)
        if obj.type=="MESH":
            obj.data.calc_loop_triangles()
            faces+=len(obj.data.loop_triangles)
    print(f"FASHION GLB: {len(batches)} material batches, {faces} triangles",flush=True)
    bpy.ops.export_scene.gltf(filepath=str(out/"royal-v2-outfit.glb"),use_selection=True,
                              export_format="GLB",export_animations=False,export_extras=True)
    for obj in batches+list(export_nodes.values()):
        bpy.data.objects.remove(obj,do_unlink=True)

def look(obj,target):
    obj.rotation_euler=(Vector(target)-obj.location).to_track_quat("-Z","Y").to_euler()
def light(name,where,power,size,color):
    data=bpy.data.lights.new(name,"AREA")
    data.energy,data.shape,data.size,data.color=power,"DISK",size,color
    obj=bpy.data.objects.new(name,data)
    bpy.context.collection.objects.link(obj)
    obj.location=where
    look(obj,(0,0,1.4))

background=material("Deep burgundy inspection floor",(.062,.023,.037),.77)
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.074))
finish(bpy.context.object,"Inspection floor",background)
light("Large studio key",(-3.9,-5.0,6.8),685,4.4,(1,.90,.77))
light("Broad soft fill",(3.2,-3.2,3.4),260,3.6,(.81,.89,1))
light("Rear separation",(1.7,3.8,5.3),515,3.4,(1,.62,.37))
scene=bpy.context.scene
scene.world=bpy.data.worlds.new("Inspection ambient")
scene.world.color=(.27,.27,.27)
scene.render.engine="CYCLES"
scene.cycles.device="GPU"
prefs=bpy.context.preferences.addons["cycles"].preferences
prefs.compute_device_type="OPTIX"
prefs.refresh_devices()
for device in prefs.devices:
    device.use=device.type=="OPTIX" and "RTX 4080 SUPER" in device.name
assert any(d.use for d in prefs.devices)
print("OPTIX: RTX 4080 SUPER",flush=True)
scene.cycles.samples=30
scene.cycles.use_denoising=True
scene.render.threads_mode="FIXED"
scene.render.threads=4
scene.render.resolution_x=960
scene.render.resolution_y=1050
scene.render.resolution_percentage=100
bpy.ops.object.camera_add()
camera=bpy.context.object
camera.data.type="ORTHO"
scene.camera=camera
views=[
    ("hero",(-1.85,-7.3,2.25),(-.25,0,1.45),3.46,True),
    ("three-quarter",(-4.6,-7,2.28),(0,0,1.45),3.48,False),
    ("front",(0,-8,1.55),(0,0,1.45),3.35,False),
    ("side",(-8,0,1.55),(0,0,1.45),3.35,False),
    ("back",(0,8,1.6),(0,0,1.45),3.35,False),
    ("hat-detail",(-4,-6,2.95),(0,-.12,1.99),1.67,False),
    ("robe-detail",(-.7,-7,1.05),(0,-.41,.50),1.63,False),
    ("fan-detail",(-1.5,-7,1.55),(0,0,1),1.83,True),
]
if draft:
    scene.cycles.samples=10
    scene.render.resolution_percentage=64
    views=[views[0],views[2],*views[-2:]]
def set_view(view):
    name,where,target,scale,show_fan=view
    camera.location=where
    if name=="fan-detail":
        target=fan.location+Vector((-.27,0,.24))
    look(camera,target)
    camera.data.ortho_scale=scale
    for node in fan.children_recursive:
        node.hide_render=not show_fan
    scene.render.filepath="//"+("draft-" if draft else "")+name+".png"
def isolated_fan(enable):
    for obj in avatar_objects | (outfit-set(fan.children_recursive)-{fan}):
        if obj.type in {"MESH","CURVE","ARMATURE"} and not any(c.name=="glTF_not_exported" for c in obj.users_collection):
            obj.hide_render=enable

set_view(views[0])
if not draft:
    # Pack the native face texture and rendered embroidery alongside the separate objects.
    bpy.ops.file.pack_all()
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/"royal-v2-native-fitting.blend"))
for view in views:
    set_view(view)
    if view[0]=="fan-detail":
        isolated_fan(True)
    bpy.ops.render.render(write_still=False)
    bpy.data.images["Render Result"].save_render(filepath=str(out/(("draft-" if draft else "")+view[0]+".png")),scene=scene)
