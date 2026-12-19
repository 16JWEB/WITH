// Shared walkable surface registry. Only explicitly registered floor-like objects
// count as support: walls, furniture, NPCs and ceiling are never auto-promoted.
export function createWalkableGround(base=()=>0){
 const cells=new Map(),large=[],cellSize=8;
 const cell=(v)=>Math.floor(v/cellSize);
 function add(rows=[]){for(const row of rows){
  if(!row||![row.x,row.z,row.y].every(Number.isFinite))continue;
  const circle=Number.isFinite(row.r)&&row.r>0;
  const rx=circle?row.r:row.w/2,rz=circle?row.r:row.d/2;
  if(!Number.isFinite(rx)||!Number.isFinite(rz)||rx<=0||rz<=0)continue;
  const s={x:row.x,z:row.z,y:row.y,rx,rz,circle};
  const x0=cell(s.x-rx),x1=cell(s.x+rx),z0=cell(s.z-rz),z1=cell(s.z+rz);
  if((x1-x0+1)*(z1-z0+1)>64||![x0,x1,z0,z1].every(Number.isSafeInteger)){large.push(s);continue;}
  for(let i=x0;i<=x1;i++)for(let j=z0;j<=z1;j++){
   const key=i+':'+j;if(!cells.has(key))cells.set(key,[]);cells.get(key).push(s);
  }
 }}
 function sample(rows,x,z,y){for(let i=0;i<rows.length;i++){
  const s=rows[i],dx=x-s.x,dz=z-s.z;
  if(s.circle?dx*dx+dz*dz<=s.rx*s.rx:Math.abs(dx)<=s.rx&&Math.abs(dz)<=s.rz)y=Math.max(y,s.y);
 }return y;}
 function heightAt(x,z){
  let y=sample(large,x,z,base(x,z));
  const local=cells.get(cell(x)+':'+cell(z));return local?sample(local,x,z,y):y;
 }
 return {add,heightAt};
}
// Quest state shared by journal, NPC markers and future quest providers.
export function questPresentation(state,ready=false){
 if(state==='done'||state==='learned')return {status:'done',label:'완료'};
 if(state==='active'||state==='accepted'||state==='received')return {status:ready?'reward':'progress',label:ready?'보상 수령 가능':'퀘스트 진행 중'};
 if(state==='available'||state==='new'||state==='none')return {status:'available',label:'수락 가능한 퀘스트'};
 return {status:'hidden',label:''};
}

 // Shared NPC overhead marker. The glow is screen-space only, not an extra world light.
 export function paintQuestMarker(el,presentation){
  if(!el||!presentation)return;
  const status=presentation.status;
  if(el.dataset.status===status)return;
  el.dataset.status=status;
  const glow=status==='available'||status==='reward';
  el.textContent=status==='reward'?'🎁':'📝';
  el.style.filter=glow?'none':'grayscale(1)';
  el.style.background=glow?'#fff3cc':'#e9e9e9';
  el.style.borderColor=glow?'#d6a745':'#aaa';
  el.style.boxShadow=glow?'0 0 9px 3px #ffd35cb3, 0 0 23px 7px #ffc83c65':'0 3px 8px #0003';
  el.style.whiteSpace='nowrap';
  el.getAnimations().forEach(a=>a.cancel());
  el.setAttribute('aria-label',presentation.label);
  el.title=presentation.label;
 }
