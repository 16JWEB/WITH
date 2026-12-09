// R11: source screenshot correction, not calibrated 3D. Existing 67-bone R8/R10 rig.
export const R11_KEYS=[
// frame, hip L/R, knee L/R, ankle L/R, shoulder L/R, visible elbow/wrist
[108,[128,329],[185,345],[135,451],[186,452],[137,569],[179,569],[140,203],[203,219],[111,154],[91,112]],
[113,[128,329],[184,344],[137,450],[183,452],[140,569],[180,569],[141,207],[206,221],[111,152],[75,105]],
[118,[130,330],[186,344],[142,450],[183,454],[140,570],[184,570],[141,211],[211,220],[111,153],[77,105]],
[127,[130,331],[183,345],[140,451],[180,454],[140,570],[182,570],[144,215],[211,220],[101,192],[48,176]],
[137,[150,346],[195,334],[127,459],[166,456],[158,570],[194,565],[133,220],[209,224],[237,274],[273,323]]];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
export function bakeJuniR11(T,target,visible,applyR10){
 if(target.rig.skeleton.bones.length!==67||!visible?.mesh||!visible?.hands)throw Error('R11 requires female rig');
 const g=target.group,b=target.rig.bones,sk=target.rig.skeleton,V=(...a)=>new T.Vector3(...a),Q=()=>new T.Quaternion(),pos=n=>n.getWorldPosition(V()),wq=n=>n.getWorldQuaternion(Q());
 const update=()=>{g.updateMatrixWorld(true);sk.update();};
 const capture=()=>({p:g.position.clone(),q:g.quaternion.clone(),j:sk.bones.map(n=>({p:n.position.clone(),q:n.quaternion.clone(),s:n.scale.clone()}))});
 function restore(f){g.position.copy(f.p);g.quaternion.copy(f.q);sk.bones.forEach((n,k)=>{n.position.copy(f.j[k].p);n.quaternion.copy(f.j[k].q);n.scale.copy(f.j[k].s);});update();}
 function rotate(n,q,w){n.quaternion.slerp(wq(n.parent).invert().multiply(q).normalize(),w).normalize();n.updateMatrixWorld(true);}
 function aim(n,c,d,w){const a=pos(c).sub(pos(n));if(a.lengthSq()>1e-9&&d.lengthSq()>1e-9)rotate(n,Q().setFromUnitVectors(a.normalize(),d.clone().normalize()).multiply(wq(n)),w);}
 function key(i){let k=0;while(k<R11_KEYS.length-2&&i>R11_KEYS[k+1][0])k++;const a=R11_KEYS[k],z=R11_KEYS[k+1],u=smooth((i-a[0])/(z[0]-a[0]));return a.slice(1).map((p,j)=>p.map((x,k)=>x+(z[j+1][k]-x)*u));}
 const screenDir=(p,q)=>V(q[0]-p[0],p[1]-q[1],0).normalize();
 function projected(n,c,p,q,w){const cur=pos(c).sub(pos(n)).normalize(),d=screenDir(p,q),z=clamp(cur.z,-.7,.7);d.multiplyScalar(Math.sqrt(1-z*z));d.z=z;aim(n,c,d,w);}
 const actual=[];for(const root of [visible.mesh,visible.hands,visible.head])root.traverse(o=>{if(o.isMesh){const a=o.geometry.attributes.position,ids=o.geometry.index?[...new Set(o.geometry.index.array)]:Array.from({length:a.count},(_,i)=>i);actual.push({o,a,ids});}});
 function floor(){visible.syncHead();let min=Infinity;const v=V();for(const {o,a,ids} of actual)for(const j of ids){v.fromBufferAttribute(a,j);if(o.isSkinnedMesh)o.applyBoneTransform(j,v);min=Math.min(min,v.applyMatrix4(o.matrixWorld).y);}return min;}
 function footIK(s,goal,w,pole){const hip=b['thigh'+s],knee=b['shin'+s],foot=b['foot'+s],H=pos(hip),K=pos(knee),F=pos(foot),l1=K.distanceTo(H),l2=F.distanceTo(K),d=goal.clone().sub(H),dist=clamp(d.length(),Math.abs(l1-l2)+.0001,l1+l2-.0001);if(d.lengthSq()<1e-9)return;d.normalize();const a=(l1*l1-l2*l2+dist*dist)/(2*dist),h=Math.sqrt(Math.max(0,l1*l1-a*a));let u=pole.clone().addScaledVector(d,-pole.dot(d));if(u.lengthSq()<1e-7)u=V(0,0,1).addScaledVector(d,-d.z);u.normalize();const k=H.clone().addScaledVector(d,a).addScaledVector(u,h);aim(hip,knee,k.clone().sub(H),w);aim(knee,foot,goal.clone().sub(pos(knee)),w);}
 const lo=98,hi=148,base=[],raw=[];
 for(let i=lo;i<=hi;i++){applyR10(i);base.push(capture());const w=smooth((i-lo)/10)*smooth((hi-i)/11),p=key(i),standing=1-smooth((i-127)/10),a=['L','R'].map(s=>pos(b['foot'+s])),fq=['L','R'].map(s=>wq(b['foot'+s]));if(w>0){
 const scale=(pos(b.upperArmL).y+pos(b.upperArmR).y-a[0].y-a[1].y)/2/Math.max(1,(p[4][1]+p[5][1]-p[6][1]-p[7][1])/2),desiredX=(a[0].x+a[1].x)/2+((p[0][0]+p[1][0]-p[4][0]-p[5][0])/2)*scale;
 const desiredY=(a[0].y+a[1].y)/2+((p[4][1]+p[5][1]-p[0][1]-p[1][1])/2)*scale;
 g.position.x+=clamp(desiredX-pos(b.pelvis).x,-.085,.085)*w*.75;g.position.y+=clamp(desiredY-pos(b.pelvis).y,-.065,.065)*w*.6;update();
 const Z=V(0,0,1);for(const [n,l,r,j,k] of [[b.pelvis,b.thighL,b.thighR,0,1],[b.upperChest,b.upperArmL,b.upperArmR,6,7]]){const cur=pos(r).sub(pos(l)),d=screenDir(p[j],p[k]),ang=Math.atan2(Math.sin(Math.atan2(d.y,d.x)-Math.atan2(cur.y,cur.x)),Math.cos(Math.atan2(d.y,d.x)-Math.atan2(cur.y,cur.x)));rotate(n,Q().setFromAxisAngle(Z,clamp(ang,-.3,.3)).multiply(wq(n)),w*.8);}
 for(const [j,s] of ['L','R'].entries()){const pole=screenDir(p[j],p[2+j]);pole.z=.40*(1-standing)+.10*standing;footIK(s,a[j],w*.96,pole);rotate(b['foot'+s],fq[j],w);}
 // Visible arm only: preserve anatomical ownership across the turn.
 if(i<=127){projected(b.upperArmL,b.forearmL,p[6],p[8],w*.8);projected(b.forearmL,b.handL,p[8],p[9],w*.8);}else if(i>=137){projected(b.upperArmR,b.forearmR,p[7],p[8],w*.7);projected(b.forearmR,b.handR,p[8],p[9],w*.7);}
 }raw.push(capture());}
 const f=raw.map((r,i)=>{const a=base[i];if(!i||i===hi-lo)return a;return {p:r.p.clone(),q:r.q.clone(),j:a.j.map((n,k)=>{let q=Q(),sum=0;for(let d=-1;d<=1;d++){const t=clamp(i+d,0,hi-lo),w=2-Math.abs(d),v=base[t].j[k].q.clone().invert().multiply(raw[t].j[k].q);if(!sum)q.copy(v);else q.slerp(v,w/(sum+w));sum+=w;}return {p:n.p.clone(),q:n.q.clone().multiply(q).normalize(),s:n.s.clone()};})};});
 const limit=Math.PI/6;for(let pass=0;pass<8;pass++)for(const sign of [1,-1])for(let j=1;j<hi-lo;j++){const i=sign===1?j:hi-lo-j;for(let k=0;k<f[i].j.length;k++){const a=f[i-sign].j[k].q,z=f[i].j[k].q,d=a.angleTo(z);if(d>limit)z.copy(a.clone().slerp(z,limit/d)).normalize();}}
 for(let i=1;i<hi-lo;i++){restore(f[i]);const y=floor();f[i].p.y-=y;}
 function apply(i){if(!Number.isInteger(i)||i<0||i>480)throw Error('Invalid frame');const st=applyR10(i);if(i>lo&&i<hi){restore(f[i-lo]);visible.syncHead();}return {...st,r11Adjusted:i>lo&&i<hi};}
 return {apply};
}
