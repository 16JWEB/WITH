// R13 isolated frontal palm push. Rig L = screen-left; palm flex side = local -Y.
// Source-reviewed manual targets, not calibrated 3D. Torso and legs are unchanged.
const K=[
[161,[.04,.16,.43],[-.08,-.10,.44],[.18,.97,.06],[-.15,.98,.05]],
[165,[.01,-.07,.49],[-.10,.13,.46],[.10,.99,.03],[-.28,.96,.04]],
[167,[.02,-.10,.50],[-.09,.15,.46],[.07,.99,.02],[-.85,.52,.03]],
[171,[.02,-.10,.50],[-.08,.12,.48],[.10,.99,.03],[-.36,.93,.03]],
[174,[.09,.01,.49],[0,-.025,.50],[.45,.89,.03],[.05,.99,.04]],
[177,[.11,.28,.24],[-.05,.29,.25],[.20,.97,.05],[-.12,.98,.04]]];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
export function bakeJuniR13(T,target,visible,applyR12){
 const g=target.group,b=target.rig.bones,sk=target.rig.skeleton,V=(...a)=>new T.Vector3(...a),Q=()=>new T.Quaternion(),pos=n=>n.getWorldPosition(V()),wq=n=>n.getWorldQuaternion(Q());
 if(sk.bones.length!==67||!visible?.mesh||!visible?.hands)throw Error('R13 requires visible JUNI rig');
 const lo=157,hi=182,update=()=>{g.updateMatrixWorld(true);sk.update();};
 const snap=()=>sk.bones.map(n=>n.quaternion.clone());
 function restore(f){sk.bones.forEach((n,k)=>n.quaternion.copy(f[k]));update();}
 function set(n,q,w=1){n.quaternion.slerp(wq(n.parent).invert().multiply(q).normalize(),w).normalize();n.updateMatrixWorld(true);}
 function aim(n,c,d,w=1){const a=pos(c).sub(pos(n));if(a.lengthSq()>1e-9&&d.lengthSq()>1e-9)set(n,Q().setFromUnitVectors(a.normalize(),d.clone().normalize()).multiply(wq(n)),w);}
 function cue(i){let k=0;while(k<K.length-2&&i>K[k+1][0])k++;const a=K[k],z=K[k+1],u=smooth((i-a[0])/(z[0]-a[0]));return a.slice(1).map((p,j)=>V(...p).lerp(V(...z[j+1]),u));}
 function wristIK(s,goal,w){const a=b['upperArm'+s],e=b['forearm'+s],h=b['hand'+s],A=pos(a),E=pos(e),H=pos(h),l1=A.distanceTo(E),l2=E.distanceTo(H),d=goal.clone().sub(A);if(d.lengthSq()<1e-9)return;const len=clamp(d.length(),Math.abs(l1-l2)+.001,l1+l2-.002);d.normalize();const along=(l1*l1-l2*l2+len*len)/(2*len),rad=Math.sqrt(Math.max(0,l1*l1-along*along));const pole=V(s==='L'?-.10:.10,-1,.08);pole.addScaledVector(d,-pole.dot(d)).normalize();const joint=A.clone().addScaledVector(d,along).addScaledVector(pole,rad);aim(a,e,joint.sub(A),w);aim(e,h,goal.clone().sub(pos(e)),w);}
 // Signed normal, never accept the back of the hand as a frontal palm.
 function palmNormal(s){return V(0,-1,0).applyQuaternion(wq(b['hand'+s])).normalize();}
 function hand(s,d,w){const n=b['hand'+s];aim(n,b['middle1'+s],d,w);const axis=pos(b['middle1'+s]).sub(pos(n)).normalize(),normal=palmNormal(s),desired=V(0,0,1).addScaledVector(axis,-axis.z);normal.addScaledVector(axis,-normal.dot(axis));if(normal.lengthSq()>1e-8&&desired.lengthSq()>1e-8){normal.normalize();desired.normalize();const ang=Math.atan2(axis.dot(V().crossVectors(normal,desired)),normal.dot(desired));set(n,Q().setFromAxisAngle(axis,ang).multiply(wq(n)),w);}
 const sign=s==='L'?1:-1,D=Math.PI/180;for(const [j,f] of ['thumb','index','middle','ring','pinky'].entries())for(let k=1;k<=3;k++){const flex=f==='thumb'?[8,11,8][k-1]:[6,9,5][k-1],spread=k===1?(f==='thumb'?20:(j-2)*9):0;b[f+k+s].quaternion.slerp(Q().setFromEuler(new T.Euler(0,sign*spread*D,sign*flex*D,'XYZ')),w*.85).normalize();}update();}
 const before=[],raw=[];for(let i=lo;i<=hi;i++){applyR12(i);before.push(snap());const w=smooth((i-lo)/7)*smooth((hi-i)/7),c=cue(i);if(w>0){for(const [j,s] of ['L','R'].entries()){const goal=pos(b['upperArm'+s]).add(c[j]);wristIK(s,goal,w);hand(s,c[j+2].normalize(),w);}}raw.push(snap());}
 const f=raw.map((r,i)=>{const a=before[i];if(!i||i===hi-lo)return a;return a.map((n,k)=>{let q=Q(),sum=0;for(let d=-1;d<=1;d++){const t=clamp(i+d,0,hi-lo),w=2-Math.abs(d),v=before[t][k].clone().invert().multiply(raw[t][k]);if(!sum)q.copy(v);else q.slerp(v,w/(sum+w));sum+=w;}return n.clone().multiply(q).normalize();});});
 const active=sk.bones.map(n=>/^(upperArm|forearm|hand|thumb[123]|index[123]|middle[123]|ring[123]|pinky[123])[LR]$/.test(n.name));
 const lim=Math.PI/6;for(let pass=0;pass<8;pass++)for(const sign of [1,-1])for(let j=1;j<hi-lo;j++){const i=sign===1?j:hi-lo-j;for(let k=0;k<f[i].length;k++){if(!active[k])continue;const a=f[i-sign][k],z=f[i][k],d=a.angleTo(z);if(d>lim)z.copy(a.clone().slerp(z,lim/d)).normalize();}}
 function apply(i){if(!Number.isInteger(i)||i<0||i>480)throw Error('Invalid frame');const st=applyR12(i),normalsBefore=['L','R'].map(s=>palmNormal(s).toArray());if(i>lo&&i<hi){restore(f[i-lo]);visible.syncHead();}return {...st,r13:i>lo&&i<hi?{normalsBefore,normals:['L','R'].map(s=>palmNormal(s).toArray()),wrists:['L','R'].map(s=>pos(b['hand'+s]).sub(pos(b['upperArm'+s])).toArray())}:null};}return {apply};
}
