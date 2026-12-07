// Exact integrated clip from successful run 47919653554; admin preview only.
export async function loadRecoveryClip(){
 const base=new URL('./assets/firestarter/recovery-integrated/v4floor-repaired',import.meta.url);
 const get=async ext=>{const r=await fetch(base.href+ext);if(!r.ok)throw Error('복구 검증 데이터 없음 '+r.status);return r;};
 const [meta,pose,floor]=await Promise.all([get('.json').then(r=>r.json()),get('.bin').then(r=>r.arrayBuffer()),get('-floor.bin').then(r=>r.arrayBuffer())]);
 if(meta.mode!=='v4floor-integrated-evidence'||meta.rate!==120||meta.duration!==17.5||meta.count!==2101)throw Error('복구 데이터 버전 불일치');
 return {...meta,poses:new Float32Array(pose),floor:new Float32Array(floor)};
}
