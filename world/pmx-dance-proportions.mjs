// Native-length two-bone reconstruction in model coordinates, shared by PMX donors.
// Source supplies pose intent; target rest anatomy supplies all lengths.
export function createProportionSolver(T,source,target,sb,tb,fallback){
 const V=()=>new T.Vector3(),Q=()=>new T.Quaternion();
 const point=(mesh,b)=>mesh.worldToLocal(b.getWorldPosition(V()));
 const dist=(mesh,map,a,b)=>map.has(a)&&map.has(b)?point(mesh,map.get(a)).distanceTo(point(mesh,map.get(b))):NaN;
 const ratio=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&b>1e-5?a/b:fallback;
 const measure=(a,b)=>({source:dist(source,sb,a,b),target:dist(target,tb,a,b)});
 const segments={};
 const add=(name,a,b)=>{const m=measure(a,b);segments[name]={...m,ratio:ratio(m.target,m.source)};return segments[name];};
 const shoulders=add('shoulderWidth','左腕','右腕'),hips=add('hipWidth','左足D','右足D'),torso=add('torso','下半身','首');
 const neck=add('neck','首','頭');
 const chains=[];
 for(const side of ['左','右']){
  for(const [kind,names] of [['arm',['腕','ひじ','手首']],['leg',['足D','ひざD','足首D']]]){
   const keys=names.map(n=>side+n),s=keys.map(k=>sb.get(k)),t=keys.map(k=>tb.get(k));
   if(s.some(x=>!x)||t.some(x=>!x))throw Error('Incomplete proportion chain '+side+kind);
   const upper=add(side+kind+'Upper',keys[0],keys[1]),lower=add(side+kind+'Lower',keys[1],keys[2]);
   if(![upper.source,upper.target,lower.source,lower.target].every(x=>Number.isFinite(x)&&x>1e-5))throw Error('Invalid limb dimensions '+side+kind);
   chains.push({kind,s,t,upper,lower});
  }
  add(side+'foot',side+'足首D',side+'足先EX');
  add(side+'palm',side+'手首',side+'中指1');
  for(const digit of ['親指','人指','中指','薬指','小指']){
   const first=digit==='親指'?0:1;
   for(let j=first;j<first+2;j++)add(side+digit+j,side+digit+j,side+digit+(j+1));
  }
 }
 const legs=chains.filter(c=>c.kind==='leg');
 const arms=chains.filter(c=>c.kind==='arm');
 const sum=(cs,key)=>cs.reduce((a,c)=>a+c.upper[key]+c.lower[key],0);
 const legRatio=ratio(sum(legs,'target'),sum(legs,'source')),armRatio=ratio(sum(arms,'target'),sum(arms,'source'));
 const ratios={horizontal:(shoulders.ratio+hips.ratio)/2,vertical:legRatio,depth:armRatio,torso:torso.ratio,neck:neck.ratio,shoulders:shoulders.ratio,hips:hips.ratio,arms:armRatio,legs:legRatio};
 const sourceWorld=Q(),targetWorld=Q(),parentQ=Q(),desiredQ=Q(),endQ=Q(),turn=Q();
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 function aim(b,child,direction){
  const current=child.getWorldPosition(V()).sub(b.getWorldPosition(V()));
  if(current.lengthSq()<1e-12||direction.lengthSq()<1e-12)return;
  turn.setFromUnitVectors(current.normalize(),direction.clone().normalize());
  b.getWorldQuaternion(desiredQ);desiredQ.premultiply(turn);
  b.parent.getWorldQuaternion(parentQ).invert();
  b.quaternion.copy(parentQ.multiply(desiredQ)).normalize();
  b.updateWorldMatrix(false,true);
 }
 function apply(seconds){
  source.updateMatrixWorld(true);target.updateMatrixWorld(true);
  source.getWorldQuaternion(sourceWorld).invert();target.getWorldQuaternion(targetWorld);
  const sChest=sb.get('上半身2')??sb.get('上半身'),tChest=tb.get('上半身2')??tb.get('上半身');
  const sPelvis=sb.get('下半身'),tPelvis=tb.get('下半身');
  for(const c of chains){
   const [s0,s1,s2]=c.s.map(b=>point(source,b)),[a,b,end]=c.t.map(b=>point(target,b));
   // Build an anatomically scaled endpoint from EACH segment; never scale the target bones.
   const u=s1.clone().sub(s0),l=s2.clone().sub(s1);
   const reach=u.clone().normalize().multiplyScalar(c.upper.target).add(l.clone().normalize().multiplyScalar(c.lower.target));
   const goal=a.clone().add(reach);
   // For near-body hand cues, preserve the reference relative to chest/waist,
   // using shoulder/torso/depth proportions, rather than letting hands float away.
   const waist=seconds<6.18||(seconds>=9.95&&seconds<13.25);
   const whistle=seconds>=23.45&&seconds<25.94;
   if(c.kind==='arm'&&(waist||whistle)){
    const sp=point(source,waist?sPelvis:sChest),tp=point(target,waist?tPelvis:tChest);
    const d=s2.clone().sub(sp);d.set(d.x*ratios.shoulders,d.y*ratios.torso,d.z*armRatio);
    goal.lerp(tp.add(d),.65);
   }else if(c.kind==='leg'){
    const sp=point(source,sPelvis),tp=point(target,tPelvis),d=s2.clone().sub(sp);
    d.set(d.x*ratios.hips,d.y*legRatio,d.z*legRatio);
    goal.lerp(tp.add(d),.35);
   }
   const axis=goal.clone().sub(a),distance=axis.length();
   if(distance<1e-7)continue;axis.divideScalar(distance);
   // Actual current target chain lengths include any intervening PMX helper bones.
   const A=b.distanceTo(a),B=end.distanceTo(b);
   if(Math.min(A,B)<1e-7)continue;
   const r=clamp(distance,Math.abs(A-B)+1e-5,A+B-1e-5);
   const x=(A*A+r*r-B*B)/(2*r),h=Math.sqrt(Math.max(0,A*A-x*x));
   const pole=u.clone().addScaledVector(axis,-u.dot(axis));
   if(pole.lengthSq()<1e-8){pole.copy(b).sub(a);pole.addScaledVector(axis,-pole.dot(axis));}
   if(pole.lengthSq()<1e-8){pole.set(0,0,1).addScaledVector(axis,-axis.z);if(pole.lengthSq()<1e-8)pole.set(1,0,0).addScaledVector(axis,-axis.x);}
   const elbow=a.clone().addScaledVector(axis,x).addScaledVector(pole.normalize(),h);
   const wrist=a.clone().addScaledVector(axis,r);
   c.t[2].getWorldQuaternion(endQ);
   const worldElbow=target.localToWorld(elbow),worldWrist=target.localToWorld(wrist);
   aim(c.t[0],c.t[1],worldElbow.sub(c.t[0].getWorldPosition(V())));
   aim(c.t[1],c.t[2],worldWrist.sub(c.t[1].getWorldPosition(V())));
   // Preserve donor wrist/ankle orientation after the IK chain correction.
   c.t[2].parent.getWorldQuaternion(parentQ).invert();c.t[2].quaternion.copy(parentQ.multiply(endQ)).normalize();
   c.t[2].updateWorldMatrix(false,true);
  }
 }
 return {ratios,segments,apply};
}
