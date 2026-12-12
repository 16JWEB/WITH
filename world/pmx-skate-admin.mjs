// Native PMX figure-skating adapter. Visual pose only: world owns physics and timing.
export function createPmxSkate(T,{mesh,group}){
 const V=()=>new T.Vector3(),Q=()=>new T.Quaternion(),rad=Math.PI/180,clamp=x=>T.MathUtils.clamp(x,0,1),smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
 const names=new Map(mesh.skeleton.bones.map(b=>[b.name,b])),get=n=>{const b=names.get(n);if(!b)throw Error('Skate bone missing: '+n);return b;};
 const spine=get('上半身'),hips=get('下半身'),head=get('頭');
 // World support 0 is negative X, support 1 positive X.
 const sides=['右','左'].map((n,i)=>({d:i?1:-1,arm:get(n+'腕'),elbow:get(n+'ひじ'),hand:get(n+'手首'),thigh:get(n+'足D'),shin:get(n+'ひざD'),foot:get(n+'足首D'),toe:get(n+'足先EX')}));
 const bones=[spine,hips,head,...sides.flatMap(s=>[s.arm,s.elbow,s.hand,s.thigh,s.shin,s.foot,s.toe])],rest=bones.map(b=>b.quaternion.clone());
 const baseY=group.position.y;let baseQ=group.quaternion.clone(),active=false,kind=null,age=0,from=null;
 mesh.updateWorldMatrix(true,true);
 const pt=b=>mesh.worldToLocal(b.getWorldPosition(V()));
 const front=Math.sign(sides.reduce((v,s)=>v+pt(s.toe).sub(pt(s.foot)).z,0))||1;
 const axis=(b,c)=>c.getWorldPosition(V()).sub(b.getWorldPosition(V())).normalize().applyQuaternion(b.getWorldQuaternion(Q()).invert());
 for(const s of sides){s.a=axis(s.arm,s.elbow);s.e=axis(s.elbow,s.hand);s.t=axis(s.thigh,s.shin);s.k=axis(s.shin,s.foot);s.f=axis(s.foot,s.toe);if([s.a,s.e,s.t,s.k,s.f].some(v=>v.lengthSq()<.9))throw Error('Invalid skate limb axis');}
 const lowest=()=>Math.min(...sides.flatMap(s=>[pt(s.foot).y,pt(s.toe).y])),floor=lowest(),e=new T.Euler();
 const contacts=sides.map(s=>({children:[s.toe]}));
 function aim(b,a,d){b.updateWorldMatrix(true,false);const v=d.normalize().applyQuaternion(mesh.getWorldQuaternion(Q())).applyQuaternion(b.getWorldQuaternion(Q()).invert());b.quaternion.multiply(Q().setFromUnitVectors(a,v)).normalize();b.updateWorldMatrix(false,true);}
 function turn(b,x=0,y=0,z=0){b.quaternion.multiply(Q().setFromEuler(e.set(x*rad,y*rad,z*rad,'XYZ'))).normalize();}
 const down=(deg,x=0)=>V().set(x,-Math.cos(deg*rad),front*Math.sin(deg*rad));
 function leg(s,hip,knee,spread,pitch){aim(s.thigh,s.t,down(hip,s.d*spread));aim(s.shin,s.k,down(hip-knee,s.d*spread*.35));aim(s.foot,s.f,V().set(0,-Math.sin(pitch*rad),front*Math.cos(pitch*rad)));}
 function arm(s,spread,downY,forward,elbowSpread,elbowY,elbowZ){aim(s.arm,s.a,V().set(s.d*spread,downY,front*forward));aim(s.elbow,s.e,V().set(s.d*elbowSpread,elbowY,front*elbowZ));}
 function reset(){if(active){group.quaternion.copy(baseQ);group.position.y=baseY;bones.forEach((b,i)=>b.quaternion.copy(rest[i]));group.updateMatrixWorld(true);}active=false;kind=null;age=0;from=null;}
 function update(dt,m){const sk=m.skate;if(!sk||m.blocked){reset();return false;}
  if(!active){baseQ=group.quaternion.clone();active=true;from=bones.map(b=>b.quaternion.clone());age=0;kind=sk.stage;}else if(kind!==sk.stage){kind=sk.stage;age=0;from=bones.map(b=>b.quaternion.clone());}
  age+=Math.max(0,Math.min(.05,dt));const p=clamp(sk.progress||0),support=sk.support===1?1:0,sign=support?1:-1;
  // Use the same world-facing angle as the original skating motion; never rotate collision root.
  group.quaternion.copy(Q().setFromAxisAngle(V().set(0,1,0),Number(sk.yaw)||0)).multiply(baseQ);
  bones.forEach((b,i)=>b.quaternion.copy(rest[i]));
  if(kind==='glide'){
   const w=clamp(Number(sk.weight)||0);turn(spine,front*(10+24*w),0,-sign*6*w);turn(hips,0,0,sign*3*w);turn(head,-front*8*w);
   for(let j=0;j<2;j++){const s=sides[j],planted=j===support;leg(s,planted?9*w:-46*w,planted?14*w:30*w,planted?.08:.12,planted?0:22*w);arm(s,.30+.77*w,-.94+.80*w,.08,.25+.78*w,-.65+.54*w,.12);}
  }else if(kind==='prep'){
   const b=clamp(Number(sk.bend)||0);turn(spine,front*(9+15*b),0,-sign*4*b);
   for(let j=0;j<2;j++){const s=sides[j];leg(s,12+28*b+(j===support?4:-4),18+42*b,.12+.07*b,0);arm(s,.88-.25*b,-.30-.15*b,.45*b,.68,-.2,.65*b);}
  }else if(kind==='flight'){
   const tuck=smooth(p/.16)*(1-smooth((p-.80)/.20));turn(spine,front*(9-12*tuck),0,sign*2*tuck);turn(head,-front*3*tuck);
   for(let j=0;j<2;j++){const s=sides[j];leg(s,5+12*tuck,12+20*tuck,.10-.075*tuck,8+15*tuck);arm(s,.98-.60*tuck,-.15+.10*tuck,.10+.78*tuck,.92*(1-tuck)-.44*tuck,-.18+.28*tuck,.10+.72*tuck);}
  }else{
   const b=clamp(Number(sk.bend)||0);turn(spine,front*(8+17*b),0,sign*5*b);
   for(let j=0;j<2;j++){const s=sides[j],planted=j===support;leg(s,planted?12+24*b:-20+22*b,planted?12+40*b:24+30*b,.10,planted?0:16);arm(s,.90-.65*p,-.28-.60*p,.12,.85-.58*p,-.30-.5*p,.20);}
  }
  if(from){const u=smooth(age/.12);bones.forEach((b,i)=>b.quaternion.copy(from[i].clone().slerp(b.quaternion,u)).normalize());if(u>=1)from=null;}
  group.position.y=baseY;group.updateMatrixWorld(true);
  const scale=group.parent?.getWorldScale(V()).y||1;
  // Native ankle/toe contact approximation on the selected support leg.
  const correction=T.MathUtils.clamp((floor-lowest())*group.scale.y,-.4,.55);
  group.position.y=baseY+(kind==='flight'?Math.max(0,Number(m.jumpHeight)||0)/Math.max(.001,scale):correction);group.updateMatrixWorld(true);
  return true;
 }
 return {update,reset,dispose:reset,get active(){return active;},contacts};
}
