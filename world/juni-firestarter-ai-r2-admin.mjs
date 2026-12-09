// Administrator-only opt-in adapter. No source video or clip is bundled.
const SEGMENTS=[['upperArmR','forearmR'],['forearmR','handR'],['upperArmL','forearmL'],['forearmL','handL'],['thighR','shinR'],['shinR','footR'],['thighL','shinL'],['shinL','footL'],['footR','toeR'],['footL','toeL']];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
const valid=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
const norm=v=>Math.hypot(...v);
const unit=v=>{const n=norm(v);return n>1e-8?v.map(x=>x/n):null;};
export function prepareFirestarterR2(data){
 if(data?.schema!=='with-firestarter-body-directions-r2'||data.fps!==30||data.frames?.length!==481)throw Error('Expected original 481-frame R2 data');
 const frames=data.frames;
 for(let i=0;i<frames.length;i++){
  const r=frames[i];if(r.i!==i||!Number.isFinite(r.t)||Math.abs(r.t-i/30)>1e-4)throw Error('Invalid source timestamp');
  for(const [name] of SEGMENTS){const d=r.directions?.[name];if(!d||!valid(d.v)||!Number.isFinite(d.c)||d.c<0||d.c>1||Math.abs(norm(d.v)-1)>.002)throw Error('Invalid source direction: '+name);}
 }
 function sample(t){
  if(!Number.isFinite(t))throw Error('Invalid playback time');
  const x=clamp(t,0,16)*30,i=Math.floor(x),j=Math.min(i+1,480),u=x-i;
  const result={};
  for(const [name] of SEGMENTS){
   const a=frames[i].directions[name],b=frames[j].directions[name];
   const confidence=Math.min(a.c,b.c),agreement=a.v.reduce((sum,v,k)=>sum+v*b.v[k],0);
   const v=unit(a.v.map((v,k)=>v+(b.v[k]-v)*u));
   // Low-confidence and abrupt opposite directions remain on the baseline.
   const weight=v?smooth((confidence-.5)/.35)*smooth((agreement-.25)/.6):0;
   result[name]={v,weight,confidence};
  }
  return result;
 }
 return {sample,segments:SEGMENTS.map(x=>x.slice()),duration:16};
}
// Caller supplies a separately calibrated model-to-rig direction transform.
// Existing base pose must be restored before every call, even when seeking.
export function createFirestarterR2Retarget(T,target,data,applyBase,modelToRig){
 if(typeof applyBase!=='function'||typeof modelToRig!=='function')throw Error('Baseline and calibrated axis transform required');
 const src=prepareFirestarterR2(data),bones=target.rig.bones;
 for(const [name,child] of src.segments)if(!bones[name]||!bones[child])throw Error('Missing rig segment '+name);
 const v=()=>new T.Vector3(),q=()=>new T.Quaternion(),pos=n=>n.getWorldPosition(v()),wq=n=>n.getWorldQuaternion(q());
 function apply(t){
  const base=applyBase(t),sample=src.sample(t);let driven=0;target.group.updateMatrixWorld(true);
  for(const [name,child] of src.segments){
   const d=sample[name];if(!d.v||d.weight<=0)continue;
   const mapped=modelToRig(d.v.slice());if(!valid(mapped)||norm(mapped)<1e-8)throw Error('Invalid calibrated direction');
   const a=bones[name],b=bones[child],current=pos(b).sub(pos(a));if(current.lengthSq()<1e-10)continue;
   const goal=new T.Vector3(...mapped).normalize();
   const correction=q().setFromUnitVectors(current.normalize(),goal);
   const next=q().slerp(correction,d.weight).multiply(wq(a));
   a.quaternion.copy(wq(a.parent).invert().multiply(next)).normalize();
   a.updateMatrixWorld(true);driven++;
  }
  target.group.updateMatrixWorld(true);target.rig.skeleton.update();
  return {...base,aiR2DrivenSegments:driven,aiR2Scope:'body directions only; floor, root, hand and head orientation not solved'};
 }
 return {apply};
}
