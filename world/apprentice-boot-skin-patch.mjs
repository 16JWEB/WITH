// Generated from the approved GLB by tools/build-apprentice-boot-skin-patch.py.
const edits=[[5098714,2,117,104],[5098718,2,116,103],[5098940,2,116,103],[5098942,2,117,104],[5151132,2,116,103],[5151134,2,117,104],[5151468,2,116,103],[5151470,2,117,104],[5151524,2,116,103],[5151526,2,117,104],[5151804,2,116,103],[5151806,2,117,104],[5354188,2,103,116],[5354190,2,104,117],[5379500,2,103,116],[5379502,2,104,117],[5379722,2,104,117],[5379726,2,103,116],[5444908,2,103,116],[5444910,2,104,117],[5444964,2,103,116],[5444966,2,104,117],[5445020,2,103,116],[5445022,2,104,117],[5445244,2,103,116],[5445246,2,104,117],[5445300,2,103,116],[5445302,2,104,117],[5445356,2,103,116],[5445358,2,104,117],[5445580,2,103,116],[5445582,2,104,117],[5445636,2,103,116],[5445638,2,104,117],[5445692,2,103,116],[5445694,2,104,117]];
export function patchApprenticeBootJoints(glb){
 const b=new DataView(glb);
 if(b.byteLength!==13922332||b.getUint32(0,false)!==0x676c5446)throw Error("Apprentice boot patch does not match asset");
 for(const [i,n,from] of edits)if((n===1?b.getUint8(i):b.getUint16(i,true))!==from)throw Error("Apprentice boot joint bytes differ");
 for(const [i,n,,to] of edits)if(n===1)b.setUint8(i,to);else b.setUint16(i,to,true);
 return edits.length;
}
