"""Build a compact byte patch for misassigned opposite-foot joints in separate boots."""
import gzip
import json
import struct
from pathlib import Path

root=Path(__file__).resolve().parents[1]
raw=gzip.open(root/'world/assets/academy-apprentice-cotton-v1.glb.gz','rb').read()
size=struct.unpack_from('<I',raw,12)[0]
meta=json.loads(raw[20:20+size])
data_at=28+size
def read(idx):
    a=meta['accessors'][idx];v=meta['bufferViews'][a['bufferView']]
    code={5121:'B',5123:'H',5126:'f'}[a['componentType']]
    st=struct.Struct('<'+code*4);pos=data_at+v.get('byteOffset',0)+a.get('byteOffset',0)
    return a['count'],pos,v.get('byteStride',st.size),st

fix={}
for node in meta['nodes']:
    if not node.get('name','').startswith('Custom slim ankle boot shaft and laces '):continue
    side=node['name'][-1];opposite='R' if side=='L' else 'L'
    names=[meta['nodes'][i]['name'] for i in meta['skins'][node['skin']]['joints']]
    for p in meta['meshes'][node['mesh']]['primitives']:
        n,pos,step,st=read(p['attributes']['JOINTS_0'])
        nw,wp,ws,wt=read(p['attributes']['WEIGHTS_0'])
        assert n==nw
        for k in range(n):
            for q,(joint,weight) in enumerate(zip(st.unpack_from(raw,pos+k*step),wt.unpack_from(raw,wp+k*ws))):
                if weight<=0 or not names[joint].startswith('J_Bip_'+opposite+'_'):continue
                new=names.index(names[joint].replace('J_Bip_'+opposite+'_','J_Bip_'+side+'_'))
                offset=pos+k*step+q*(st.size//4);fix[offset]=[offset,st.size//4,joint,new]
assert fix and len(fix)<100
p=root/'world/apprentice-boot-skin-patch.mjs'
p.write_text('// Generated from the approved GLB by tools/build-apprentice-boot-skin-patch.py.\n'
    +'const edits='+json.dumps(list(fix.values()),separators=(',',':'))+';\n'
    +'export function patchApprenticeBootJoints(glb){\n'
    +' const b=new DataView(glb);\n'
    +f' if(b.byteLength!=={len(raw)}||b.getUint32(0,false)!==0x676c5446)throw Error("Apprentice boot patch does not match asset");\n'
    +' for(const [i,n,from] of edits)if((n===1?b.getUint8(i):b.getUint16(i,true))!==from)throw Error("Apprentice boot joint bytes differ");\n'
    +' for(const [i,n,,to] of edits)if(n===1)b.setUint8(i,to);else b.setUint16(i,to,true);\n'
    +' return edits.length;\n}\n')
print(len(fix),'opposite-side bone assignments corrected')
