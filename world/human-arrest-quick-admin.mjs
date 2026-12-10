// Coarse 41.2s source-derived diagnostic; not release choreography.
import {createConnectedShell} from './human-shell-connected-v1-admin.js';
import {aimFixedBone} from './human-dance-fixed-limb-depth-v2-admin.mjs';
import {lockChain2D,torsoRoll2D} from './human-arrest-source-lock-r18-admin.mjs';
const SOURCE='7d874fb1b11dab4e45e1a8327aa60fc87486dfc936a2cea4f1149db4ed5f5feb';
const plan=[['upperArmL','forearmL',0,1],['forearmL','handL',1,2],['upperArmR','forearmR',3,4],['forearmR','handR',4,5],['thighL','shinL',6,7],['shinL','footL',7,8],['thighR','shinR',9,10],['shinR','footR',10,11]];
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&p[0]>=-300&&p[0]<=1532&&p[1]>=-300&&p[1]<=987;
// R38: conservative local support-height proxy, not measured ground contact.
export function r38LocalFloorTrack(rows,floor,scale){
 const offsets=new Float64Array(1236);
 if(!Number.isFinite(floor)||!Number.isFinite(scale)||scale<=0)return offsets;
 const valid=rows.filter(r=>r.frame%3===0&&r.flags[8]===0&&r.flags[11]===0);
 const region=f=>f>=445&&f<774?1:f>885&&f<=1235?2:0;
 const q=(a,p)=>{const x=a.slice().sort((v,w)=>v-w);return x[Math.floor((x.length-1)*p)];};
 const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
 for(let f=445;f<1236;f++){
  const reg=region(f);if(!reg)continue;
  const side=dir=>valid.filter(r=>region(r.frame)===reg&&dir*(r.frame-f)>=12&&dir*(r.frame-f)<=36).map(r=>Math.max(r.points[8][1],r.points[11][1]));
  const a=side(-1),z=side(1);
  if(a.length<4||z.length<4)continue;
  if(q(a,.85)-q(a,.15)>.16*scale||q(z,.85)-q(z,.15)>.16*scale)continue;
  const l=q(a,.8),r=q(z,.8);
  if(Math.abs(l-r)>.10*scale)continue;
  const excess=(floor-Math.max(l,r))/scale;
  if(excess<=.07)continue;
  const lo=reg===1?445:886,hi=reg===1?773:1235;
  offsets[f]=Math.min(.28,excess-.035)*smooth((f-lo)/12)*smooth((hi-f)/12);
 }
 const out=new Float64Array(1236);
 for(let f=445;f<1236;f++){
  const reg=region(f);if(!reg)continue;
  let sum=0,w=0;
  for(let d=-8;d<=8;d++){if(region(f+d)!==reg)continue;const k=9-Math.abs(d);sum+=offsets[f+d]*k;w+=k;}
  out[f]=w?sum/w:0;
 }
 return out;
}
export function validateQuick(d){
 if(d.schema!=='WITH_ARREST_QUICK_V1'||d.source_sha256!==SOURCE||d.source_fps!==30||d.source_frames!==1236||d.primary!=='M3'||d.cut_frame!==350||!Array.isArray(d.frames)||(d.frames.length!==415&&!(d.frames.length===1236&&d.frames.every((r,i)=>r.frame===i))))throw Error('Invalid quick source or schema');
 const frames=d.frames;
 if(frames[0].frame!==0||frames.at(-1).frame!==1235||!frames.some(x=>x.frame===349)||!frames.some(x=>x.frame===350))throw Error('Missing timeline boundaries');
 for(let i=0;i<frames.length;i++){const r=frames[i];if(!Number.isInteger(r.frame)||(i&&(r.frame<=frames[i-1].frame||r.frame-frames[i-1].frame>3))||!Array.isArray(r.points)||r.points.length!==12||!r.points.every(point)||!Array.isArray(r.flags)||r.flags.length!==12||!r.flags.every(x=>[0,1,2].includes(x)))throw Error('Invalid quick sample');}
 return frames;
}
// R14 offline confidence-aware filter: use both sides of an occlusion, rather
// than dragging the previous bend through the next visible movement.
// This is a planar estimate, not an AI re-detection.
export function manualBendTrack(rows,range){
 const out=new Map(),chains=[[0,1,2],[3,4,5],[6,7,8],[9,10,11]],rad=Math.PI/180;
 const rr=rows.filter(r=>r.frame>=range[0]&&r.frame<=range[1]);
 for(let i=0;i<rr.length;i++)out.set(rr[i].frame,[]);
 for(let c=0;c<4;c++){
  const [j,k,l]=chains[c],raw=rr.map(r=>{
   const [a,b,z]=[r.points[j],r.points[k],r.points[l]],x=[b[0]-a[0],b[1]-a[1]],y=[z[0]-b[0],z[1]-b[1]],n=Math.hypot(...x)*Math.hypot(...y);
   return n>9?clamp(Math.acos(clamp((x[0]*y[0]+x[1]*y[1])/n,-1,1)),0,(c<2?150:145)*rad):null;
  });
  const known=rr.map((r,i)=>raw[i]!==null&&[j,k,l].every(k=>r.flags[k]!==2));
  const goal=raw.map((v,i)=>{
   if(known[i])return v;
   let lo=i-1,hi=i+1;while(lo>=0&&!known[lo])lo--;while(hi<rr.length&&!known[hi])hi++;
   const prior=lo>=0&&hi<rr.length?raw[lo]+(raw[hi]-raw[lo])*(rr[i].frame-rr[lo].frame)/(rr[hi].frame-rr[lo].frame):lo>=0?raw[lo]:hi<rr.length?raw[hi]:v??0;
   return v===null?prior:.65*v+.35*prior;
  });
  // Symmetric speed limit avoids a causal lag at either end of the interval.
  const filter=reverse=>{const result=goal.slice();for(let step=1;step<rr.length;step++){const i=reverse?rr.length-1-step:step,p=reverse?i+1:i-1,lim=(known[i]&&known[p]?35:25)*rad*Math.abs(rr[i].frame-rr[p].frame);result[i]=clamp(goal[i],result[p]-lim,result[p]+lim);}return result;};
  const f=filter(false),b=filter(true);
  rr.forEach((r,i)=>out.get(r.frame).push((f[i]+b[i])/2));
 }
 return out;
}
// R15: a rigid planar chain can preserve both its bend and its best-fit
// segment bearings without inheriting the different source limb proportions.
// Rotate both segments together; the minimum of the weighted chord loss is
// atan2(sum of cross products, sum of dot products). Low-confidence inputs
// have a bounded effect. This does not infer depth.
export function fitChainBearing(upper,lower,ab,bc,wa=1,wb=1,maxRotation=Math.PI){
 const norm=v=>Math.hypot(v[0],v[1]),na=norm(ab),nb=norm(bc),nu=norm(upper),nl=norm(lower);
 let x=0,y=0,terms=0;
 for(const [u,v,n,m,w] of [[upper,ab,nu,na,wa],[lower,bc,nl,nb,wb]]){
  if(!Number.isFinite(n)||!Number.isFinite(m)||!Number.isFinite(w)||n<1e-8||m<3||w<=0)continue;
  x+=w*(u[0]*v[0]+u[1]*v[1])/(n*m);
  y+=w*(u[0]*v[1]-u[1]*v[0])/(n*m);terms++;
 }
 if(!terms||Math.hypot(x,y)<1e-8)return 0;
 return clamp(Math.atan2(y,x),-maxRotation,maxRotation);
}
// R17: for the annotated donor, fit the proximal and distal bearings directly.
// A folded limb's shoulder-to-wrist vector can be nearly zero or reverse
// even though the upper arm remains steady. Do not use that unstable vector
// as the temporal constraint. All angles are projected 2D estimates.
export function solveDonorBearings(ab,bc,bend,previous=null,uncertain=false){
 const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x)),norm=v=>Math.hypot(v[0],v[1]);
 if(norm(ab)<3||norm(bc)<3)return previous??{upper:0,lower:bend};
 const a=Math.atan2(ab[1],ab[0]),c=Math.atan2(bc[1],bc[0]),raw=wrap(c-a);
 const sign=raw<0?-1:1,delta=sign*bend;
 const other=c-delta,wa=.55,wb=.45;
 const goal=Math.atan2(wa*Math.sin(a)+wb*Math.sin(other),wa*Math.cos(a)+wb*Math.cos(other));
 // Near-folded measured segments are prioritized over endpoint direction.
 // Limits operate on the stable proximal bearing and permit rapid visible dance changes.
 const limit=(uncertain?30:70)*Math.PI/180;
 const upper=previous?previous.upper+clamp(wrap(goal-previous.upper),-limit,limit):goal;
 return {upper,lower:upper+delta};
}
export function createArrestQuick(T,data,{connected=false,manualReviewRange=null,fitObservedBearing=false,donorBodyFit=false,donorDirectBearing=false,sourcePositionLock=false,fullSourceLock=false}={}){
 const rows=validateQuick(data),target=createConnectedShell(T).character(),rig=target.rig,b=rig.bones,V=()=>new T.Vector3(),Q=()=>new T.Quaternion();
 if(rig.skeleton.bones.length!==67){target.dispose();throw Error('67-bone mismatch');}
 target.group.updateMatrixWorld(true);
 const rest=rig.skeleton.bones.map(n=>({n,p:n.position.clone(),s:n.scale.clone(),q:n.quaternion.clone()}));
 const axes=plan.map(([n,c])=>b[c].getWorldPosition(V()).sub(b[n].getWorldPosition(V())).applyQuaternion(b[n].getWorldQuaternion(Q()).invert()));
 const lengths=axes.map(v=>v.length());
 // Use normalized image-plane vectors; depth remains explicitly inferred, not model Z.
 const median=a=>{const s=a.slice().sort((x,y)=>x-y);return s[Math.floor(s.length/2)];};
 const projected=plan.map(([, ,j,k])=>median(rows.map(r=>Math.hypot(r.points[k][0]-r.points[j][0],r.points[k][1]-r.points[j][1]))));
 const scale=median(rows.map(r=>Math.max(1,Math.hypot(r.points[9][0]-r.points[6][0],r.points[9][1]-r.points[6][1]))))/.19;
 const midpoint=(a,c)=>[(a[0]+c[0])/2,(a[1]+c[1])/2];
 // R9 connected two-link reconstruction. Image data does not determine depth.
 // Work in the observed projection plane and preserve lengths, endpoint reach,
 // and a continuous bend plane instead of assigning opposite depth signs per bone.
 const chains=[[0,1,2],[3,4,5],[6,7,8],[9,10,11]];
 const torsoRest=b.chest.getWorldPosition(V()).distanceTo(b.pelvis.getWorldPosition(V()));
 const hipRest=b.thighL.getWorldPosition(V()).distanceTo(b.thighR.getWorldPosition(V()));
 const pxPerUnit=[false,true].map(after=>{
  const rr=rows.filter(r=>(r.frame>=350)===after&&[0,3,6,9].every(j=>r.flags[j]!==2));
  const ratios=rr.map(r=>{const a=midpoint(r.points[0],r.points[3]),c=midpoint(r.points[6],r.points[9]);return Math.hypot(a[0]-c[0],a[1]-c[1])/Math.max(.1,torsoRest);}).filter(x=>x>20);
  const hips=rr.map(r=>Math.hypot(r.points[6][0]-r.points[9][0],r.points[6][1]-r.points[9][1])/Math.max(.1,hipRest)).filter(x=>x>20);
  return Math.max(20,ratios.length?median(ratios):hips.length?median(hips):scale);
 });
 function unit(v,fallback){return v.lengthSq()>1e-9?v.normalize():fallback.clone();}
 function vector(a,c){return V().set(c[0]-a[0],a[1]-c[1],0);}
 function limitedDirection(a,c,max){const angle=a.angleTo(c);if(angle<1e-7)return c.clone();const q=Q().setFromUnitVectors(a,c);return a.clone().applyQuaternion(Q().slerp(q,Math.min(1,max/angle))).normalize();}
 const manualBends=manualReviewRange?manualBendTrack(rows,manualReviewRange):null;
 const donorRows=donorBodyFit&&manualReviewRange?rows.filter(r=>r.frame>=manualReviewRange[0]&&r.frame<=manualReviewRange[1]):[];
 const donorRoot=donorRows.length?midpoint(donorRows[0].points[6],donorRows[0].points[9]):null;
 const torsoLength=b.upperArmL.getWorldPosition(V()).add(b.upperArmR.getWorldPosition(V())).multiplyScalar(.5).distanceTo(b.thighL.getWorldPosition(V()).add(b.thighR.getWorldPosition(V())).multiplyScalar(.5));
 const donorScale=donorRows.length?Math.max(1,median(donorRows.map(r=>{const a=midpoint(r.points[0],r.points[3]),h=midpoint(r.points[6],r.points[9]);return Math.hypot(a[0]-h[0],a[1]-h[1])/Math.max(.1,torsoLength);} ))):scale;
 const lockScales=sourcePositionLock?chains.map(([j,k,l],i)=>{
  const ratios=donorRows.filter(r=>[j,k,l].every(n=>r.flags[n]!==2)).map(r=>(vector(r.points[j],r.points[k]).length()+vector(r.points[k],r.points[l]).length())/(lengths[i*2]+lengths[i*2+1])).filter(v=>Number.isFinite(v)&&v>1);
  return ratios.length?median(ratios):donorScale;
 }):null;
 const sourceFloor=sourcePositionLock&&donorRows.length?median(donorRows.filter(r=>r.flags[8]!==2&&r.flags[11]!==2).map(r=>Math.max(r.points[8][1],r.points[11][1]))):null;
 // R19 uses a separate calibration for each camera shot. Exclude donor
 // frames from scale/floor calibration; never interpolate across the cut.
 const fullCal=fullSourceLock?[false,true].map(after=>{
  const section=rows.filter(r=>(r.frame>=350)===after&&!(r.frame>=774&&r.frame<=885));
  const valid=section.filter(r=>[0,3,6,9].every(j=>r.flags[j]!==2));
  const torso=(valid.length?valid:section).map(r=>{
   const h=midpoint(r.points[6],r.points[9]),a=midpoint(r.points[0],r.points[3]);
   return Math.hypot(a[0]-h[0],a[1]-h[1])/Math.max(.1,torsoLength);
  }).filter(n=>Number.isFinite(n)&&n>5);
  const scale=torso.length?median(torso):Math.max(20,pxPerUnit[after?1:0]);
  const scales=chains.map(([j,k,l],i)=>{
   const values=section.filter(r=>[j,k,l].every(n=>r.flags[n]!==2)).map(r=>(vector(r.points[j],r.points[k]).length()+vector(r.points[k],r.points[l]).length())/(lengths[2*i]+lengths[2*i+1])).filter(n=>Number.isFinite(n)&&n>5);
   return values.length?median(values):scale;
  });
  const feet=section.filter(r=>r.flags[8]!==2&&r.flags[11]!==2).map(r=>Math.max(r.points[8][1],r.points[11][1])).sort((a,b)=>a-b);
  const floor=feet.length?feet[Math.floor((feet.length-1)*.90)]:Math.max(...section.map(r=>Math.max(r.points[8][1],r.points[11][1])));
  const origin=midpoint(section[0].points[6],section[0].points[9]);
  return {scale,scales,floor,origin};
 }):null;
 const r38FloorOffset=fullCal?r38LocalFloorTrack(rows,fullCal[1].floor,fullCal[1].scale):null;
 const groupRestQ=target.group.quaternion.clone();
 const track=connected?chains.map(([j,k,l],chain)=>{
  const L=lengths[chain*2],M=lengths[chain*2+1],poses=[];let previous=null;
  for(const row of rows){
   if(previous&&((previous.frame<350)!==(row.frame<350)||row.frame===manualReviewRange?.[0]))previous=null;
   const A=row.points[j],B=row.points[k],C=row.points[l],ab=vector(A,B),ac=vector(A,C),bc=vector(B,C),px=pxPerUnit[row.frame>=350?1:0];
   const defaultDir=V().set(chain<2?(chain===0?-1:1):0,chain<2?0:-1,0);
   let forward=unit(ac,previous?.forward??defaultDir),pole=ab.clone().addScaledVector(forward,-ab.dot(forward));
   // The projected elbow/knee chooses the side. Near-collinear/low-quality
   // candidates use the prior plane, never flip across a missing landmark.
   const reliable=row.flags[j]!==2&&row.flags[k]!==2&&row.flags[l]!==2&&pole.length()>Math.max(3,ab.length()*.08);
   if(!reliable&&previous)pole=previous.pole.clone().addScaledVector(forward,-previous.pole.dot(forward));
   if(pole.lengthSq()<1e-8)pole=V().set(-forward.y,forward.x,0);
   pole.normalize();
   if(previous&&row.flags.some((flag,i)=>[j,k,l].includes(i)&&flag===2)){
    forward=limitedDirection(previous.forward,forward,Math.PI/6);
    pole.addScaledVector(forward,-pole.dot(forward));
    pole=unit(pole,previous.pole);
   }
   // R10: match observed inter-segment bend, NOT raw pixel reach / torso scale.
   // The old scale shortened both legs even when their source knees were straight.
   // The measured 2D angle is only a planar proxy, not inferred depth.
   const valid=ab.length()>3&&bc.length()>3;
   let bend=valid?ab.angleTo(bc):(previous?.bend??0);
   const manualBend=manualBends?.get(row.frame)?.[chain];
   if(Number.isFinite(manualBend))bend=manualBend;
   else if(row.flags[j]===2||row.flags[k]===2||row.flags[l]===2){
    bend=previous?previous.bend+(bend-previous.bend)*.18:Math.min(bend,Math.PI/4);
   }
   bend=clamp(bend,0,chain<2?150*Math.PI/180:145*Math.PI/180);
   if(bend<3*Math.PI/180)bend=0;
   if(previous&&!Number.isFinite(manualBend)){const maxBend=(row.frame-previous.frame)*Math.PI/12;bend=clamp(bend,previous.bend-maxBend,previous.bend+maxBend);}
   const reach=Math.min(L+M-1e-8,Math.max(Math.abs(L-M)+1e-8,Math.sqrt(L*L+M*M+2*L*M*Math.cos(bend))));
   const along=(L*L-M*M+reach*reach)/(2*reach),height=Math.sqrt(Math.max(0,L*L-along*along));
   let upper=forward.clone().multiplyScalar(along).addScaledVector(pole,height).normalize();
   let lower=forward.clone().multiplyScalar(reach).addScaledVector(upper,-L).normalize();
   let direct=null;
   if(donorDirectBearing&&Number.isFinite(manualBend)){
    direct=solveDonorBearings([ab.x,ab.y],[bc.x,bc.y],bend,previous?.direct??null,!reliable);
    upper=V().set(Math.cos(direct.upper),Math.sin(direct.upper),0);
    lower=V().set(Math.cos(direct.lower),Math.sin(direct.lower),0);
    forward=unit(upper.clone().multiplyScalar(L).addScaledVector(lower,M),previous?.forward??defaultDir);
    pole=unit(upper.clone().addScaledVector(forward,-upper.dot(forward)),V().set(-forward.y,forward.x,0));
   }else if(fitObservedBearing&&Number.isFinite(manualBend)){
    const conf=v=>v===2?.18:v===1?.8:1;
    const wa=Math.min(conf(row.flags[j]),conf(row.flags[k])),wb=Math.min(conf(row.flags[k]),conf(row.flags[l]));
    const observed=fitChainBearing([upper.x,upper.y],[lower.x,lower.y],[ab.x,ab.y],[bc.x,bc.y],wa,wb,Math.min(wa,wb)<.5?Math.PI/8:Math.PI/2);
    const rotate=Q().setFromAxisAngle(V().set(0,0,1),observed);
    forward.applyQuaternion(rotate);pole.applyQuaternion(rotate);upper.applyQuaternion(rotate);lower.applyQuaternion(rotate);
   }
   // Stabilize the whole chain as one unit, not two independent directions.
   // A capped change of endpoint bearing cannot create artificial knee flex.
   if(previous&&!direct){
    const limit=Math.max(1,row.frame-previous.frame)*(fitObservedBearing&&Number.isFinite(manualBend)&&reliable?Math.PI/6:Math.PI/9);
    const nextForward=limitedDirection(previous.forward,forward,limit);
    const rot=Q().setFromUnitVectors(forward,nextForward);
    forward=nextForward;pole.applyQuaternion(rot);upper.applyQuaternion(rot);lower.applyQuaternion(rot);
   }
   previous={frame:row.frame,forward,pole,upper,lower,bend,direct};poses.push(previous);
  }
  return poses;
 }):null;
 const index=new Map(rows.map((r,i)=>[r,i]));
 function aimConnected(a,z,u,p,lockStats,cal){
  for(let c=0;c<chains.length;c++){
   const from=track[c][index.get(a)],to=track[c][index.get(z)];
   // Rebuild the two connected directions from interpolated bend and bearing.
   // Independent limb interpolation can create a new, unobserved knee angle.
   const forward=limitedDirection(from.forward,to.forward,from.forward.angleTo(to.forward)*u);
   const pole0=from.pole.clone().applyQuaternion(Q().setFromUnitVectors(from.forward,forward));
   const pole1=to.pole.clone().applyQuaternion(Q().setFromUnitVectors(to.forward,forward));
   let pole=pole0.clone().lerp(pole1,u);pole.addScaledVector(forward,-pole.dot(forward));
   if(pole.lengthSq()<1e-8)pole=pole0;pole.normalize();
   const L=lengths[c*2],M=lengths[c*2+1],bend=from.bend+(to.bend-from.bend)*u;
   const reach=Math.min(L+M-1e-8,Math.max(Math.abs(L-M)+1e-8,Math.sqrt(L*L+M*M+2*L*M*Math.cos(bend))));
   const along=(L*L-M*M+reach*reach)/(2*reach),height=Math.sqrt(Math.max(0,L*L-along*along));
   let upper=forward.clone().multiplyScalar(along).addScaledVector(pole,height).normalize();
   let lower=forward.clone().multiplyScalar(reach).addScaledVector(upper,-L).normalize();
   if(from.direct&&to.direct){
    const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
    const a=from.direct.upper+wrap(to.direct.upper-from.direct.upper)*u;
    const delta0=from.direct.lower-from.direct.upper,delta1=to.direct.lower-to.direct.upper;
    const d=delta0+(delta1-delta0)*u;
    upper=V().set(Math.cos(a),Math.sin(a),0);
    lower=V().set(Math.cos(a+d),Math.sin(a+d),0);
   }
   if(sourcePositionLock&&(cal?.scales??lockScales)&&p){
    const [j,k,l]=chains[c],px=(cal?.scales??lockScales)[c],v=vector(p[j],p[k]).multiplyScalar(1/px),e=vector(p[j],p[l]).multiplyScalar(1/px);
    // The observed endpoint is the primary constraint. Intermediate joint
    // projection is the secondary constraint; unmeasured depth remains marked.
    const fit=lockChain2D([v.x,v.y],[e.x,e.y],L,M,c<2?-1:1,[upper.x,upper.y,0]);
    upper=V().fromArray(fit.upper);lower=V().fromArray(fit.lower);
    lockStats.push({chain:c,reachable:fit.reachable,endError:fit.endError,jointError:fit.jointError,depthAssumed:true,targetJoint:[v.x,v.y],targetEnd:[e.x,e.y]});
   }
   // A real joint chain shares the same bend plane; orient the proximal bone
   // to it, then aim the distal bone in that parent frame.
   const i=c*2,[name,child]=plan[i],node=b[name],next=b[child],parent=node.parent.getWorldQuaternion(Q()),localUp=upper.clone().applyQuaternion(parent.clone().invert());
   const restUp=axes[i].clone().normalize(),swing=Q().setFromUnitVectors(restUp,localUp);
   const normal=upper.clone().cross(lower);
   if(normal.lengthSq()>1e-5){
    normal.normalize();
    const restNormal=c<2?V().set(0,c===0?1:-1,0):V().set(1,0,0);
    const localNormal=normal.applyQuaternion(parent.clone().invert());
    const swungNormal=restNormal.applyQuaternion(swing);
    swungNormal.addScaledVector(localUp,-swungNormal.dot(localUp));localNormal.addScaledVector(localUp,-localNormal.dot(localUp));
    if(swungNormal.lengthSq()>1e-6&&localNormal.lengthSq()>1e-6){
     swungNormal.normalize();localNormal.normalize();
     const twist=Math.atan2(localUp.dot(swungNormal.clone().cross(localNormal)),swungNormal.dot(localNormal));
     // Inferred axial rotation is bounded; avoid a 180-degree inversion.
     swing.premultiply(Q().setFromAxisAngle(localUp,clamp(twist,-Math.PI/2,Math.PI/2)*.75)).normalize();
    }
   }
   node.quaternion.copy(swing);target.group.updateMatrixWorld(true);
   aimFixedBone(T,next,axes[i+1],next.parent.getWorldQuaternion(Q()),lower.multiplyScalar(lengths[i+1]).toArray());target.group.updateMatrixWorld(true);
  }
 }
 function bracket(f){let lo=0,hi=rows.length-1;while(lo<hi){const m=(lo+hi+1)>>1;if(rows[m].frame<=f)lo=m;else hi=m-1;}const a=rows[lo],z=rows[Math.min(lo+1,rows.length-1)];if(a.frame<350&&z.frame>=350)return [a,a,0];return [a,z,z.frame===a.frame?0:(f-a.frame)/(z.frame-a.frame)];}
 function apply(frame){
  if(!Number.isFinite(frame)||frame<0||frame>1236)throw Error('outside quick timeline');
  const f=Math.min(frame,1235),[a,z,u]=bracket(f);
  const p=a.points.map((v,j)=>v.map((x,k)=>x+(z.points[j][k]-x)*u));
  for(const {n,q} of rest)n.quaternion.copy(q);
  target.group.quaternion.copy(groupRestQ);
  const hip=midpoint(p[6],p[9]),shoulder=midpoint(p[0],p[3]),start=rows[f<350?0:rows.findIndex(r=>r.frame===350)].points,base=midpoint(start[6],start[9]);
  const lean=clamp(-Math.atan2(shoulder[0]-hip[0],Math.max(20,hip[1]-shoulder[1])),-.45,.45);
  b.pelvis.quaternion.setFromEuler(new T.Euler(0,0,clamp(-Math.atan2(p[9][1]-p[6][1],Math.max(20,Math.abs(p[9][0]-p[6][0]))),-.22,.22)));
  b.spine.quaternion.setFromEuler(new T.Euler(0,0,lean*.4));b.chest.quaternion.setFromEuler(new T.Euler(0,0,lean*.35));
  if(donorRoot){
   // Actual annotated hip/shoulder lines control the torso independently.
   // Horizontal translation is relative to the first donor frame, not the old M3 track.
   const pelvisRoll=clamp(Math.atan2(p[6][1]-p[9][1],Math.max(8,p[9][0]-p[6][0])),-.30,.30);
   const shoulderRoll=clamp(Math.atan2(p[0][1]-p[3][1],Math.max(8,p[3][0]-p[0][0])),-.35,.35);
   b.pelvis.quaternion.setFromEuler(new T.Euler(0,0,pelvisRoll));
   b.spine.quaternion.setFromEuler(new T.Euler(0,0,clamp(lean-pelvisRoll,-.45,.45)));
   b.chest.quaternion.setFromEuler(new T.Euler(0,0,clamp(shoulderRoll-lean,-.35,.35)));
   target.group.position.set(clamp((hip[0]-donorRoot[0])/donorScale,-.7,.7),0,0);
  }else target.group.position.set(clamp((hip[0]-base[0])/Math.max(scale,1),-.7,.7),0,0);
  const cal=fullCal?.[f<350?0:1];
  if(cal)target.group.position.set(clamp((hip[0]-cal.origin[0])/cal.scale,-1.5,1.5),0,0);
  if(sourcePositionLock&&(donorRoot||cal)){
   // Rotate the entire hierarchy rather than forcing the torso upright.
   const roll=torsoRoll2D(hip,shoulder);
   if(Number.isFinite(roll)){
    target.group.quaternion.copy(groupRestQ).premultiply(Q().setFromAxisAngle(V().set(0,0,1),roll));
    // Torso roll is already accounted for at the root. Keep only modest
    // residual pelvis/shoulder tilt in the local frame.
    b.pelvis.quaternion.identity();b.spine.quaternion.identity();b.chest.quaternion.identity();
   }
  }
  // R21 only: user-described anterior/posterior accents are estimated,
  // not depth recovered from the image. Do not alter non-review candidates.
  const reviewW=(a.reviewWeight??0)*(1-u)+(z.reviewWeight??0)*u;
  if(reviewW>0){
   if(f>=358&&f<=400){
    const phase=(f-358)/42, envelope=Math.min(1,(f-358)/3,(400-f)/3);
    const pulse=Math.sin(phase*6*Math.PI)*Math.max(0,envelope)*reviewW;
    b.pelvis.quaternion.multiply(Q().setFromAxisAngle(V().set(1,0,0),pulse*.07));
    b.spine.quaternion.multiply(Q().setFromAxisAngle(V().set(1,0,0),pulse*.14));
    b.chest.quaternion.multiply(Q().setFromAxisAngle(V().set(1,0,0),pulse*.07));
    target.group.position.z=pulse*.025;
   }
  }
  target.group.updateMatrixWorld(true);
  const floorOffset=r38FloorOffset?r38FloorOffset[Math.floor(f)]*(1-(f-Math.floor(f)))+r38FloorOffset[Math.min(1235,Math.ceil(f))]*(f-Math.floor(f)):0;
  if(sourcePositionLock&&Number.isFinite(cal?.floor??sourceFloor)){
   const observedHipY=((cal?.floor??sourceFloor)-hip[1])/(cal?.scale??donorScale)-floorOffset;
   const worldHip=b.thighL.getWorldPosition(V()).add(b.thighR.getWorldPosition(V())).multiplyScalar(.5);
   target.group.position.y+=observedHipY-worldHip.y;target.group.updateMatrixWorld(true);
  }
  const lockStats=[];
  if(connected)aimConnected(a,z,u,p,lockStats,cal);else for(let i=0;i<plan.length;i++){const [n,c,j,k]=plan[i],dx=p[k][0]-p[j][0],dy=p[k][1]-p[j][1],len=Math.hypot(dx,dy);if(len<1e-3)continue;const depth=clamp(1-len/Math.max(projected[i],1),0,.45)*(i%2===0?1:-1);const planar=Math.sqrt(1-depth*depth)*lengths[i];aimFixedBone(T,b[n],axes[i],b[n].parent.getWorldQuaternion(Q()),[dx/len*planar,-dy/len*planar,depth*lengths[i]]);target.group.updateMatrixWorld(true);}
  // Approximate floor alignment via actual deformed mesh, not measured contact.
  rig.skeleton.update();const pos=target.mesh.geometry.attributes.position,v=V();let low=Infinity;
  for(let i=0;i<pos.count;i++){target.mesh.applyBoneTransform(i,v.fromBufferAttribute(pos,i)).applyMatrix4(target.mesh.matrixWorld);low=Math.min(low,v.y);}
  if(!Number.isFinite(low))throw Error('nonfinite mesh');target.group.position.y+=sourcePositionLock&&!(reviewW>0&&f<=400)?Math.max(0,-low):-low;target.group.updateMatrixWorld(true);rig.skeleton.update();
  const lengthError=Math.max(...plan.map(([n,c],i)=>Math.abs(b[n].getWorldPosition(V()).distanceTo(b[c].getWorldPosition(V()))-lengths[i])));
  for(const stat of lockStats){
   const i=stat.chain*2,A=b[plan[i][0]].getWorldPosition(V()),B=b[plan[i][1]].getWorldPosition(V()).sub(A),C=b[plan[i+1][1]].getWorldPosition(V()).sub(A);
   stat.actualEndError=Math.hypot(C.x-stat.targetEnd[0],C.y-stat.targetEnd[1]);
   stat.actualJointError=Math.hypot(B.x-stat.targetJoint[0],B.y-stat.targetJoint[1]);
   if(!Number.isFinite(stat.actualEndError)||Math.abs(stat.actualEndError-stat.endError)>1e-5||Math.abs(stat.actualJointError-stat.jointError)>1e-5)throw Error('R18 actual rig position differs from solved constraint');
  }
  const uncertain=a.flags.filter(x=>x!==0).length;
  const bendDegrees=chains.map((_,i)=>{const a=b[plan[i*2][0]].getWorldPosition(V()),c=b[plan[i*2][1]].getWorldPosition(V()),d=b[plan[i*2+1][1]].getWorldPosition(V());return c.clone().sub(a).angleTo(d.sub(c))*180/Math.PI;});
  const bearingErrorDegrees=plan.map(([n,c,j,k])=>{
   const v=b[c].getWorldPosition(V()).sub(b[n].getWorldPosition(V())),w=vector(p[j],p[k]);
   v.z=0;return v.lengthSq()>1e-10&&w.length()>3?v.angleTo(w)*180/Math.PI:null;
  });
  return {frame,lengthError,floorOffset,activeHands:0,activeFeet:0,uncertain,quick:true,connectedSkeleton:connected,bendDegrees,bearingErrorDegrees,donorBodyFit:!!donorRoot,donorDirectBearing:!!donorDirectBearing,sourcePositionLock:!!sourcePositionLock,fullSourceLock:!!fullSourceLock,lockStats};
 }
 return {target,segments:[[0,1236]],apply,dispose:target.dispose};
}
