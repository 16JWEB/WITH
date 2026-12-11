// Shared walkable surface registry. Only explicitly registered floor-like objects
// count as support: walls, furniture, NPCs and ceiling are never auto-promoted.
export function createWalkableGround(base=()=>0){
 const surfaces=[];
 function add(rows=[]){for(const row of rows){if(!row||![row.x,row.z,row.y].every(Number.isFinite))continue;if(row.r>0||row.w>0&&row.d>0)surfaces.push({...row});}}
 function heightAt(x,z){let y=base(x,z);for(const s of surfaces){const dx=x-s.x,dz=z-s.z;const inside=s.r>0?dx*dx+dz*dz<=s.r*s.r:Math.abs(dx)<=s.w/2&&Math.abs(dz)<=s.d/2;if(inside)y=Math.max(y,s.y);}return y;}
 return {add,heightAt};
}
// Quest state shared by journal, NPC markers and future quest providers.
export function questPresentation(state,ready=false){
 if(state==='done'||state==='learned')return {status:'done',label:'완료'};
 if(state==='active'||state==='accepted'||state==='received')return {status:ready?'reward':'progress',label:ready?'보상 수령 가능':'퀘스트 진행 중'};
 if(state==='available'||state==='new'||state==='none')return {status:'available',label:'수락 가능한 퀘스트'};
 return {status:'hidden',label:''};
}
