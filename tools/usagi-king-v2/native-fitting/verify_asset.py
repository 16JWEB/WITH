"""Validate a Royal V2 GLB and publish the handoff's machine-readable metadata."""
import hashlib
import json
import math
import struct
import sys
from pathlib import Path

from PIL import Image

p=Path(sys.argv[1])
glb=p/"royal-v2-outfit.glb"
raw=glb.read_bytes()
magic, version, length, size, kind=struct.unpack_from("<4sIIII",raw)
assert (magic,version,length,kind)==(b"glTF",2,len(raw),0x4e4f534a)
g=json.loads(raw[20:20+size])
native=json.loads((p/"native-usagi.json").read_text(encoding="utf-8"))
bones=[{"key":f"{'L' if part['matrix'][12]<0 else 'R'}:{part['name']}",
        "name":part["name"],"matrix":part["matrix"],
        "translation":part["matrix"][12:15]} for part in native["parts"] if part["type"]=="Bone"]
keys={b["key"] for b in bones}
assert len(bones)==len(keys)==12 and all(len(b["matrix"])==16 and all(map(math.isfinite,b["matrix"])) for b in bones)
nodes={n.get("extras",{}).get("outfit_node"):n for n in g["nodes"]}
anchors={
    "HAT":{"target":"Character","method":"rigid"},
    "ROBE":{"target":"Character","method":"rigid"},
    "BELT":{"target":"Character","method":"rigid"},
    "TROUSERS":{"children":["L_TROUSER","R_TROUSER"]},
    "FAN":{"target":"L arm/Shoulder/Elbow/Wrist","method":"rigid, runtime fan rotation",
           "wristLocalGrip":[-.022,-.073,.041],"fanLocalGrip":[0,-.044,0],"equippedScale":.82},
}
for side in "LR":
    for item in ("BOOT","TROUSER"):
        anchors[f"{side}_{item}"]={"target":f"{side} leg/Hip/Knee/Ankle","method":"rigid",
                                   "boneKey":f"{side}:Ankle"}
    anchors[f"{side}_SLEEVE"]={"target":f"{side} arm","method":"two-bone skin at load",
                              "boneKeys":[f"{side}:Shoulder",f"{side}:Elbow"],
                              "elbowWeightSmoothstep":[.66,1.38]}
for name,entry in anchors.items():
    node=nodes[name]
    entry["authoredNodeTransform"]={k:node[k] for k in ("translation","rotation","scale","matrix") if k in node}
    if not entry["authoredNodeTransform"]:
        entry["authoredNodeTransform"]={"translation":[0,0,0],"rotation":[0,0,0,1],"scale":[1,1,1]}
manifest={"profile":native["appearanceMode"],"coordinateSystem":{
    "up":"+Y","forward":"+Z","unit":"world unit","boneMatrixLayout":"column-major",
    "reference":"neutral avatar root space","rotation":"glTF xyzw quaternion"},
    "boneBindTransforms":bones,"attachmentNodes":anchors}
assert manifest["profile"]==9
assert not g.get("skins") and len([name for name in nodes if name and name.startswith("Fan section ")])==16
assert len([m for m in g["materials"] if "normalTexture" in m])>=2
primitives=[prim for mesh in g["meshes"] for prim in mesh["primitives"]]
assert all(prim.get("mode",4)==4 for prim in primitives)
tris=sum(g["accessors"][prim["indices"]]["count"]//3 for prim in primitives)
assert all("uri" not in image for image in g["images"])
textures=[]
for pattern in ("dragon-brocade*.png","four-gentlemen*.png"):
    for path in sorted(p.glob(pattern)):
        with Image.open(path) as im:
            assert im.size==(1536,1536)
        textures.append({"file":"textures/"+path.name,"bytes":path.stat().st_size,
                         "width":1536,"height":1536})
assert len(textures)==6
qa={"glb":"outfit.glb","bytes":len(raw),"sha256":hashlib.sha256(raw).hexdigest(),
    "triangles":tris,"batches":len(primitives),"embeddedImages":len(g["images"]),
    "separateTextures":textures,"fanSections":16,"neutralRigBones":12,
    "exportChecks":{"geometryDecimation":False,"textureResizing":False,
                    "nativeCharacterIncluded":False,"embeddedNormalMaps":True},
    "previousReview":{"optix":"Same authored geometry; locally reviewed in Blender",
                      "runtime":"Earlier runtime fitting and Royal pose review; no new integration or deployment"}}
for f,value in [("attachment-map.json",manifest),("asset-verification.json",qa),
                ("native-bind.json",{"appearanceMode":9,"parts":[{"name":b["name"],"matrix":b["matrix"]} for b in bones]})]:
    (p/f).write_text(json.dumps(value,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
print(json.dumps(qa,ensure_ascii=False,indent=2))
