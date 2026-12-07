// V5+ admin-only evidence-led timing and displayed-mesh palm support candidate.
const D=Math.PI/180,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
export const ACCENTS=Object.freeze([
 {authored:6.87,transient:6.90,strength:.2902743248,side:'L'},
 {authored:7.18,transient:7.12,strength:.8884774423,side:'R'},
 {authored:7.53,transient:7.57,strength:.9143352268,side:'L'},
 {authored:7.79,transient:7.81,strength:.3798897438,side:'L'},
 {authored:8.01,transient:8.04,strength:.4885687083,side:'R'}
]);
// Monotone piecewise linear map preserves endpoints and the measured overall
// offset. Transients are candidates, not proven choreography landmarks.
export function accentTime(t){
 const keys=[[6.60,6.60],...ACCENTS.map(a=>[a.transient,a.authored]),[8.30,8.30]];
 if(t<=keys[0][0]||t>=keys.at(-1)[0])return t;
 let i=0;while(t>keys[i+1][0])i++;
 const a=keys[i],b=keys[i+1],u=(t-a[0])/(b[0]-a[0]);return a[1]+(b[1]-a[1])*u;
}
export function createFinalDetail(T,target){
 const r=target.rig,mesh=target.mesh,g=mesh.geometry,p=g.attributes.position,si=g.attributes.skinIndex,sw=g.attributes.skinWeight,b=r.bones,V=(...a)=>new T.Vector3(...a),Q=()=>new T.Quaternion(),v=V();
 const update=()=>{target.group.updateMatrixWorld(true);r.skeleton.update();},pos=n=>n.getWorldPosition(V()),ori=n=>n.getWorldQuaternion(Q());
 const palm={L:[],R:[]};
 for(const s of ['L','R']){const id=r.skeleton.bones.indexOf(b['hand'+s]);for(let i=0;i<p.count;i++){let w=0;for(let k=0;k<4;k++)if(si.getComponent(i,k)===id)w+=sw.getComponent(i,k);if(w>.75)palm[s].push(i);}}
 const scan=ids=>{let y=Infinity;for(const i of ids) {mesh.applyBoneTransform(i,v.fromBufferAttribute(p,i)).applyMatrix4(mesh.matrixWorld);y=Math.min(y,v.y);}return y;};
 const all=Array.from({length:p.count},(_,i)=>i);
 const setQ=(n,q)=>{n.quaternion.copy(ori(n.parent).invert().multiply(q)).normalize();n.updateMatrixWorld(true);};
 const align=(n,ch,goal)=>{const u=pos(ch).sub(pos(n)),w=goal.clone().sub(pos(n));if(u.lengthSq()>1e-10&&w.lengthSq()>1e-10)setQ(n,Q().setFromUnitVectors(u.normalize(),w.normalize()).multiply(ori(n)));};
 function accent(t){for(const a of ACCENTS){const u=ease(1-Math.abs(t-a.transient)/.075);if(!u)continue;const sign=a.side==='L'?-1:1;
 // Small local forearm-axis accent only; amplitude is an authored choice
 // scaled by measured relative spectral flux, not measured dance force.
 b['forearm'+a.side].quaternion.multiply(Q().setFromAxisAngle(V(1,0,0),sign*2*D*u*a.strength/.915)).normalize();}update();}
 function contact(t){
 const weight=ease((t-13.53)/.20)*ease((14.30-t)/.20);if(weight<=0)return null;
 const results=[];
 for(const s of ['L','R']){
  const U=b['upperArm'+s],E=b['forearm'+s],H=b['hand'+s],saved=[U,E,H].map(n=>n.quaternion.clone()),before=scan(palm[s]);
  if(!Number.isFinite(before)||before<=.003){results.push({side:s,before,after:before,applied:false});continue;}
  const origin=pos(U),mid0=pos(E),hand0=pos(H),hq=ori(H),l1=origin.distanceTo(mid0),l2=mid0.distanceTo(hand0),delta=Math.min(.14,before-.002)*weight;
  let best=before,accepted=false;
  for(const fraction of [1,.5,.25,.125]){
   [U,E,H].forEach((n,i)=>n.quaternion.copy(saved[i]));update();
   const goal=hand0.clone();goal.y-=delta*fraction;const dir=goal.clone().sub(origin),raw=dir.length();if(raw<1e-8)continue;dir.divideScalar(raw);
   const dist=clamp(raw,Math.abs(l1-l2)+.003,l1+l2-.003),end=origin.clone().addScaledVector(dir,dist),pole=mid0.clone().sub(origin);pole.addScaledVector(dir,-pole.dot(dir));if(pole.lengthSq()<1e-8)continue;pole.normalize();
   const along=(l1*l1-l2*l2+dist*dist)/(2*dist),mid=origin.clone().addScaledVector(dir,along).addScaledVector(pole,Math.sqrt(Math.max(0,l1*l1-along*along)));
   align(U,E,mid);align(E,H,end);setQ(H,hq);
   const goals=[U,E,H].map(n=>n.quaternion.clone());
   [U,E,H].forEach((n,i)=>{const angle=saved[i].angleTo(goals[i]);n.quaternion.copy(saved[i]).slerp(goals[i],Math.min(1,18*D*weight/Math.max(angle,1e-9))).normalize();});update();
   const after=scan(palm[s]);if(Number.isFinite(after)&&after<before-1e-5&&scan(all)>=-1e-5){best=after;accepted=true;break;}
  }
  if(!accepted){[U,E,H].forEach((n,i)=>n.quaternion.copy(saved[i]));update();}
  results.push({side:s,before,after:best,applied:accepted});
 }
 return {results,low:scan(all),weight,palmVertices:{L:palm.L.length,R:palm.R.length}};
 }
 return {accent,contact};
}
