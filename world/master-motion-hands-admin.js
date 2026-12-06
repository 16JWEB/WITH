// Stage 2-1-2: hand-local calibrated angle engine, synthetic presets and annotated 30fps track support.
export function createHandEngine(T){
 const F=['thumb','index','middle','ring','pinky'],S=['L','R'],rad=Math.PI/180,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),modes=['wave','tutting','heart','cross','sequence','open-close'],radii=[.0075,.0075,.0065],id=(f,k,s)=>f+(k+1)+s;
 const ranges=(f,k)=>f==='thumb'?[[0,55],[-45,45],[-30,35]]: [[-8,[85,100,75][k]],k===0?[-30,30]:[-5,5],k===0?[-15,15]:[-5,5]];
 const safe=(f,k,a)=>ranges(f,k).map(([lo,hi],i)=>clamp(Number.isFinite(a?.[i])?a[i]:0,lo,hi));
 const quat=(s,a)=>{const d=s==='L'?1:-1;return new T.Quaternion().setFromEuler(new T.Euler(d*a[2]*rad,d*a[1]*rad,d*a[0]*rad,'ZYX'));};
 function preset(mode,t,s){if(!modes.includes(mode)||!Number.isFinite(t)||!S.includes(s))throw Error('Invalid hand preset');const d=s==='L'?0:.17,p=t+d,w=Math.sin(p*2*Math.PI),a={};
  F.forEach((f,i)=>{let c=0,spread=(2-i)*5,twist=0;
   if(mode==='wave')c=.5+.5*Math.sin(p*2*Math.PI-i*.65);
   if(mode==='sequence')c=clamp((p%2)*4-i,0,1)*(p%4<2?1:-1)+ (p%4<2?0:1);
   if(mode==='open-close')c=(1-w)/2;
   if(mode==='tutting'){c=(Math.floor(p*4+i)%4)/3;spread=(2-i)*8;}
   if(mode==='heart'){c=i===0?.35:i===1?.38:.88;spread=i===0?-22:i===1?10:(2-i)*4;twist=i===0?22:0;}
   if(mode==='cross'){c=i===1?.18:i===2?.05:i===0?.5:.85;spread=i===1?-18:i===2?12:(2-i)*5;twist=i===1?12:0;}
   for(let k=0;k<3;k++)a[id(f,k,s)]=safe(f,k,[c*(f==='thumb'?[35,48,48]:[70,90,60])[k],k===0?spread:0,k===0?twist:0]);});
  return {angles:a,wrist:quat(s,[mode==='tutting'?35*w:12*w,mode==='tutting'?25*Math.cos(p*6):8*w,0]).toArray(),contact:mode==='heart'?['thumb','index']:null};
 }
 // Consecutive 30fps manually annotated local angles; low-confidence/occluded joints retain the last known value.
 // A channel never observed remains absent so caller can preserve its target pose.
 function compileAnnotations(frames){if(!Array.isArray(frames)||frames.length<2)throw Error('Need consecutive frames');const held={},wrist={},keys=[];for(let i=0;i<frames.length;i++){const f=frames[i];if(f.frame!==i||!f.hands||typeof f.hands!=='object')throw Error('Invalid frame '+i);for(const s of S){const hand=f.hands[s];if(!hand)continue;for(const [k,v] of Object.entries(hand.angles||{})){const match=k.match(/^(thumb|index|middle|ring|pinky)([123])$/);if(!match||!Array.isArray(v?.angles)||v.angles.length!==3||!v.angles.every(Number.isFinite)||!Number.isFinite(v.confidence)||v.confidence<0||v.confidence>1)throw Error('Invalid annotated joint');if(v.confidence>=.6)held[k+s]=safe(match[1],+match[2]-1,v.angles);}if(hand.wrist){const q=hand.wrist;if(!Array.isArray(q)||q.length!==4||!q.every(Number.isFinite)||Math.hypot(...q)<1e-8)throw Error('Invalid wrist');wrist[s]=new T.Quaternion().fromArray(q).normalize().toArray();}}keys.push({angles:{...held},wrist:{...wrist}});}
  return {fps:30,duration:(keys.length-1)/30,sample(seconds,s){if(!Number.isFinite(seconds)||!S.includes(s))throw Error('Invalid sample');const n=clamp(seconds*30,0,keys.length-1),i=Math.floor(n),a=keys[i],b=keys[Math.min(i+1,keys.length-1)],u=n-i,angles={};for(const [k,v] of Object.entries(a.angles))if(k.endsWith(s))angles[k]=v.map((x,j)=>x+((b.angles[k]??v)[j]-x)*u);const w=a.wrist[s];return {angles,wrist:w?new T.Quaternion().fromArray(w).slerp(new T.Quaternion().fromArray(b.wrist[s]??w),u).toArray():null,contact:null};}};
 }
 function geometry(bones,s,a){const out={},d=s==='L'?-1:1;for(const f of F){let p=new T.Vector3(),q=new T.Quaternion(),segments=[];for(let k=0;k<3;k++){const n=id(f,k,s);p.add(bones[n].position.clone().applyQuaternion(q));q.multiply(quat(s,a[n]??[0,0,0]));const next=k<2?bones[id(f,k+1,s)].position.clone():new T.Vector3(d*.022,0,0);segments.push([p.clone(),p.clone().add(next.applyQuaternion(q)),radii[k]]);}out[f]=segments;}return out;}
 // Closest distance between finite 3D segments; degenerate segment guarded.
 function distance(a,b,c,d){const u=b.clone().sub(a),v=d.clone().sub(c),w=a.clone().sub(c),A=u.dot(u),B=u.dot(v),C=v.dot(v),D=u.dot(w),E=v.dot(w),den=A*C-B*B;let x=den>1e-12?clamp((B*E-C*D)/den,0,1):0,y=C>1e-12?clamp((B*x+E)/C,0,1):0;x=A>1e-12?clamp((B*y-D)/A,0,1):0;return w.addScaledVector(u,x).addScaledVector(v,-y).length();}
 function metrics(geo,contact){let penetration=0,pairs=0;for(let i=0;i<5;i++)for(let j=i+1;j<5;j++)for(let k=0;k<3;k++)for(let l=0;l<3;l++){const a=geo[F[i]][k],b=geo[F[j]][l];const intended=contact&&contact.includes(F[i])&&contact.includes(F[j])&&k===2&&l===2;const gap=(intended?.009:a[2]+b[2])-distance(a[0],a[1],b[0],b[1]);if(gap>0){penetration+=gap*gap;pairs++;}}
  const tipDistance=contact?geo[contact[0]][2][1].distanceTo(geo[contact[1]][2][1]):null;return {penetration,pairs,tipDistance};}
 function solve(bones,s,pose,{collision=true,iterations=5}={}){const angles={};for(const f of F)for(let k=0;k<3;k++){const n=id(f,k,s);angles[n]=safe(f,k,pose.angles[n]??[0,0,0]);}
  const before=metrics(geometry(bones,s,angles),pose.contact);let best=before;
  // Numeric constrained coordinate descent: surface contact aims for 12 mm center separation.
  const cost=m=>(collision?m.penetration*8:0)+(pose.contact?(m.tipDistance-.012)**2:0);
  if(pose.contact||collision&&before.pairs){const vars=pose.contact?pose.contact:F;for(let pass=0;pass<iterations;pass++){const step=pass<2?12:pass<4?5:2;for(const f of vars)for(let k=0;k<3;k++)for(const axis of (k===0?[0,1,2]:[0])){const n=id(f,k,s),old=angles[n].slice();let chosen=old,m0=best;for(const sign of [-1,1]){const candidate=old.slice();candidate[axis]+=step*sign;angles[n]=safe(f,k,candidate);const mm=metrics(geometry(bones,s,angles),pose.contact);if(cost(mm)<cost(m0)-1e-12){chosen=angles[n];m0=mm;}}angles[n]=chosen;best=m0;}}}
  return {angles,before,after:best};}
 function apply(rig,s,pose,options={}){if(!S.includes(s))throw Error('Invalid side');const all=F.every(f=>[0,1,2].every(k=>Object.hasOwn(pose.angles,id(f,k,s))));const result=all?solve(rig.bones,s,pose,options):{angles:pose.angles,before:null,after:null};for(const [n,a] of Object.entries(result.angles)){const match=n.match(/^(thumb|index|middle|ring|pinky)([123])([LR])$/);if(match&&match[3]===s&&rig.bones[n])rig.bones[n].quaternion.copy(quat(s,safe(match[1],+match[2]-1,a)));}if(pose.wrist)rig.bones['hand'+s].quaternion.fromArray(pose.wrist).normalize();rig.group.updateMatrixWorld(true);rig.skeleton.update();return result;}
 return {modes,preset,compileAnnotations,solve,apply,geometry,metrics};
}
