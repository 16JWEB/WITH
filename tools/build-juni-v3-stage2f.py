"""Stage 2F: reproducible, CC0-based JUNI V3 head topology candidate.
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
OUT = Path(os.environ.get("JUNI_2F_OUTPUT", "artifacts/juni-v3-stage2f")).resolve()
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
head = mesh_from_faces("JUNI V3 2F head and neck", head_faces)
head.data.materials.append(skin)
body.hide_render = True
body.hide_set(True)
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
area("Key",(.45,-.65,2.0),45,.50)
area("Fill",(-.50,-.50,1.65),24,.45)
area("Rim",(.20,.40,1.9),35,.35)
bpy.ops.object.camera_add()
cam=bpy.context.object
scene.camera=cam
cam.data.type="ORTHO"
cam.data.ortho_scale=.34
views={"front":(0,-1.0,1.55),"three-quarter":(.65,-.8,1.58),"side":(1.0,-.06,1.55),"back":(0,.9,1.55)}
for name,pos in views.items():
    cam.location=pos
    aim(cam,(0,-.045,1.55))
    scene.render.filepath=str(OUT/("face-"+name+".png"))
    bpy.ops.render.render(write_still=True)
cam.location=views["front"]
aim(cam,(0,-.045,1.55))
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/"juni-v3-2f-source.blend"))
bpy.ops.object.select_all(action="DESELECT")
head.select_set(True)
bpy.context.view_layer.objects.active=head
bpy.ops.export_scene.gltf(filepath=str(OUT/"juni-v3-2f-head.glb"),export_format="GLB",use_selection=True)
glb=OUT/"juni-v3-2f-head.glb"
assert glb.stat().st_size > 10000 and glb.read_bytes()[:4] == b"glTF"
report={
    "stage":"2F","visualApproval":False,"sourceRevision":REV,"sourceLicense":"CC0-1.0",
    "sourceBlobs":SOURCES,"blender":bpy.app.version_string,"sourceVertexCount":len(verts),
    "bodyFaceCount":len(body_faces),"morphedVertexCount":morphed,"headVertexCount":len(head.data.vertices),
    "headFaceCount":len(head.data.polygons),"sourceHeightMetres":1.67,
    "limitations":["Unapproved candidate; no eyeball assets, eyelid refinement, skin textures, hair cards, rig or garments yet",
                   "Preview head has deliberate open crop; complete body retained separately in blend"],
    "renders":["face-"+name+".png" for name in views]
}
(OUT/"manifest.json").write_text(json.dumps(report,indent=2),encoding="utf-8")
print(json.dumps(report))
