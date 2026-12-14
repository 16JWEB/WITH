// Test comparison assets are PMX deltas, not copies of the original model or its textures.
export const LENI_VERSIONS=Object.freeze({original:'원본',A:'부분구성',B:'전체구성'});
const PMX='Leni/Leni.pmx', MAX=16*1024*1024;
const sha=async buf=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buf)),b=>b.toString(16).padStart(2,'0')).join('');
const PMX_SHA='628f460a141ebf6177729f06c0624b92cb3bc709e07365f0319de4bb5becfc3f';
const RESULT_SHA={A:'6df888e7f685e834cf98d2f9a132f512134fb0f574ee7b7aa163a921490bf945',B:'b4e342c0a0d8951424e0fb669208a47e4e0b05e2e0728150f8e3553e7276dd97'};
export function applyLeniDelta(original, patch){
 const d=new DataView(patch.buffer,patch.byteOffset,patch.byteLength);
 if(patch.length<4||d.getUint32(0,true)!==5)throw Error('레니 비교 데이터 형식 오류');
 let p=4,o=0,total=0;const sections=[];
 for(let i=0;i<5;i++){
  if(p+12>patch.length)throw Error('레니 비교 데이터 누락');
  const off=d.getUint32(p,true),skip=d.getUint32(p+4,true),size=d.getUint32(p+8,true);p+=12;
  if(off<o||off+skip>original.length||p+size>patch.length)throw Error('레니 비교 데이터 범위 오류');
  sections.push(original.subarray(o,off),patch.subarray(p,p+size));total+=off-o+size;p+=size;o=off+skip;
 }
 if(p!==patch.length||total+original.length-o>MAX)throw Error('레니 비교 데이터 크기 오류');
 sections.push(original.subarray(o));const result=new Uint8Array(total+original.length-o);let at=0;
 for(const s of sections){result.set(s,at);at+=s.length;}
 return result;
}
export async function buildLeniReviewZip(originalZip,variant,key,canAccess){
 if(!Object.hasOwn(RESULT_SHA,variant)||!canAccess())throw Error('캐릭터 테스트 권한이 필요합니다.');
 const [{zipSync,unzipSync},response]=await Promise.all([import('three/addons/libs/fflate.module.js'), fetch(new URL('./assets/character-test/Leni-'+variant+'-review-v1.bin',import.meta.url),{cache:'no-cache'})]);
 if(!canAccess()||!response.ok)throw Error('레니 비교 데이터를 열 수 없습니다.');
 const payload=await response.arrayBuffer();
 if(payload.byteLength>2*1024*1024)throw Error('레니 비교 데이터 크기 오류');
 if(!/^[A-Za-z0-9_-]{43}$/.test(key)||payload.byteLength<28)throw Error('레니 비교 전용 링크가 필요합니다.');
 const bytes=Uint8Array.from(atob(key.replaceAll('-','+').replaceAll('_','/')+'='),c=>c.charCodeAt(0));
 const cipher=await crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['decrypt']);
 let decoded;
 try{decoded=await crypto.subtle.decrypt({name:'AES-GCM',iv:payload.slice(0,12),additionalData:new TextEncoder().encode('WITH-LENI-'+variant+'-review-v1')},cipher,payload.slice(12));}
 catch{const error=Error('비교 코드가 맞지 않습니다. 채팅에서 다시 복사해 붙여넣어 주세요.');error.code='LENI_REVIEW_KEY';throw error;}
 const extract=allow=>f=>f.originalSize<MAX&&allow.test(f.name);
 const source=unzipSync(new Uint8Array(await originalZip.arrayBuffer()),{filter:extract(/^Leni\/(?:Leni\.pmx|tex\/Leni_000_(?:Body|Eye|Face|Hair)\.png)$/)});
 if(!source[PMX]||await sha(source[PMX])!==PMX_SHA)throw Error('레니 서버 원본이 비교 버전과 일치하지 않습니다.');
 const delta=unzipSync(new Uint8Array(decoded),{filter:extract(/^(?:patch\.bin|Leni\/tex\/Leni_A_(?:skin|hair)\.png)$/)});
 if(!delta['patch.bin'])throw Error('레니 비교 데이터 누락');
 source[PMX]=applyLeniDelta(source[PMX],delta['patch.bin']);
 if(await sha(source[PMX])!==RESULT_SHA[variant]||!canAccess())throw Error('레니 비교 데이터 검증 실패');
 if(variant==='A')for(const n of ['Leni/tex/Leni_A_skin.png','Leni/tex/Leni_A_hair.png']){
  if(!delta[n])throw Error('레니 비교 텍스처 누락');source[n]=delta[n];
 }
 return new Blob([zipSync(source,{level:0})]);
}
export function wrapLeniWardrobe(wardrobe,mesh,variant){
 const get=name=>{
  const found=mesh.material.filter(m=>m.name===name);
  if(found.length!==1)throw Error('레니 비교 파츠 누락: '+name);
  return found[0];
 };
 let rules=[];
 if(variant==='A'){
  rules=[['scalp','hat'],['hair','hat'],['body','top','bottom'],['foot','shoes'],['lowerleg','shoes'],['garter_fill','accessory']]
   .map(([name,...parts])=>[get('LeniA_'+name),parts]);
 }else if(variant==='B'){
  if(mesh.material[8]?.name!=='body')throw Error('레니 원본 몸체 그룹이 일치하지 않습니다.');
  get('LeniB_body');get('LeniB_scalp');
  mesh.material[8].visible=false;rules=[[get('LeniB_inner'),['top','bottom']]];
 }
 const sync=()=>{for(const [mat,parts] of rules)mat.visible=parts.some(p=>wardrobe.hidden.has(p));};
 sync();
 return {parts:wardrobe.parts,hidden:wardrobe.hidden,set(k,h){const ok=wardrobe.set(k,h);if(ok)sync();return ok;},restore(){wardrobe.restore();sync();}};
}
