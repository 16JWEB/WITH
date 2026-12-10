import {createBodyControls} from './body-controls.mjs';
import {createProfile} from './profiles.mjs';
import {createSkeleton} from './skeleton.mjs';
function verifyBody(createBodyControls,createProfile=null,createSkeleton=null){
 let checks=0;const check=(v,m)=>{if(!v)throw Error(m);checks++;};
 const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),near=(a,b)=>Math.abs(dot(a,b))>1-1e-8,aa=(a,d)=>[...a.map(v=>v*Math.sin(d*Math.PI/360)),Math.cos(d*Math.PI/360)];
 const mirror=q=>[q[0],-q[1],-q[2],q[3]],reject=fn=>{let ok=false;try{fn()}catch{ok=true}check(ok,"reject");};
 for(const id of ["male","female","usagi"]){
  const c=createBodyControls(id);check(Object.keys(c.rules).length===21,"body channels");
  for(const [n,r] of Object.entries(c.rules)){
   for(const [axis,range] of [[r.axis,r.tr],[r.u,r.ur],[r.v,r.vr]])for(const angle of [range[0]-20,range[0],0,range[1],range[1]+20,180]){
    const q=aa(axis,angle),p=c.constrain(n,q);
    check(Math.abs(Math.hypot(...p.q)-1)<1e-9,"unit quaternion");
    check(near(p.q,c.constrain(n,q.map(v=>-v)).q),"sign invariant "+n);
    check(near(p.q,c.constrain(n,p.q).q),"idempotent "+n);
    check(p.swing[0]>=r.ur[0]-1e-8&&p.swing[0]<=r.ur[1]+1e-8&&p.swing[1]>=r.vr[0]-1e-8&&p.swing[1]<=r.vr[1]+1e-8&&p.twist>=r.tr[0]-1e-8&&p.twist<=r.tr[1]+1e-8,"range");
    check(Number.isFinite(p.errorDeg),"residual finite");
    if(n.endsWith("L"))check(near(mirror(p.q),c.constrain(n.slice(0,-1)+"R",mirror(q)).q),"bilateral symmetry "+n+" "+angle);
   }
  }
  const a=c.pose({upperArmL:aa([0,0,1],80)},{autoShoulder:true});
  check(a.shoulder.L.scapulaLift>20,"scapular rhythm");check(a.shoulder.L.orientationErrorDeg<1e-5,"orientation compensation");
  const b=c.pose({upperArmR:aa([0,0,-1],80)},{autoShoulder:true});
  check(near(mirror(a.joints.upperArmL),b.joints.upperArmR),"mirrored arm");check(near(mirror(a.joints.scapulaL),b.joints.scapulaR),"mirrored scapula");
  check(Object.keys(c.pose({upperArmL:aa([0,0,1],80)}).joints).length===1,"no implicit shoulder");
  reject(()=>c.pose({upperArmL:aa([0,0,1],80),clavicleL:[0,0,0,1]},{autoShoulder:true}));reject(()=>c.constrain("index1L",[0,0,0,1]));reject(()=>c.constrain("head",[0,0,0,0]));
  if(createProfile&&createSkeleton){
   const def=createProfile(id),s=createSkeleton(def),p=s.forward(a.joints);
   for(const j of def.joints.filter(j=>j.parent!==null)){const x=p[j.id].position,y=p[j.parent].position;check(Math.abs(Math.hypot(...x.map((v,i)=>v-y[i]))-Math.hypot(...j.offset))<1e-9,"FK lengths");}
   check(near(p.upperArmL.rotation,aa([0,0,1],80)),"world arm orientation");
  }
 }
 return checks;
}
console.log('A02b body controls assertions passed:',verifyBody(createBodyControls,createProfile,createSkeleton));
