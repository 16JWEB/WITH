import {NEON_FACE_DATA as data} from './neon-face-companion-data.mjs';

const tracks=new Map([['duet-a',data.roles.A],['duet-b',data.roles.B]]);
const zero=Object.freeze([0,0,0,0,0,0]);
const unit=x=>Math.max(0,Math.min(1,x));
const smooth=x=>x*x*(3-2*x);
export function neonFaceWeights(id,t){
 const runs=tracks.get(id);
 if(!runs||!Number.isFinite(t))return zero;
 const f=(t-data.offset)*data.fps;
 for(const {first,weights} of runs){
  if(f<first)break;
  const x=f-first,last=weights.length-1;
  if(x>last)continue;
  const i=Math.floor(x),k=Math.min(i+1,last),a=x-i;
  // Taper inside an observed run, never carry weights into a missing frame.
  const fade=smooth(unit(Math.min(x,last-x)/Math.min(1.5,last*.5)));
  return weights[i].map((v,j)=>fade*(v*(1-a)+weights[k][j]*a)/255);
 }
 return zero;
}

const mmdProfiles={
 open:['\u3042'],
 pucker:['\u3046'],
 smile:['\u306b\u3084\u308a'],
 blink:['\u307e\u3070\u305f\u304d']
};
function pick(dict,choices,weights){
 return choices.map(n=>Object.hasOwn(dict,n)?dict[n]:null).find(i=>Number.isInteger(i)&&i>=0&&i<weights.length&&Number.isFinite(weights[i]));
}

export function bindNeonFaceCompanion(rig,id){
 if(!tracks.has(id)||!rig?.traverse)return null;
 const channels=[];
 const capture=(mesh,names,read)=>{
  const dict=mesh.morphTargetDictionary,weights=mesh.morphTargetInfluences;
  const index=pick(dict,names,weights);
  if(index==null)return false;
  channels.push({weights,index,baseline:weights[index],read});
  return true;
 };
 rig.traverse(mesh=>{
  if(!mesh.morphTargetDictionary||!mesh.morphTargetInfluences)return;
  // Names only. Do not guess anonymous numbered targets or use body bones
  // as a replacement for unsupported faces.
  capture(mesh,['jawOpen','mouthOpen','Fcl_MTH_A',...mmdProfiles.open],a=>a[0]);
  capture(mesh,['mouthPucker','Fcl_MTH_U',...mmdProfiles.pucker],a=>a[1]);
  const sml=capture(mesh,['mouthSmileLeft'],a=>a[2]);
  const smr=capture(mesh,['mouthSmileRight'],a=>a[3]);
  if(!sml&&!smr)capture(mesh,['Fcl_MTH_Fun',...mmdProfiles.smile],a=>(a[2]+a[3])*.5);
  const bl=capture(mesh,['eyeBlinkLeft','Fcl_EYE_Close_L'],a=>a[4]);
  const br=capture(mesh,['eyeBlinkRight','Fcl_EYE_Close_R'],a=>a[5]);
  if(!bl&&!br)capture(mesh,['Fcl_EYE_Close',...mmdProfiles.blink],a=>(a[4]+a[5])*.5);
 });
 if(!channels.length)return null;
 return {
  channels:channels.length,
  apply(t){
   const w=neonFaceWeights(id,t);
   for(const c of channels)c.weights[c.index]=c.baseline+(1-c.baseline)*c.read(w);
  },
  dispose(){for(const c of channels)c.weights[c.index]=c.baseline;}
 };
}
