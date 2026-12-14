import json,struct,hashlib,math,zlib,urllib.request,pathlib,copy
OUT=pathlib.Path("apprentice-face-evidence");OUT.mkdir(exist_ok=True)
URL="https://raw.githubusercontent.com/madjin/vrm-samples/master/vroid/beta/HairSample_Female.vrm"
SHA="0e5235f9a7972fbcbceb74960479b208c27a8707"
source=urllib.request.urlopen(URL,timeout=60).read()
assert hashlib.sha1(b"blob "+str(len(source)).encode()+b"\0"+source).hexdigest()==SHA,"Source hash changed"
magic,version,length=struct.unpack_from("<III",source);assert (magic,version,length)==(0x46546c67,2,len(source))
jl,jt=struct.unpack_from("<II",source,12);assert jt==0x4e4f534a
g=json.loads(source[20:20+jl]);bl,bt=struct.unpack_from("<II",source,20+jl);assert bt==0x004e4942
binary=source[28+jl:28+jl+bl];vrm=g["extensions"]["VRM"];assert vrm["meta"]["licenseName"]=="CC0"
face=g["meshes"][0];names=face["primitives"][0]["extras"]["targetNames"]
g["meshes"]=[face];face["extras"]={"targetNames":names};face["weights"]=[.18 if n.endswith("_MTH_Up") else 0 for n in names]
g["materials"]=g["materials"][:9];iris_idx=g["materials"][5]["pbrMetallicRoughness"]["baseColorTexture"]["index"]
g["materials"][4]["pbrMetallicRoughness"]["baseColorFactor"]=[.14,.048,.17,1]
for n in g["nodes"]:
 if "mesh" in n and n["mesh"]!=0:
  for k in ("mesh","skin","weights"):n.pop(k,None)
g["skins"]=g["skins"][:1]
acc={g["skins"][0]["inverseBindMatrices"]}
for p in face["primitives"]:
 acc.add(p["indices"]);acc.update(p["attributes"].values())
 for t in p["targets"]:acc.update(t.values())
ids=sorted(acc);am={v:i for i,v in enumerate(ids)};g["accessors"]=[g["accessors"][i] for i in ids]
for p in face["primitives"]:
 p["indices"]=am[p["indices"]];p["attributes"]={k:am[v] for k,v in p["attributes"].items()};p["targets"]=[{k:am[v] for k,v in t.items()} for t in p["targets"]]
g["skins"][0]["inverseBindMatrices"]=am[g["skins"][0]["inverseBindMatrices"]]
infos=[]
for m in g["materials"]:
 for x in [m.get("pbrMetallicRoughness",{}).get("baseColorTexture"),m.get("pbrMetallicRoughness",{}).get("metallicRoughnessTexture"),m.get("normalTexture"),m.get("emissiveTexture"),m.get("occlusionTexture")]:
  if x:infos.append(x)
ids=sorted({x["index"] for x in infos});tm={v:i for i,v in enumerate(ids)};g["textures"]=[g["textures"][i] for i in ids]
for x in infos:x["index"]=tm[x["index"]]
ids=sorted({x["source"] for x in g["textures"]});im={v:i for i,v in enumerate(ids)};g["images"]=[g["images"][i] for i in ids]
for x in g["textures"]:x["source"]=im[x["source"]]
views=set()
for a in g["accessors"]:
 if "bufferView" in a:views.add(a["bufferView"])
 if "sparse" in a:views.update([a["sparse"]["indices"]["bufferView"],a["sparse"]["values"]["bufferView"]])
for x in g["images"]:
 if "bufferView" in x:views.add(x["bufferView"])
ids=sorted(views);vm={v:i for i,v in enumerate(ids)};old=g["bufferViews"];g["bufferViews"]=[];buf=bytearray()
def add_view(data,v=None):
 buf.extend(b"\0"*((-len(buf))%4));o=dict(v or {});o.update(buffer=0,byteOffset=len(buf),byteLength=len(data));g["bufferViews"].append(o);buf.extend(data);return len(g["bufferViews"])-1
for i in ids:
 v=old[i];p=v.get("byteOffset",0);data=binary[p:p+v["byteLength"]];assert len(data)==v["byteLength"];add_view(data,v)
for a in g["accessors"]:
 if "bufferView" in a:a["bufferView"]=vm[a["bufferView"]]
 if "sparse" in a:
  for k in ("indices","values"):a["sparse"][k]["bufferView"]=vm[a["sparse"][k]["bufferView"]]
for x in g["images"]:
 if "bufferView" in x:x["bufferView"]=vm[x["bufferView"]]
# Independently authored, provisional red iris atlas in the source UV layout.
w,h=512,256;pixels=bytearray()
def clamp(x):return round(max(0,min(255,x)))
for y in range(h):
 pixels.append(0)
 for x in range(w):
  dx=(x+.5-(128 if x<256 else 384))/59;dy=(y+.5-128)/66;rad=math.hypot(dx,dy);angle=math.atan2(dy,dx)
  if rad>1.025:pixels.extend((0,0,0,0));continue
  pupil=math.exp(-((dx/.34)**2+(dy/.44)**2)*2.4);rim=max(0,min(1,(rad-.79)/.21));lower=max(0,dy);top=max(0,-dy);fib=(math.sin(angle*34+rad*10)+math.sin(angle*59-rad*18))*.5;bright=max(0,1-abs(rad-.62)*2.4)*lower;dark=1-.75*pupil-.38*rim
  pixels.extend((clamp((126+83*lower-72*top+34*bright+fib*9)*dark),clamp((27+35*lower-12*top+24*bright+fib*4)*dark),clamp((64+27*lower+13*top+18*bright+fib*6)*dark),clamp((1.015-rad)*2000)))
def pngchunk(t,b):return struct.pack(">I",len(b))+t+b+struct.pack(">I",zlib.crc32(t+b)&0xffffffff)
iris=b"\x89PNG\r\n\x1a\n"+pngchunk(b"IHDR",struct.pack(">IIBBBBB",w,h,8,6,0,0,0))+pngchunk(b"IDAT",zlib.compress(pixels,9))+pngchunk(b"IEND",b"")
(OUT/"iris-draft.png").write_bytes(iris);v=add_view(iris);g["images"].append({"name":"Apprentice draft crimson iris atlas","bufferView":v,"mimeType":"image/png"});g["textures"][tm[iris_idx]]["source"]=len(g["images"])-1
buf.extend(b"\0"*((-len(buf))%4));g["buffers"]=[{"byteLength":len(buf)}];g["extensionsUsed"]=["KHR_materials_unlit"];del g["extensions"]
g["asset"]["extras"]={"source":"pixiv HairSample_Female CC0","sourceBlob":SHA,"stage":"unapproved face-only draft"}
j=json.dumps(g,ensure_ascii=True,separators=(",",":")).encode();j+=b" "*((-len(j))%4)
glb=struct.pack("<III",0x46546c67,2,12+8+len(j)+8+len(buf))+struct.pack("<II",len(j),0x4e4f534a)+j+struct.pack("<II",len(buf),0x004e4942)+buf
path=OUT/"face-base-draft01.glb";path.write_bytes(glb)
audit={"source":URL,"source_git_blob":SHA,"license":"CC0","vertices":g["accessors"][face["primitives"][0]["attributes"]["POSITION"]]["count"],"triangles":sum(g["accessors"][p["indices"]]["count"]//3 for p in face["primitives"]),"morphs":len(names),"material_groups":len(g["materials"]),"joints":len(g["skins"][0]["joints"]),"bytes":len(glb),"sha256":hashlib.sha256(glb).hexdigest(),"scope":"face only; source shape unchanged, new iris and brow colors, small smile; visual likeness and PMX parity unverified"}
assert audit["vertices"]==2361 and audit["triangles"]==3158 and audit["morphs"]==41
assert sum("mesh" in n for n in g["nodes"])==1
for v in g["bufferViews"]:assert v["byteOffset"]+v["byteLength"]<=len(buf)
(OUT/"audit.json").write_text(json.dumps(audit,indent=2))
(OUT/"source-toon-morphs.json").write_text(json.dumps({"toon":vrm["materialProperties"][:9],"blendShapeGroups":vrm["blendShapeMaster"]["blendShapeGroups"],"note":"source texture indexes, not remapped GLB indexes"},indent=2))
print(json.dumps(audit))
