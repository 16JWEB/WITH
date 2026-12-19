import {resolveDanceSkeleton} from './shared-dance-retarget.mjs?v=common-dance-369';
import {aimArrest2Arm} from './arrest2-quick-fix.mjs?v=hands1821-roll2';
// Synced source: wide landing/compression 17.33–17.55; hips initiate recovery,
// shoulders and head snap through the opposite diagonal at 17.87–18.13.
// Fraction of hip-to-shoulder length, degrees, and lateral knee-pole fraction.
// Signs are anatomically subject-left/right, not viewport or world axes.
const cues=[
 [17.25,0,0,0,0,0],
 [17.36,.010,-.033,.2,.4,-.021],
 [17.48,.018,-.053,1.0,.7,.026],
 [17.61,.011,-.025,1.3,1.0,.010],
 [17.72,-.008,-.006,1.1,2.0,-.014],
 [17.80,-.004,-.003,-1.8,-.6,.002],
 [17.91,0,0,-4.2,-3.5,0],
 [18.00,0,0,-2.8,-4.8,0],
 [18.09,0,0,3.3,3.2,0],
 [18.17,0,0,3.8,4.9,0],
 [18.32,0,0,2.2,3.0,0],
 [18.53,0,0,0,0,0],
];
export function reboundCue(t){
 if(!(t>cues[0][0]&&t<cues.at(-1)[0]))return null;
 const i=cues.findIndex(k=>t<=k[0]),a=cues[i-1],b=cues[i],u0=(t-a[0])/(b[0]-a[0]),u=u0*u0*(3-2*u0);
 return a.slice(1).map((v,j)=>v+(b[j+1]-v)*u);
}
export function bindArrestRebound(T,rig,limbs){
 const V=()=>new T.Vector3(),Q=()=>new T.Quaternion(),p=b=>b.getWorldPosition(V()),q=b=>b.getWorldQuaternion(Q()),common=(nodes)=>{for(let a=nodes[0];a;a=a.parent)if(nodes.every(n=>desc(n,a)))return a;};
 const desc=(n,a)=>{for(let b=n;b;b=b.parent)if(a===b)return true;return false;};
 const {mapping:m}=resolveDanceSkeleton(rig),usagi=limbs?.length===2;
 const arms=usagi?[...limbs].sort((a,b)=>b.side-a.side).map(l=>l.arm.bones):['L','R'].map(side=>['upperArm','lowerArm','hand'].map(k=>m[k+side]));
 const legs=usagi?[...limbs].sort((a,b)=>b.side-a.side).map(l=>l.leg.bones):['L','R'].map(side=>['thigh','shin','foot'].map(k=>m[k+side]));
 const chainOk=a=>a?.length>=3&&a.slice(0,3).every(Boolean)&&desc(a[1],a[0])&&desc(a[2],a[1]);
 if(!arms.every(chainOk)||!legs.every(chainOk))return null;
 const alt=[];
 if(!usagi){
  const names=new Map((rig.skeleton?.bones??[]).map(b=>[b.name.normalize('NFKC'),b]));
  for(const side of ['左','右']){
   const a=['足','ひざ','足首'].map(n=>names.get(side+n));
   if(chainOk(a)&&!legs.some(l=>l[0]===a[0]))alt.push(a);
  }
 }
 const feet=[...legs,...alt];
 const core=usagi?rig:common([arms[0][0],arms[1][0],m.head].filter(Boolean));
 const root=usagi?rig:common([...arms.flat(),...feet.flat()]);
 if(!root?.parent||!core?.parent||(!usagi&&feet.some(c=>desc(c[0],core))))return null;
 const head=usagi?null:m.head;
 // Usagi has a continuous torso and head, and separate leg groups attached to its root.
 // Rotate only upper shell/arm children about the hips so leg reach is not affected by back/neck sway.
 const upperChildren=usagi?rig.children.filter(o=>!limbs.some(l=>l.leg.group===o)&&!o.isLight&&!o.isAudio&&(o.isMesh||o.isGroup)):[];
 const toes=[m.toeL,m.toeR].filter(Boolean);
 const local=new Map(),nodes=[...new Set([root,core,head,...feet.flat(),...arms.flat(),...upperChildren].filter(Boolean))];
 const setQ=(b,target)=>{b.quaternion.copy(q(b.parent).invert().multiply(target)).normalize();b.updateWorldMatrix(false,true);};
 const stats={applied:0,rejected:0,foot:0,wrist:0,shift:0};
 const reset=()=>{for(const [b,[position,rotation]] of local){b.position.copy(position);b.quaternion.copy(rotation);}rig.updateWorldMatrix(true,true);};
 function clear(){if(local.size){reset();local.clear();}}
 function apply(t){
  clear();const cue=reboundCue(t);if(!cue)return false;
  const [x,y,roll,tilt,kneel]=cue;
  rig.updateWorldMatrix(true,true);
  const neutralHead=head&&q(head),coreQ=q(core),baseRoot=p(root);
  const hs=legs.map(a=>p(a[0])),ss=arms.map(a=>p(a[0]));
  const hip=hs[0].clone().lerp(hs[1],.5),shoulder=ss[0].clone().lerp(ss[1],.5);
  const scale=hip.distanceTo(shoulder),side=ss[0].clone().sub(ss[1]);side.y=0;side.normalize();
  const axis=side.clone().cross(V().set(0,1,0)).normalize();
  if(!(scale>1e-4&&axis.lengthSq()>.9))return false;
  const lockedFeet=feet.map(a=>[p(a[2]),q(a[2]),p(a[1])]),lockedToes=toes.map(p);
  const lockedWrists=arms.map(a=>[p(a[2]),q(a[2]),p(a[1])]);
  for(const b of nodes)local.set(b,[b.position.clone(),b.quaternion.clone()]);
  const byReach=(w)=>{
   reset();
   const travel=side.clone().multiplyScalar(x*scale*w);travel.y+=y*scale*w;
   root.position.copy(root.parent.worldToLocal(baseRoot.clone().add(travel)));root.updateWorldMatrix(false,true);
   const rollQ=Q().setFromAxisAngle(axis,(roll+(usagi?tilt*.42:0))*w*Math.PI/180);
   if(usagi){
    const center=hip.clone().add(travel);
    for(const c of upperChildren){
     const dst=p(c).sub(center).applyQuaternion(rollQ).add(center);
     const rotating=rollQ.clone().multiply(q(c));
     c.position.copy(c.parent.worldToLocal(dst));
     setQ(c,rotating);
    }
   }else{
    setQ(core,rollQ.multiply(coreQ));
   }
   if(head)setQ(head,Q().setFromAxisAngle(axis,tilt*w*Math.PI/180).multiply(neutralHead));
   if(Math.abs(x)+Math.abs(y)+Math.abs(kneel)>1e-7)for(const [i,a] of feet.entries()){
    const [foot,r,knee]=lockedFeet[i],s=i<2?i:(a[0].name.startsWith('左')?0:1);
    const pole=knee.clone().addScaledVector(side,(s===0?1:-1)*kneel*scale*w);
    aimArrest2Arm(T,...a.slice(0,3),foot,1,pole);setQ(a[2],r);
   }
   for(const [i,a] of arms.entries()){
    const [hand,r,elbow]=lockedWrists[i];
    aimArrest2Arm(T,...a.slice(0,3),hand,1,elbow);setQ(a[2],r);
   }
   const foot=Math.max(...feet.map((a,i)=>p(a[2]).distanceTo(lockedFeet[i][0])),0,...toes.map((b,i)=>p(b).distanceTo(lockedToes[i])))/scale;
   const wrist=Math.max(...arms.map((a,i)=>p(a[2]).distanceTo(lockedWrists[i][0])))/scale;
   return {ok:[foot,wrist].every(Number.isFinite)&&foot<=.0010&&wrist<=.0050,foot,wrist,travel};
  };
  let got=byReach(1);
  if(!got.ok){
   let min=0,max=1;
   for(let j=0;j<8;j++){
    const w=(min+max)*.5;
    if(byReach(w).ok)min=w;else max=w;
   }
   if(min<.005){clear();stats.rejected++;return false;}
   got=byReach(min);
  }
  stats.applied++;stats.foot=Math.max(stats.foot,got.foot);stats.wrist=Math.max(stats.wrist,got.wrist);stats.shift=Math.max(stats.shift,got.travel.length()/scale);return true;
 }
 return {apply,clear,stats};
}
