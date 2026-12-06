// Stage 6: bounded authored refinements. Not newly measured motion capture.
const S=['L','R'],D=Math.PI/180,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
const env=(f,a,b,fade=5)=>smooth((f-a)/fade)*smooth((b-f)/fade);
export function createFinalMotionV2(T){
 const V=()=>new T.Vector3(),Q=a=>a?new T.Quaternion().fromArray(a):new T.Quaternion(),rot=(axis,deg)=>Q().setFromAxisAngle(new T.Vector3(...axis),deg*D),pos=b=>b.getWorldPosition(V()),worldQ=b=>b.getWorldQuaternion(Q());
 const names=['spine','spine2','chest','upperChest','neck','head',...S.flatMap(s=>['clavicle','upperArm','forearm','hand'].map(n=>n+s))];
 const maxDeg=n=>n.startsWith('upperArm')?12:n.startsWith('forearm')?10:n.startsWith('hand')?8:n.startsWith('clavicle')?4:3;
 const pulse=(f,centers)=>Math.max(...centers.map(c=>Math.exp(-(((f-c)/2.2)**2))));
 const preserve=f=>1-Math.max(env(f,181,209,4),env(f,303,324,4),env(f,332,360,4),env(f,363,385,4));
 function limit(q,a,n){return a.clone().slerp(q,Math.min(1,maxDeg(n)*D/Math.max(1e-10,a.angleTo(q)))).normalize();}
 // Actual sampled skinned vertices against a torso capsule, not mesh/mesh intersection.
 const cache=new WeakMap();
 function clearance(r){
  let ranges=cache.get(r);if(!ranges){const parts=Object.entries(r.parts).sort((a,b)=>a[1]-b[1]);ranges=parts.flatMap(([n,a],i)=>/^(forearm|hand)[LR]$/.test(n)?[{a,b:parts[i+1]?.[1]??r.mesh.geometry.attributes.position.count}]:[]);cache.set(r,ranges);}
  const a=pos(r.bones.spine),b=pos(r.bones.upperChest),ab=b.clone().sub(a),den=Math.max(1e-10,ab.lengthSq()),v=V(),tmp=V();let penalty=0,hits=0,depth=0;
  for(const range of ranges)for(let i=range.a;i<range.b;i+=12){r.mesh.getVertexPosition(i,v).applyMatrix4(r.mesh.matrixWorld);const t=clamp(tmp.copy(v).sub(a).dot(ab)/den,0,1),d=Math.max(0,.13-v.distanceTo(tmp.copy(a).addScaledVector(ab,t)));if(d){penalty+=d*d;hits++;depth=Math.max(depth,d);}}
  return {penalty,hits,depth};
 }
 function refine(frames,rig,restore,clip){
  let changed=0,asymFrames=0,sweepFrames=0,clearanceAccepted=0,rejected=0,beforePenalty=0,afterPenalty=0,beforeHits=0,afterHits=0,maxDelta=0;const framesOut=[];
  for(let f=0;f<frames.length;f++){
   const item=frames[f],base=item.v2,weight=env(f,1,392,8)*preserve(f),asym=env(f,36,80,5),sweep=env(f,88,134,6),phrase=env(f,218,300,7);
   if(weight<1e-8){framesOut.push(base);continue;}
   const prev=frames[Math.max(0,f-1)].v2,next=frames[Math.min(480,f+1)].v2,pose=clip.sample(f/30),q={...base.q};
   for(const n of names){const original=Q(base.q[n]),mid=Q(prev.q[n]).slerp(Q(next.q[n]),.5),alpha=.18*weight*(1-.7*Math.max(asym,sweep,phrase));q[n]=original.clone().slerp(mid,alpha).normalize().toArray();}
   const add=(n,axis,deg)=>{q[n]=Q(q[n]).multiply(rot(axis,deg*weight)).normalize().toArray();};
   const accent=pulse(f,[42,48,54,60,66,228,246,258,270,282,294]);
   for(const s of S){const d=s==='L'?1:-1,active=s==='L'?asym:0,passive=s==='R'?asym:0,alt=s==='L'?1:-1;
    add('forearm'+s,[0,d,0],active*(9*accent+1)+passive*(.8+2*pulse(f,[45,57,69]))+phrase*(2.5+2*alt*Math.sin((f-222)*Math.PI/12)));
    add('hand'+s,[0,0,d],active*(7*accent-1)+passive*(3*pulse(f,[45,57,69])));
    add('clavicle'+s,[0,0,d],active*1.8*accent+passive*.8);
   }
   const phase=clamp((f-88)/46,0,1)*2*Math.PI;
   add('upperArmR',[0,0,1],sweep*8*Math.sin(phase));
   add('upperArmR',[0,1,0],sweep*10*(1-Math.cos(phase))/2);
   add('forearmR',[0,-1,0],sweep*(-5*Math.sin(phase)));
   add('handR',[1,0,0],sweep*6*Math.sin(phase-.35));
   add('upperArmL',[0,0,1],sweep*2*Math.sin(phase-.8));
   const transfer=clamp(pose.contact[0]-pose.contact[1],-1,1);
   add('spine',[0,0,1],transfer*1.4);add('spine2',[0,0,1],transfer*.8);
   add('chest',[0,1,0],asym*1.7*accent-sweep*1.9*Math.sin(phase));
   add('upperChest',[0,0,1],-transfer*.9);
   add('neck',[0,1,0],-asym*2*accent-sweep*2*Math.sin(phase));
   add('head',[0,1,0],asym*.9*accent+sweep*.8*Math.sin(phase));
   for(const n of names)q[n]=limit(Q(q[n]),Q(base.q[n]),n).toArray();
   restore(rig,base);const old=clearance(rig),candidate={...base,q};
   let best=base,bestMetric=old;
   for(const scale of [1,.5,.25]){const trial={...candidate,q:{...base.q}};for(const n of names)trial.q[n]=Q(base.q[n]).slerp(Q(q[n]),scale).toArray();restore(rig,trial);const m=clearance(rig);
    if(m.penalty<=old.penalty+1e-8&&m.depth<=old.depth+.0005){best=trial;bestMetric=m;break;}}
   if(best===base)rejected++;
   // Independent arm recovery: a collision on one arm must not cancel the
   // other arm's accent. Try bounded hinge alternatives against the same
   // whole-body clearance limits, retaining the already accepted pose.
   if(asym>0){for(const side of S){
    const n='forearm'+side,sign=side==='L'?1:-1,original=Q(base.q[n]),active=side==='L';
    const wanted=asym*weight*(active?5+3*accent:0.9+1.8*pulse(f,[45,57,69]));
    const existing=original.angleTo(Q(best.q[n]))/D;
    if(existing>=wanted*.6)continue;
    let accepted=false;
    for(const axis of [[0,sign,0],[sign,0,0]]){if(accepted)break;for(const scale of [1,-1,.5,-.5,.25,-.25]){
     const target=limit(original.clone().multiply(rot(axis,wanted*scale)),original,n),trial={...best,q:{...best.q,[n]:target.toArray()}};
     restore(rig,trial);const m=clearance(rig);
     if(m.penalty<=old.penalty+1e-8&&m.depth<=old.depth+.0005){best=trial;bestMetric=m;accepted=true;break;}
    }}
   }}
   if(bestMetric.penalty>1e-7){for(const side of S){
    restore(rig,best);const upper=rig.bones['upperArm'+side],hand=pos(rig.bones['hand'+side]),center=pos(rig.bones.chest),out=hand.clone().sub(center);out.y=0;if(out.lengthSq()<1e-8)continue;out.normalize();
    const pivot=pos(upper),dir=hand.clone().sub(pivot);if(dir.lengthSq()<1e-8)continue;const wanted=dir.clone().addScaledVector(out,.025*weight).normalize(),delta=Q().setFromUnitVectors(dir.normalize(),wanted),parent=worldQ(upper.parent);
    const name='upperArm'+side,local=parent.clone().invert().multiply(delta).multiply(parent).multiply(Q(best.q[name]));const q2={...best.q,[name]:limit(local,Q(base.q[name]),name).toArray()},trial={...best,q:q2};restore(rig,trial);const m=clearance(rig);
    if(m.penalty<bestMetric.penalty-1e-9&&m.depth<=bestMetric.depth+.0001){best=trial;bestMetric=m;clearanceAccepted++;}
   }}
   let change=0;for(const n of names)change=Math.max(change,Q(base.q[n]).angleTo(Q(best.q[n]))/D);
   maxDelta=Math.max(maxDelta,change);if(change>.01){changed++;if(asym>.1)asymFrames++;if(sweep>.1)sweepFrames++;}
   beforePenalty+=old.penalty;afterPenalty+=bestMetric.penalty;beforeHits+=old.hits;afterHits+=bestMetric.hits;framesOut.push(best);
  }
  return {frames:framesOut,stats:{changed,asymFrames,sweepFrames,clearanceAccepted,rejected,beforePenalty,afterPenalty,beforeHits,afterHits,maxDelta}};
 }
 return {refine,clearance,names};
}
