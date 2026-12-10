import {createProfile} from './profiles.mjs';
import {createSkeleton} from './skeleton.mjs';
function checkProfiles(createProfile,createSkeleton=null){
 let n=0;const check=(v,msg)=>{if(!v)throw Error(msg);n++;};
 const ps=["male","female","usagi"].map(id=>createProfile(id));
 const core=new Map(ps[0].joints.map(j=>[j.id,j.parent]));
 check(core.size===67,"human 67");
 for(const p of ps){
  check(p.joints.length===(p.profile==="usagi"?75:67),"count");
  check(new Set(p.joints.map(j=>j.id)).size===p.joints.length,"unique");
  const map=new Map(p.joints.map(j=>[j.id,j]));
  for(const [id,parent] of core)check(map.get(id)?.parent===parent,"common semantic topology");
  for(const j of p.joints){check(j.offset.every(Number.isFinite),"finite");check(j.parent===null||map.has(j.parent),"parent");}
  for(const j of p.joints.filter(j=>j.id.endsWith("L"))){const r=map.get(j.id.slice(0,-1)+"R");check(r&&j.offset.every((v,i)=>Math.abs(v-r.offset[i]*(i===0?-1:1))<1e-10),"mirror");}
  if(createSkeleton){const s=createSkeleton(p),rest=s.forward();for(const side of ["L","R"])check(Math.abs(rest["toe"+side].position[1])<1e-9,"floor marker");
   for(let i=0;i<36;i++){const a=i*Math.PI/36,q=[0,0,Math.sin(a),Math.cos(a)],f=s.forward({upperArmL:q,thighR:q});for(const j of p.joints.filter(j=>j.parent!==null)){const x=f[j.id].position,y=f[j.parent].position;check(Math.abs(Math.hypot(...x.map((v,k)=>v-y[k]))-Math.hypot(...j.offset))<1e-9,"length sweep");}}
  }
 }
 check(ps[0].proportions.upperArm>ps[2].proportions.upperArm,"short mascot arms");
 check(ps[2].joints.some(j=>j.id==="ear3L")&&ps[2].joints.some(j=>j.id==="tail2"),"extensions");
 const custom=createProfile("female",{upperArm:.33});check(custom.proportions.upperArm===.33&&ps[1].proportions.upperArm!==.33,"custom dimensions");
 for(const [id,over] of [["unknown",{}],["male",{shin:0}],["male",{extra:1}],["male",{pelvis:1}]]){let failed=false;try{createProfile(id,over)}catch{failed=true}check(failed,"invalid input");}
 return n;
}
console.log('A1 profile assertions passed:',checkProfiles(createProfile,createSkeleton));
