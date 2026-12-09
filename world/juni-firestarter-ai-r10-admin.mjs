// Opt-in R10: user-marked pose cues. Depth is authored, not calibrated capture.
// L = negative X (anatomical right); preserve the same arm throughout the turn.
export const R10_KEYS=[
// frame, pelvis yaw/roll, chest yaw/roll, head yaw/roll, hip shift X/Y, L upper/lower, R upper/lower, L/R hand
[98,-12,-8,-25,-4,-20,0,-.025,0,[.30,.30,.80],[.8,.10,.2],[.17,-.95,-.12],[-.30,-.90,-.25],[.6,.2,.1],[0,-1,0]],
[104,-12,-8,-36,-7,-43,-4,-.04,0,[-.18,.65,.70],[.70,.05,.70],[.10,-.98,-.15],[-.18,-.95,-.22],[-.10,.98,0],[0,-1,0]],
[108,-14,-12,-40,-8,-55,-5,-.055,0,[-.53,.84,.08],[-.37,.93,.03],[.13,-.98,-.12],[-.16,-.92,-.32],[-.32,.94,0],[0,-1,0]],
[113,-17,-14,-48,-9,-63,-7,-.07,0,[-.55,.83,.03],[-.47,.88,.01],[.10,-.98,-.18],[-.23,-.94,-.23],[-.3,.94,0],[0,-1,0]],
[118,-20,-13,-61,-8,-85,-9,-.07,0,[-.52,.85,-.04],[-.50,.86,-.02],[.10,-.96,-.26],[-.19,-.96,-.19],[-.32,.94,0],[0,-1,0]],
[123,-19,-13,-62,-8,-87,-10,-.07,0,[-.58,.81,-.05],[-.50,.86,0],[.13,-.96,-.24],[-.19,-.96,-.16],[-.32,.94,0],[0,-1,0]],
[127,-15,-12,-50,-8,-73,-9,-.06,0,[-.95,.28,-.06],[-.98,.13,0],[.12,-.98,-.15],[-.16,-.98,-.12],[-.99,.10,0],[0,-1,0]],
[132,-8,-12,-15,-6,-14,-7,-.04,-.02,[-.62,-.77,.03],[-.7,-.70,.05],[.32,-.85,.23],[-.47,.65,.51],[-.6,-.78,0],[-.55,.75,.18]],
[137,16,11,22,9,35,12,.035,-.055,[-.15,-.96,-.20],[.06,-.98,-.14],[.52,-.85,.05],[.68,-.72,.03],[.05,-.98,0],[.95,.05,.10]],
[143,19,12,18,6,30,13,.04,-.06,[-.12,-.98,-.10],[.03,-.98,0],[.55,-.83,0],[.69,-.71,.04],[0,-1,0],[.98,.03,.10]],
[150,4,6,4,2,0,0,.02,-.02,[-.13,-.98,0],[.02,-1,0],[.55,-.83,0],[.58,-.81,.04],[0,-1,0],[.50,-.85,.03]]];
export function bakeJuniR10(T,target,visible,applyR9){
 const g=target.group,b=target.rig.bones,sk=target.rig.skeleton,V=(...a)=>new T.Vector3(...a),Q=()=>new T.Quaternion(),pos=n=>n.getWorldPosition(V()),wq=n=>n.getWorldQuaternion(Q());
 if(sk.bones.length!==67||!visible?.mesh||!visible?.hands)throw Error('Expected R8 female rig and visible skin');
 const lo=90,hi=157,clamp=(x,a,z)=>Math.max(a,Math.min(z,x)),smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);},weight=i=>smooth((i-lo)/8)*smooth((hi-i)/7),rad=Math.PI/180;
 const update=()=>{g.updateMatrixWorld(true);sk.update();};
 const capture=()=>({p:g.position.clone(),q:g.quaternion.clone(),j:sk.bones.map(n=>({p:n.position.clone(),q:n.quaternion.clone(),s:n.scale.clone()}))});
 function restore(f){g.position.copy(f.p);g.quaternion.copy(f.q);sk.bones.forEach((n,k)=>{n.position.copy(f.j[k].p);n.quaternion.copy(f.j[k].q);n.scale.copy(f.j[k].s);});update();}
 function rotate(n,q,w){n.quaternion.slerp(wq(n.parent).invert().multiply(q).normalize(),w).normalize();n.updateMatrixWorld(true);}
 function aim(n,c,v,w){const a=pos(c).sub(pos(n));if(a.lengthSq()<1e-9||v.lengthSq()<1e-9)return;rotate(n,Q().setFromUnitVectors(a.normalize(),v.clone().normalize()).multiply(wq(n)),w);}
 function orient(n,yaw,roll,w,pitch=0){rotate(n,Q().setFromEuler(new T.Euler(pitch*rad,yaw*rad,roll*rad,'ZXY')),w);}
 function key(i){let k=0;while(k<R10_KEYS.length-2&&i>R10_KEYS[k+1][0])k++;const a=R10_KEYS[k],c=R10_KEYS[k+1],u=smooth((i-a[0])/(c[0]-a[0]));return a.slice(1).map((x,j)=>Array.isArray(x)?V(...x).lerp(V(...c[j+1]),u).normalize():x+(c[j+1]-x)*u);}
 const actual=[];for(const root of [visible.mesh,visible.hands,visible.head])root.traverse(o=>{if(o.isMesh){const a=o.geometry.attributes.position,ids=o.geometry.index?[...new Set(o.geometry.index.array)]:Array.from({length:a.count},(_,i)=>i);actual.push({o,a,ids});}});
 function floor(){visible.syncHead();let min=Infinity;const v=V();for(const {o,a,ids} of actual)for(const j of ids){v.fromBufferAttribute(a,j);if(o.isSkinnedMesh)o.applyBoneTransform(j,v);min=Math.min(min,v.applyMatrix4(o.matrixWorld).y);}return min;}
 const base=[],raw=[];applyR9(104);const feet=['L','R'].map(s=>pos(b['foot'+s])),footQ=['L','R'].map(s=>wq(b['foot'+s]));
 function footIK(s,goal,w){for(let k=0;k<6;k++)for(const n of [b['shin'+s],b['thigh'+s]]){const a=pos(b['foot'+s]).sub(pos(n)),d=goal.clone().sub(pos(n));if(a.lengthSq()>1e-8&&d.lengthSq()>1e-8)rotate(n,Q().setFromUnitVectors(a.normalize(),d.normalize()).multiply(wq(n)),w*.7);}}
 for(let i=lo;i<=hi;i++){applyR9(i);base.push(capture());const w=weight(i),[py,pr,cy,cr,hy,hr,dx,dy,lu,ll,ru,rl,lh,rh]=key(i);if(w>0){
 orient(b.pelvis,py,pr*.75,w);orient(b.upperChest,cy,cr*.8,w);orient(b.head,hy,hr,w,10+15*smooth((i-108)/10)*smooth((132-i)/5));g.position.x+=dx*w*.8;g.position.y+=dy*w;update();
 for(const [s,u,l,h] of [['L',lu,ll,lh],['R',ru,rl,rh]]){aim(b['upperArm'+s],b['forearm'+s],u,w);aim(b['forearm'+s],b['hand'+s],l,w);aim(b['hand'+s],b['middle1'+s],h,w*.88);}
 const openL=smooth((i-104)/4)*smooth((132-i)/5),openR=smooth((i-132)/5);for(const [s,open] of [['L',openL],['R',openR]])for(const f of ['index','middle','ring','pinky'])for(let j=1;j<=3;j++)b[f+j+s].quaternion.slerp(Q(),w*open*.7).normalize();update();
 const plant=smooth((i-98)/6)*smooth((133-i)/5);if(plant>0)for(const [j,s] of ['L','R'].entries()){footIK(s,feet[j],plant*w);rotate(b['foot'+s],footQ[j],plant*w);}
 const bend=smooth((i-130)/7)*smooth((151-i)/8);if(bend>0)for(const [s,sign] of [['L',-1],['R',1]]){const q=wq(b['foot'+s]);aim(b['thigh'+s],b['shin'+s],V(-.18+sign*.04,-.87,.46),bend*w*.8);aim(b['shin'+s],b['foot'+s],V(.20,-.87,-.44),bend*w*.8);rotate(b['foot'+s],q,bend*w);}
 }raw.push(capture());}
 const f=raw.map((r,i)=>{const a=base[i];if(i===0||i===hi-lo)return a;return {p:r.p.clone(),q:r.q.clone(),j:a.j.map((n,k)=>{let q=Q(),sum=0;for(let d=-1;d<=1;d++){const t=clamp(i+d,0,hi-lo),w=2-Math.abs(d),v=base[t].j[k].q.clone().invert().multiply(raw[t].j[k].q);if(!sum)q.copy(v);else q.slerp(v,w/(sum+w));sum+=w;}return {p:n.p.clone(),q:n.q.clone().multiply(q).normalize(),s:n.s.clone()};})};});
 const limit=Math.PI/6;for(let pass=0;pass<8;pass++)for(const sign of [1,-1])for(let j=1;j<hi-lo;j++){const i=sign===1?j:hi-lo-j;for(let k=0;k<f[i].j.length;k++){const a=f[i-sign].j[k].q,z=f[i].j[k].q,d=a.angleTo(z);if(d>limit)z.copy(a.clone().slerp(z,limit/d)).normalize();}}
 for(let i=1;i<hi-lo;i++){restore(f[i]);const y=floor();f[i].p.y-=y;}
 function apply(i){if(!Number.isInteger(i)||i<0||i>480)throw Error('Invalid frame');const st=applyR9(i);if(i>lo&&i<hi){restore(f[i-lo]);visible.syncHead();}return {...st,r10Adjusted:i>lo&&i<hi};}
 return {apply};
}
