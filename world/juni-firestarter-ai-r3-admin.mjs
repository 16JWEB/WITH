// Private offline administrator candidate. No video or observations bundled.
// Rig L = negative X = anatomical right facing the front camera.
export const segments=[['upperArmL','forearmL',12,14],['forearmL','handL',14,16],['upperArmR','forearmR',11,13],['forearmR','handR',13,15],['thighL','shinL',24,26],['shinL','footL',26,28],['thighR','shinR',23,25],['shinR','footR',25,27],['footL','toeL',28,32],['footR','toeR',27,31]];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
export function bakeFirestarterR3(T,target,rows,base,{width=466,height=958}={}){
 if(rows.length!==481||rows.some((r,i)=>r.frame!==i||!Number.isFinite(r.t)||Math.abs(r.t-i/30)>1e-4||r.pose?.length!==33||r.pose.some(p=>![...p.xy,...p.world,p.confidence].every(Number.isFinite))))throw Error('Invalid source');
 const b=target.rig.bones,sk=target.rig.skeleton,g=target.group,V=(...a)=>new T.Vector3(...a),Q=()=>new T.Quaternion(),world=n=>n.getWorldQuaternion(Q()),pos=n=>n.getWorldPosition(V());
 const update=()=>{g.updateMatrixWorld(true);sk.update();};
 const set=(n,q,w)=>{n.quaternion.slerp(world(n.parent).invert().multiply(q).normalize(),w).normalize();n.updateMatrixWorld(true);};
 const ids=x=>Array.isArray(x)?x:[x];
 function point(r,a,screen){const v=V();for(const j of ids(a)){const p=r.pose[j];v.add(screen?V(p.xy[0]*width,-p.xy[1]*height,0):V(p.world[0],-p.world[1],-p.world[2]));}return v.divideScalar(ids(a).length);}
 function obs(i,a,c){const r=rows[i],q=Math.min(...[...ids(a),...ids(c)].map(j=>r.pose[j].confidence)),d=point(r,c,false).sub(point(r,a,false)),s=point(r,c,true).sub(point(r,a,true));if(d.lengthSq()<1e-9||s.lengthSq()<4)return {v:d.normalize(),c:0};d.normalize();s.normalize();const z=clamp(d.z,-.9,.9);s.multiplyScalar(Math.sqrt(1-z*z));s.z=z;return {v:s,c:q*(r.median_core_disagreement_px>35?.55:1)};}
 function est(i,a,b){const center=obs(i,a,b),sum=V();let quality=0,den=0;for(let k=-2;k<=2;k++){const o=obs(clamp(i+k,0,480),a,b),w=3-Math.abs(k),agree=center.c>.6?clamp((o.v.dot(center.v)+.2)/1.2,0,1):1;den+=w;sum.addScaledVector(o.v,w*o.c*o.c*agree);quality+=w*o.c*agree;}return {v:sum.lengthSq()>1e-8?sum.normalize():center.v,c:quality/den};}
 function aim(n,child,d,weight){const w=weight*smooth((d.c-.35)/.5),v=pos(child).sub(pos(n));if(w<=0||d.v.lengthSq()<.5||v.lengthSq()<1e-9)return 0;set(n,Q().setFromUnitVectors(v.normalize(),d.v).multiply(world(n)),w);return w;}
 function orient(n,x,y,w){const X=x.v.clone().normalize(),Y=y.v.clone().addScaledVector(X,-y.v.dot(X));if(X.lengthSq()<.5||Y.lengthSq()<.08)return;Y.normalize();set(n,Q().setFromRotationMatrix(new T.Matrix4().makeBasis(X,Y,V().crossVectors(X,Y).normalize())),w*smooth((Math.min(x.c,y.c)-.4)/.5));}
 const capture=()=>({p:g.position.clone(),q:g.quaternion.clone(),j:sk.bones.map(n=>({p:n.position.clone(),q:n.quaternion.clone(),s:n.scale.clone()}))});
 const restore=r=>{g.position.copy(r.p);g.quaternion.copy(r.q);sk.bones.forEach((n,k)=>{n.position.copy(r.j[k].p);n.quaternion.copy(r.j[k].q);n.scale.copy(r.j[k].s);});update();};
 const raw=[],counts=[];
 for(let i=0;i<=480;i++){base(i/30);update();const floor=smooth((i-384)/40),trunk=est(i,[23,24],[11,12]);
  orient(b.pelvis,est(i,24,23),trunk,.8-.55*floor);orient(b.upperChest,est(i,12,11),trunk,.83-.61*floor);orient(b.head,est(i,8,7),est(i,[11,12],[7,8]),.55-.37*floor);
  let driven=0,handProxy=0;for(const [n,c,a,z] of segments)if(aim(b[n],b[c],est(i,a,z),(n.startsWith('foot')?.72:.95)*(1-.55*floor)))driven++;
  // Coarse wrist-to-finger direction only; keep existing individual finger curls.
  for(const [s,w,a,z] of [['L',16,20,18],['R',15,19,17]])if(aim(b['hand'+s],b['middle1'+s],est(i,w,[a,z]),.55*(1-.65*floor)))handProxy++;
  raw.push(capture());counts.push({driven,handProxy});}
 const f=raw.map((r,i)=>{const a=capture();a.p.copy(r.p);a.q.copy(r.q);for(let j=0;j<a.j.length;j++){a.j[j].p.copy(r.j[j].p);a.j[j].s.copy(r.j[j].s);let n=0;for(let k=-2;k<=2;k++){const v=raw[clamp(i+k,0,480)].j[j].q,w=3-Math.abs(k);if(!n)a.j[j].q.copy(v);else a.j[j].q.slerp(v,w/(n+w));n+=w;}a.j[j].q.normalize();}return a;});
 // Centered smoothing, then bidirectional 30 degree envelope per source interval.
 const limit=Math.PI/6;for(const sign of [1,-1])for(let j=1;j<=480;j++){const i=sign>0?j:480-j,prev=f[i-sign],r=f[i];for(let k=0;k<r.j.length;k++){const a=prev.j[k].q,b=r.j[k].q,d=a.angleTo(b);if(d>limit)b.copy(a.clone().slerp(b,limit/d)).normalize();}const d=prev.q.angleTo(r.q);if(d>limit)r.q.copy(prev.q.clone().slerp(r.q,limit/d)).normalize();}
 const attr=target.mesh.geometry.attributes.position,tmp=V(),floorShift=[];
 for(let i=0;i<=480;i++){restore(f[i]);let low=Infinity;for(let j=0;j<attr.count;j++){target.mesh.applyBoneTransform(j,tmp.fromBufferAttribute(attr,j)).applyMatrix4(target.mesh.matrixWorld);low=Math.min(low,tmp.y);}const dy=-low;f[i].p.y+=dy;floorShift.push(dy);}
 function apply(t){if(!Number.isFinite(t))throw Error('Invalid time');const x=clamp(t,0,16)*30,i=Math.floor(x),j=Math.min(480,i+1),u=x-i,a=f[i],z=f[j];restore(a);g.position.lerp(z.p,u);g.quaternion.slerp(z.q,u);sk.bones.forEach((n,k)=>{n.position.lerp(z.j[k].p,u);n.quaternion.slerp(z.j[k].q,u).normalize();n.scale.lerp(z.j[k].s,u);});update();return {frame:x,...counts[i],floorShift:floorShift[i]};}
 return {apply,counts,floorShift,scope:'model-estimated body and coarse hand direction; retained finger flexion; original frame time'};
}
