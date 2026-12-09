// R14 offline candidate: source-reviewed monocular pose cues, not measured 3D.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
// Frame, kick thigh/shin, overhead upper/lower arm, opposite upper/lower arm.
const K=[
[365,[-.1,-.5,.85],[0,-.93,.2],[-.15,.95,.1],[.1,.98,.1],[.05,.95,.1],[-.1,.98,.1]],
[370,[-.12,.48,.87],[-.1,.94,.28],[-.14,-.98,.1],[-.12,-.98,.03],[.12,-.98,.1],[.08,-.98,.03]],
[374,[-.08,.97,.23],[-.08,.99,.08],[-.20,-.97,.05],[-.17,-.98,.02],[.10,-.99,.03],[.08,-.99,.02]],
[377,[-.10,.55,.83],[.02,-.30,.95],[-.50,.55,.25],[.3,.9,.15],[.20,-.90,.15],[-.5,.78,.3]],
[382,[-.02,-.85,.53],[.05,-.96,-.15],[-.48,.86,.12],[.87,.42,.12],[.12,-.80,.35],[-.60,.75,.25]],
[387,[.13,-.99,.02],[.02,-.99,-.02],[-.14,.98,.04],[.85,.18,-.12],[.12,-.88,.2],[-.48,.83,.24]],
[392,[.10,-.99,.02],[.01,-.99,0],[-.10,.98,.10],[.70,.40,.35],[.17,-.80,.32],[-.35,.90,.12]]];
export function bakeJuniR14(T,target,visible,applyR13){
 const g=target.group,b=target.rig.bones,sk=target.rig.skeleton,V=(...a)=>new T.Vector3(...a),Q=()=>new T.Quaternion(),pos=n=>n.getWorldPosition(V()),wq=n=>n.getWorldQuaternion(Q());
 if(sk.bones.length!==67||!visible?.mesh||!visible?.hands||!visible?.head)throw Error('R14 requires visible JUNI');
 const update=()=>{g.updateMatrixWorld(true);sk.update();},snap=()=>({p:g.position.clone(),q:g.quaternion.clone(),j:sk.bones.map(n=>({p:n.position.clone(),q:n.quaternion.clone(),s:n.scale.clone()}))});
 function restore(f){g.position.copy(f.p);g.quaternion.copy(f.q);sk.bones.forEach((n,k)=>{n.position.copy(f.j[k].p);n.quaternion.copy(f.j[k].q);n.scale.copy(f.j[k].s);});update();}
 function set(n,q,w=1){n.quaternion.slerp(wq(n.parent).invert().multiply(q).normalize(),w).normalize();n.updateMatrixWorld(true);}
 function aim(n,c,d,w=1){const a=pos(c).sub(pos(n));if(a.lengthSq()>1e-9&&d.lengthSq()>1e-9)set(n,Q().setFromUnitVectors(a.normalize(),d.clone().normalize()).multiply(wq(n)),w);}
 function cue(i){let k=0;while(k<K.length-2&&i>K[k+1][0])k++;const a=K[k],z=K[k+1],u=smooth((i-a[0])/(z[0]-a[0]));return a.slice(1).map((p,j)=>V(...p).lerp(V(...z[j+1]),u).normalize());}
 const actual=[];for(const root of [visible.mesh,visible.hands,visible.head])root.traverse(o=>{if(o.isMesh){const a=o.geometry.attributes.position,ids=o.geometry.index?[...new Set(o.geometry.index.array)]:Array.from({length:a.count},(_,i)=>i);actual.push({o,a,ids});}});
 function floor(){visible.syncHead();let low=Infinity;const v=V();for(const {o,a,ids} of actual)for(const j of ids){v.fromBufferAttribute(a,j);if(o.isSkinnedMesh)o.applyBoneTransform(j,v);low=Math.min(low,v.applyMatrix4(o.matrixWorld).y);}return low;}
 function palmDown(s,w){const n=b['hand'+s],axis=pos(b['middle1'+s]).sub(pos(n)).normalize(),normal=V(0,-1,0).applyQuaternion(wq(n)),desired=V(0,-1,0).addScaledVector(axis,axis.y);normal.addScaledVector(axis,-normal.dot(axis));if(normal.lengthSq()<1e-8||desired.lengthSq()<1e-8)return;normal.normalize();desired.normalize();const angle=Math.atan2(axis.dot(V().crossVectors(normal,desired)),normal.dot(desired));set(n,Q().setFromAxisAngle(axis,angle).multiply(wq(n)),w);}
 function fingers(s,w){for(const [j,f] of ['thumb','index','middle','ring','pinky'].entries())for(let k=1;k<=3;k++){const sign=s==='L'?1:-1;b[f+k+s].quaternion.slerp(Q().setFromEuler(new T.Euler(0,sign*(k===1?(j-2)*.07:0),sign*.07,'XYZ')),w).normalize();}update();}
 const active=i=>(i>363&&i<397)||i>421;
 const base=[],raw=[];for(let i=0;i<=480;i++){applyR13(i);base.push(snap());if(i>363&&i<397){const w=smooth((i-363)/7)*smooth((397-i)/5),[th,sh,lu,ll,ru,rl]=cue(i),kick=smooth((i-365)/6)*smooth((382-i)/5),front=Q().setFromEuler(new T.Euler(0,-.08,-.06,'YXZ'));
 set(b.pelvis,front,w*.92);set(b.upperChest,Q().setFromEuler(new T.Euler(0,-.05,.04,'YXZ')),w);set(b.head,Q().setFromEuler(new T.Euler(.035,-.04,0,'YXZ')),w*.9);
 aim(b.thighL,b.shinL,th,w);aim(b.shinL,b.footL,sh,w);aim(b.footL,b.toeL,V(-.04,.97,.23),w*kick);aim(b.thighR,b.shinR,V(.02,-.97,.23),w*kick);aim(b.shinR,b.footR,V(-.03,-.98,-.2),w*kick);
 for(const [s,u,l] of [['L',lu,ll],['R',ru,rl]]){aim(b['upperArm'+s],b['forearm'+s],u,w);aim(b['forearm'+s],b['hand'+s],l,w);}
 const arc=smooth((i-377)/5);aim(b.handL,b.middle1L,V(.75,-.55,.16),w*arc);aim(b.handR,b.middle1R,V(-.24,.96,.05),w*arc);fingers('L',w*.6);fingers('R',w*.6);
 }else if(i>421){const w=smooth((i-421)/11),supine=Q().setFromRotationMatrix(new T.Matrix4().makeBasis(V(-1,0,0),V(0,0,1),V(0,1,0)));for(const n of [b.pelvis,b.upperChest,b.head])set(n,supine,w);
 const raise=smooth((i-432)/8);for(const [s,sign] of [['L',1],['R',-1]]){const up=s==='R'?V(-.09,.98,-.04):V(.11,.93,-.34),lower=s==='R'?V(-.12,-.46,-.88).lerp(V(-.12,.99,0),raise):V(.03,-.94,-.34);aim(b['thigh'+s],b['shin'+s],up,w);aim(b['shin'+s],b['foot'+s],lower,w);aim(b['foot'+s],b['toe'+s],s==='R'?V(-.08,.99,.06):V(0,-.15,-.98),w);aim(b['upperArm'+s],b['forearm'+s],V(sign*.995,-.025,-.05),w);aim(b['forearm'+s],b['hand'+s],V(sign*.995,-.035,.02),w);aim(b['hand'+s],b['middle1'+s],V(sign*.99,-.05,.02),w);palmDown(s,w);fingers(s,w*.8);}
 }raw.push(snap());}
 const f=raw.map((r,i)=>{const a=base[i];if(!active(i))return a;return {p:r.p.clone(),q:r.q.clone(),j:a.j.map((n,k)=>{let q=Q(),sum=0;for(let d=-1;d<=1;d++){const t=clamp(i+d,0,480),w=2-Math.abs(d),v=base[t].j[k].q.clone().invert().multiply(raw[t].j[k].q);if(!sum)q.copy(v);else q.slerp(v,w/(sum+w));sum+=w;}return {p:n.p.clone(),q:n.q.clone().multiply(q).normalize(),s:n.s.clone()};})};});
 const lim=Math.PI/6;for(let pass=0;pass<10;pass++)for(const sign of [1,-1])for(let j=1;j<481;j++){const i=sign===1?j:480-j;if(!active(i))continue;for(let k=0;k<f[i].j.length;k++){const a=f[i-sign].j[k].q,z=f[i].j[k].q,d=a.angleTo(z);if(d>lim)z.copy(a.clone().slerp(z,lim/d)).normalize();}}
 for(let i=0;i<=480;i++)if(active(i)){restore(f[i]);const low=floor();f[i].p.y-=low;}
 function apply(i){if(!Number.isInteger(i)||i<0||i>480)throw Error('Invalid frame');const st=applyR13(i);if(active(i)){restore(f[i]);visible.syncHead();}return {...st,r14:active(i)};}return {apply};
}
