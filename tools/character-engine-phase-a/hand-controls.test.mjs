import {createHandControls} from './hand-controls.mjs';
import {createProfile} from './profiles.mjs';
import {createSkeleton} from './skeleton.mjs';
function verifyHands(createHandControls,createProfile=null,createSkeleton=null){
 let checks=0;const check=(v,m)=>{if(!v)throw Error(m);checks++;};
 const near=(a,b)=>a.length===b.length&&a.every((x,i)=>Math.abs(x-b[i])<1e-9);
 const norm=a=>Math.hypot(...a),dot=(a,b)=>a.reduce((x,v,i)=>x+v*b[i],0);
 const reject=f=>{let ok=false;try{f()}catch{ok=true}check(ok,"reject invalid");};
 for(const id of ["male","female","usagi"]){
  const h=createHandControls(id),digits=Object.fromEntries(["thumb","index","middle","ring","pinky"].map(f=>[f,[[25,10,5],[40,0,0],[30,0,0]]]));
  const input={digits,wrist:[20,-10,4],forearm:[60,45]};
  const l=h.pose("L",input),r=h.pose("R",input);
  check(Object.keys(l.joints).length===17,"15 digits + wrist + forearm");
  for(const [n,q] of Object.entries(l.joints)){check(Math.abs(norm(q)-1)<1e-9,"unit");check(near([q[0],-q[1],-q[2],q[3]],r.joints[n.slice(0,-1)+"R"]),"mirror");}
  const single=h.pose("L",{digits:{index:[null,[60,0,0],null]}});
  check(Object.keys(single.joints).join()==="index2L","sparse independent joint");
  const capped=h.pose("R",{digits:{thumb:[[999,-999,999],null,null]},wrist:[999,-999,999],forearm:[999,999]});
  check(near(capped.limits.thumb1R,[45,-35,35]),"thumb cap");
  check(near(capped.limits.handR,[80,-25,8]),"wrist cap");
  check(near(capped.limits.forearmR,[150,85]),"forearm cap");
  check(capped.clamped.length===3,"clamp reported");
  reject(()=>h.pose("X"));reject(()=>h.pose("L",{digits:{other:[null,null,null]}}));reject(()=>h.pose("L",{wrist:[0,NaN,0]}));reject(()=>h.pose("L",{digits:{index:[[0,0,0]]}}));reject(()=>h.palmFrame("L",[0,0,0,0]));
  for(let i=0;i<360;i+=5){
   const t=i*Math.PI/180/2,q=[Math.sin(t),0,0,Math.cos(t)],p=h.palmFrame("L",q),p2=h.palmFrame("L",q.map(v=>-v));
   for(const v of Object.values(p))check(Math.abs(norm(v)-1)<1e-9,"unit basis");
   check(Math.abs(dot(p.longitudinal,p.normal))<1e-9&&Math.abs(dot(p.normal,p.across))<1e-9&&Math.abs(dot(p.longitudinal,p.across))<1e-9,"orthogonal");
   check(near(p.normal,p2.normal),"sign invariant");
   check(near(p.normal,[0,-Math.cos(2*t),-Math.sin(2*t)]),"true 3D palm rotation");
  }
  if(createProfile&&createSkeleton){
   const def=createProfile(id),s=createSkeleton(def),rest=s.forward();
   for(const side of ["L","R"]){
    const pose=h.pose(side,{digits:{index:[[70,0,0],[70,0,0],[60,0,0]]}}),p=s.forward(pose.joints);
    check(p["index3"+side].position[1]<rest["index3"+side].position[1],"flex toward palm");
    check(near(p["middle3"+side].position,rest["middle3"+side].position),"no unintended neighbor motion");
    const q=h.pose(side,{forearm:[0,70],wrist:[0,0,0]}),f=s.forward(q.joints),palm=h.palmFrame(side,f["hand"+side].rotation);
    check(Math.abs(palm.normal[2])>.9,"pronation rotates actual palm normal");
    check(near(f["hand"+side].position,rest["hand"+side].position),"axial rotation retains wrist position");
    for(const j of def.joints.filter(j=>j.parent!==null)){const a=p[j.id].position,b=p[j.parent].position;check(Math.abs(norm(a.map((v,i)=>v-b[i]))-norm(j.offset))<1e-9,"bone length");}
   }
  }
 }
 return checks;
}
console.log('A02a hand controls assertions passed:',verifyHands(createHandControls,createProfile,createSkeleton));
