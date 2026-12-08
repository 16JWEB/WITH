// Isolated V2-7 visual trial: uncalibrated screen-space source candidates, not approved choreography.
import {createConnectedShell} from './human-shell-connected-v1-admin.js';
import {aimFixedBone,fixedBoneCandidates} from './human-dance-fixed-limb-depth-v2-admin.mjs';
const chains=[['upperArmL','forearmL',0,1,1],['forearmL','handL',1,2,1],['upperArmR','forearmR',3,4,1],['forearmR','handR',4,5,1],['thighL','shinL',6,7,1],['shinL','footL',7,8,-1],['thighR','shinR',9,10,1],['shinR','footR',10,11,-1]];
const F=['thumb','index','middle','ring','pinky'];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function createV27Trial(T,data){
 const t=createConnectedShell(T).character(),r=t.rig,b=r.bones,V=()=>new T.Vector3(),Q=()=>new T.Quaternion();
 t.group.updateMatrixWorld(true);
 const rest=r.skeleton.bones.map(n=>({n,p:n.position.clone(),s:n.scale.clone(),q:n.quaternion.clone()}));
 const axis=(name,child)=>b[child].getWorldPosition(V()).sub(b[name].getWorldPosition(V())).applyQuaternion(b[name].getWorldQuaternion(Q()).invert());
 const axes=chains.map(([n,c])=>axis(n,c)),lengths=axes.map(a=>a.length());
 const handAxes=Object.fromEntries(['L','R'].map(s=>[s,axis('hand'+s,'middle1'+s)]));
 const footAxes=Object.fromEntries(['L','R'].map(s=>[s,axis('foot'+s,'toe'+s)]));
 const segments=[[350,378],[478,490]];
 const anchors=segments.map(([a,z])=>Object.entries(data.anchors).filter(([f,p])=>+f>=a&&+f<=z&&p.length===12&&p.every(q=>q&&q.every(Number.isFinite))).map(([f,p])=>[+f,p]).sort((a,b)=>a[0]-b[0]));
 if(data.source_sha256!=='7d874fb1b11dab4e45e1a8327aa60fc87486dfc936a2cea4f1149db4ed5f5feb'||anchors.some((a,i)=>a[0][0]!==segments[i][0]||a.at(-1)[0]!==segments[i][1]))throw Error('bad source candidates');
 const scale=1.10*Math.max(...anchors.flatMap(a=>a.flatMap(([,p])=>chains.map(([, ,j,k],i)=>Math.hypot(p[k][0]-p[j][0],p[k][1]-p[j][1])/lengths[i]))));
 const midpoint=(a,c)=>[(a[0]+c[0])/2,(a[1]+c[1])/2];
 function rotate(n,x,y,z){b[n].quaternion.setFromEuler(new T.Euler(x,y,z,'XYZ'));}
 function aim(n,a,d){aimFixedBone(T,b[n],a,b[n].parent.getWorldQuaternion(Q()),d);t.group.updateMatrixWorld(true);}
 function sample(f){
  const ai=segments.findIndex(([a,z])=>f>=a&&f<=z);if(ai<0)throw Error('unreviewed segment');
  const rows=anchors[ai];let i=0;while(i<rows.length-2&&f>rows[i+1][0])i++;
  const [a,p]=rows[i],[z,q]=rows[i+1],u=(f-a)/(z-a),v=p.map((j,k)=>j.map((x,h)=>x+(q[k][h]-x)*u));
  return {ai,rows,p:v,endpoints:[p,q],phase:u,anchor:rows.some(([f0])=>f0===f)};
 }
 function apply(f){
  const {ai,rows,p,anchor,endpoints,phase}=sample(f);
  for(const {n,q} of rest)n.quaternion.copy(q);
  t.group.position.set(0,0,0);
  const hip=midpoint(p[6],p[9]),shoulder=midpoint(p[0],p[3]),h0=midpoint(rows[0][1][6],rows[0][1][9]);
  const lean=clamp(-Math.atan2(shoulder[0]-hip[0],hip[1]-shoulder[1]),-.4,.4);
  const hipRoll=clamp(-Math.atan2(p[9][1]-p[6][1],p[9][0]-p[6][0]),-.25,.25);
  const shoulderRoll=clamp(-Math.atan2(p[3][1]-p[0][1],p[3][0]-p[0][0]),-.5,.5);
  rotate('pelvis',0,0,hipRoll);rotate('spine',0,0,(lean-hipRoll)*.4);rotate('spine2',0,0,(lean-hipRoll)*.35);rotate('chest',0,0,(lean-hipRoll)*.25);rotate('upperChest',0,0,(shoulderRoll-lean)*.5);
  t.group.position.x=clamp((hip[0]-h0[0])/scale,-.45,.45);
  t.group.updateMatrixWorld(true);
  for(const [i,[n,c,a,d,sign]] of chains.entries()){
   // Per-chain screen length ratios and posture-specific caps are depth priors, not measured Z.
   const longest=Math.max(...rows.map(([,q])=>Math.hypot(q[d][0]-q[a][0],q[d][1]-q[a][1])));
   const cap=ai===0?(i<4?.32:.14):(i===7?.76:i===5?.48:i<4?.38:.25);
   function direction(q){
    const dx=q[d][0]-q[a][0],dy=q[d][1]-q[a][1],len=Math.hypot(dx,dy);
    if(len<1e-6||longest<1e-6)throw Error('degenerate limb anchor');
    const z=Math.min(cap,Math.sqrt(Math.max(0,1-(len/longest)**2)))*(i===1||i===3||i===5||i===7?-1:1),planar=Math.sqrt(1-z*z);
    return V().set(dx/len*planar,-dy/len*planar,z);
   }
   // Interpolate unit directions, not wrist coordinates that can pass through the elbow.
   const A=direction(endpoints[0]),B=direction(endpoints[1]);
   const turn=Q().setFromUnitVectors(A,B);
   const dir=A.applyQuaternion(Q().slerp(turn,phase)).multiplyScalar(lengths[i]);
   aim(n,axes[i],dir.toArray());
  }
  // Only near actual hand/foot candidates. Fades to neutral are explicit inferred transitions.
  let activeHands=0,activeFeet=0;
  for(const row of data.rows){
   const w=Math.max(0,1-Math.abs(row.frame-f)/2);if(!w)continue;
   for(const h of row.hands??[]){
    const s=h.side===0?'L':'R',pts=h.points;
    if(pts.length!==21)continue;
    const a=handAxes[s],d=V().set(pts[9][0]-pts[0][0],pts[0][1]-pts[9][1],0);
    if(d.length()<1e-6)continue;
    const n=b['hand'+s],q0=n.quaternion.clone();aim('hand'+s,a,d.normalize().multiplyScalar(a.length()).toArray());n.quaternion.slerpQuaternions(q0,n.quaternion.clone(),w);
    // Screen-space flex proxy only, not anatomical 3D finger rotations.
    for(const [j,name] of F.entries())for(let k=1;k<=3;k++){
     const i=1+j*4+k-1,A=pts[k===1?0:i-1],B=pts[i],C=pts[i+1];
     const u=V().set(B[0]-A[0],B[1]-A[1],0),v=V().set(C[0]-B[0],C[1]-B[1],0);
     if(u.length()>1e-5&&v.length()>1e-5)rotate(name+k+s,0,0,(s==='L'?1:-1)*clamp(u.angleTo(v),0,1.25)*w);
    }
    activeHands++;
   }
   for(const foot of row.feet??[]){
    const s=foot.side===0?'L':'R',a=footAxes[s],d=V().set((foot.toe[0]-foot.heel[0])*.02,clamp((foot.heel[1]-foot.toe[1])*.01,-.3,.3),1).normalize().multiplyScalar(a.length());
    const n=b['foot'+s],q0=n.quaternion.clone();aim('foot'+s,a,d.toArray());n.quaternion.slerpQuaternions(q0,n.quaternion.clone(),w);activeFeet++;
   }
  }
  t.group.updateMatrixWorld(true);r.skeleton.update();
  const pos=t.mesh.geometry.attributes.position,v=V();let low=Infinity;
  for(let i=0;i<pos.count;i++){t.mesh.applyBoneTransform(i,v.fromBufferAttribute(pos,i)).applyMatrix4(t.mesh.matrixWorld);if(!Number.isFinite(v.x+v.y+v.z))throw Error('nonfinite mesh');low=Math.min(low,v.y);}
  // Jump proxy only for the reviewed jump segment; no physical contact inference.
  const jump=ai===1?clamp((Math.max(rows[0][1][8][1],rows[0][1][11][1])-Math.max(p[8][1],p[11][1]))/scale,0,.22):0;
  t.group.position.y=jump-low;t.group.updateMatrixWorld(true);r.skeleton.update();
  const lengthError=Math.max(...chains.map(([n,c],i)=>Math.abs(b[n].getWorldPosition(V()).distanceTo(b[c].getWorldPosition(V()))-lengths[i])));
  if(rest.some(({n,p,s})=>!n.position.equals(p)||!n.scale.equals(s)))throw Error('bone offsets or scale changed');
  return {frame:f,segment:ai,anchor,activeHands,activeFeet,jump,rootX:t.group.position.x,lengthError,vertices:pos.count};
 }
 return {target:t,apply,segments,scale,dispose:()=>t.dispose()};
}
