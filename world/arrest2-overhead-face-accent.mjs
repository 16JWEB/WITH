// Exact frame matches from original ARREST_A_02 at 30fps, offset +11.666625 s.
// Timing is observed; depth separations are conservative retarget targets in shoulder widths.
// Narrow follow-up to the five approved reference frames, not the old global overhead candidate.
import {aimArrest2Arm} from './arrest2-quick-fix.mjs?v=hands1821-roll2';
export const ARREST_OVERHEAD_MATCHES=Object.freeze([26.8,27.6,28,30,31.2]);
const sections=[
 [[26.67,0,0,0],[26.8,.16,0,.78],[27.22,.12,0,.78],[27.58,.085,0,.68],[27.78,-.07,1.0,.66],[28,-.105,3.7,.82],[28.13,-.08,.2,.64],[28.23,0,0,0]],
 [[29.84,0,0,0],[30,.07,0,.70],[30.44,.09,0,.70],[30.63,.03,0,.56],[30.84,.15,0,.72],[31.04,.17,1.0,.80],[31.2,.205,3.9,.83],[31.37,.13,0,.68],[31.49,0,0,0]]
];
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const smooth=x=>x*x*(3-2*x);
export function overheadFaceAccent(t){
 if(!Number.isFinite(t))return {depth:0,lift:0,weight:0};
 for(const keys of sections){
  if(t<=keys[0][0]||t>=keys.at(-1)[0])continue;
  for(let i=1;i<keys.length;i++){
   const b=keys[i];if(t>b[0])continue;
   const a=keys[i-1],u=smooth((t-a[0])/(b[0]-a[0]));
   return {depth:a[1]+(b[1]-a[1])*u,lift:a[2]+(b[2]-a[2])*u,weight:a[3]+(b[3]-a[3])*u};
  }
 }
 return {depth:0,lift:0,weight:0};
}
export function bindArrestOverheadFaceAccent(T,rig){
 if(!rig)return null;
 const all=new Map();
 const put=b=>{if(b?.name)all.set(b.name.normalize('NFKC'),b)};
 for(const b of rig.skeleton?.bones??[])put(b);
 rig.traverse?.(b=>{if(b.isBone)put(b)});
 const find=(...keys)=>keys.map(k=>all.get(k)).find(Boolean);
 const neck=find('首','J_Bip_C_Neck'),head=find('頭','J_Bip_C_Head'),hip=find('腰','下半身','J_Bip_C_Hips');
 const arms=[['左','L'],['右','R']].map(([n,v])=>[
  find(n+'腕','J_Bip_'+v+'_UpperArm'),find(n+'ひじ','J_Bip_'+v+'_LowerArm'),find(n+'手首','J_Bip_'+v+'_Hand')
 ]);
 if(!neck||!head||!hip||arms.some(a=>a.some(b=>!b)))return null;
 const V=()=>new T.Vector3(),Q=()=>new T.Quaternion(),p=b=>b.getWorldPosition(V());
 const saved=new Map(),world=b=>b.getWorldQuaternion(Q());
 const setWorld=(b,q)=>{b.quaternion.copy(b.parent.getWorldQuaternion(Q()).invert().multiply(q)).normalize();b.updateWorldMatrix(false,true)};
 function clear(){
  if(!saved.size)return;
  for(const [b,q] of saved)b.quaternion.copy(q);
  saved.clear();rig.updateWorldMatrix(true,true);
 }
 function apply(t){
  const {depth,lift,weight}=overheadFaceAccent(t);if(!weight)return;
  rig.updateWorldMatrix(true,true);
  const left=p(arms[0][0]),right=p(arms[1][0]),sc=left.distanceTo(right);
  if(sc<1e-6)return;
  const x=left.clone().sub(right).normalize(),up=p(neck).sub(p(hip));
  up.addScaledVector(x,-up.dot(x)).normalize();
  const forward=x.clone().cross(up).normalize();
  if(up.lengthSq()<.9||forward.lengthSq()<.9)return;
  const headCenter=p(head);
  const wrists=arms.map(a=>p(a[2])),inHeadBand=wrists.every(v=>v.clone().sub(headCenter).dot(up)>-.16*sc);
  if(inHeadBand){
   const current=wrists[0].clone().sub(wrists[1]).dot(forward)/sc;
   const needed=clamp(depth-current,-.32,.32)*weight;
   for(const [i,a] of arms.entries()){
    const [upper,elbow,wrist]=a,sgn=i===0?1:-1,at=wrists[i],offset=at.clone().sub(headCenter);
    // Keep head-side separation while moving in depth; never lower a hand into the hair.
    const side=offset.dot(x)*sgn,raise=Math.max(0,.32-offset.dot(up)/sc)*sc;
    const y=Math.min(raise,.12*sc)*weight,spread=Math.min(Math.max(0,.40*sc-side),.15*sc)*weight;
    if(Math.abs(needed)<.012&&y+spread<.002*sc)continue;
    const desired=at.clone().addScaledVector(forward,sgn*needed*sc/2).addScaledVector(up,y).addScaledVector(x,sgn*spread);
    const wristWorld=world(wrist);
    for(const b of a)saved.set(b,b.quaternion.clone());
    const existingPole=p(elbow).addScaledVector(x,sgn*.045*sc);
    aimArrest2Arm(T,upper,elbow,wrist,desired,1,existingPole);
    setWorld(wrist,wristWorld);
   }
  }
  // Head only, so the hands don't follow the small nod. Keep authored yaw and roll.
  if(lift>.01){
   saved.set(head,head.quaternion.clone());
   setWorld(head,world(head).premultiply(Q().setFromAxisAngle(x,-lift*Math.PI/180)));
  }
  rig.updateWorldMatrix(true,true);
 }
 return {apply,clear};
}
