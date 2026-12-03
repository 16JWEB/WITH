// Magic dance is a visual-only rig animation, preserving the player's collision position.
export const DANCE={id:'magic-dance',name:'마법 춤형',duration:5};
const clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>{x=clamp(x);return x*x*(3-2*x)};
const mix=(a,b,t)=>a+(b-a)*t,TAU=Math.PI*2;
// Pose channels: lateral sway, lift, roll, forward lean, spin, arm raises, foot lifts.
const keys=[
 [0,0,0,0,0,0,0,0,0,0],
 [.32,0,-.025,0,.045,0,.26,.26,0,0],
 [.72,-.055,.045,.09,.015,-.09,.43,.26,.055,0],
 [1,0,0,0,0,0,.33,.33,0,0],
 [1.25,-.15,.08,.13,-.04,-.13,.95,.25,.12,0],
 [1.55,-.12,.025,.095,.02,-.08,.74,.22,0,0],
 [1.82,.02,.10,-.035,-.03,.02,.38,.48,0,.075],
 [2,.03,0,-.02,0,.02,.33,.33,0,0],
 [2.25,.15,.08,-.13,-.04,.13,.25,.95,0,.12],
 [2.55,.12,.025,-.095,.02,.08,.22,.74,0,0],
 [2.82,-.02,.10,.035,-.03,-.02,.48,.38,.075,0],
 [3,0,0,0,0,0,.45,.45,0,0],
 [3.82,0,.17,0,-.035,TAU,.82,.82,.04,.04],
 [4,0,.12,0,-.03,TAU,.95,.95,0,0]
];
export function dancePose(seconds){
 const t=Math.max(0,Math.min(4,seconds));let i=1;while(i<keys.length-1&&t>keys[i][0])i++;
 const a=keys[i-1],b=keys[i],f=ease((t-a[0])/(b[0]-a[0]));
 const v=a.slice(1).map((x,j)=>mix(x,b[j+1],f));const w=ease(t/.32),flutter=w*(1-ease((t-3.65)/.35)),rhythm=Math.sin(t*TAU*2);
 const spinning=t>=3&&t<3.82,spinProgress=spinning?(t-3)/.82:0;
 const bounce=spinning?.12*Math.sin(Math.PI*spinProgress):flutter*.018*(1+Math.cos(t*TAU*2));
 return {x:v[0],y:v[1]+bounce,roll:v[2],tilt:v[3],yaw:v[4],arms:[v[5],v[6]],feet:[v[7],v[8]],ear:w*.06*rhythm*(1-ease((t-3.7)/.3)),squash:flutter*.018*rhythm,smile:w>.15?3:0};
}
export function createDanceController({rig,arms,feet,ears,setExpression}){
 const nodes=[rig,...arms,...feet,...ears],rest=nodes.map(n=>({p:n.position.clone(),r:n.rotation.clone(),s:n.scale.clone()}));
 function neutral(){nodes.forEach((n,i)=>{n.position.copy(rest[i].p);n.rotation.copy(rest[i].r);n.scale.copy(rest[i].s)});}
 function reset(){neutral();setExpression(0);}
 function apply(t){neutral();const p=dancePose(t);rig.position.x+=p.x;rig.position.y+=p.y;rig.rotation.x+=p.tilt;rig.rotation.z+=p.roll;rig.rotation.y+=p.yaw;rig.scale.set(1-p.squash*.45,1+p.squash,1-p.squash*.45);
  for(let i=0;i<2;i++){const side=i?1:-1,raise=p.arms[i];arms[i].position.x+=side*.13*raise;arms[i].position.y+=.37*raise;arms[i].position.z+=.10*raise;arms[i].rotation.z+=side*raise*.9;arms[i].rotation.x-=raise*.32;feet[i].position.y+=p.feet[i];feet[i].position.z+=p.feet[i]*.48;feet[i].rotation.x-=p.feet[i]*1.5;ears[i].rotation.z+=side*p.ear+p.roll*.45;ears[i].rotation.x+=p.ear*.5;}
  setExpression(p.smile);return p;
 }
 return {apply,reset};
}
// Persist the previous cast through same-tab map navigation. If storage is blocked, memory fallback works within the page.
export function chooseCastMotion(ids,last,random=Math.random){const eligible=ids.filter(id=>id!==last),pool=eligible.length?eligible:ids;if(!pool.length)throw Error('No cast motions');return pool[Math.min(pool.length-1,Math.max(0,Math.floor(random()*pool.length)))];}
