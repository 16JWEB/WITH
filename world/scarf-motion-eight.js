// Stage 8: bounded hem motion. No edits to neutral position/index/UV/material.
export function scarfMotionTargets(positions,section){
 const rows=positions.length/3/section,targets=[new Float32Array(positions.length),new Float32Array(positions.length)];
 const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
 for(let i=0;i<positions.length;i+=3){
  const row=Math.floor(i/3/section)/(rows-1),y=positions[i+1],z=positions[i+2],side=row<.065?0:row>.935?1:-1;
  if(side<0||z<=0)continue;
  const hem=side===0?.245:.280,w=smooth((.48-y)/(.48-hem))*smooth((.065-Math.min(row,1-row))/.025);
  targets[side][i+2]=.078*w;
 }
 return targets;
}
export function scarfMotionNormals(p,idx,d){
 const n=new Float32Array(p.length);
 for(let k=0;k<idx.length;k+=3){
  const a=idx[k]*3,b=idx[k+1]*3,c=idx[k+2]*3;
  const ux=p[b]+d[b]-p[a]-d[a],uy=p[b+1]+d[b+1]-p[a+1]-d[a+1],uz=p[b+2]+d[b+2]-p[a+2]-d[a+2],vx=p[c]+d[c]-p[a]-d[a],vy=p[c+1]+d[c+1]-p[a+1]-d[a+1],vz=p[c+2]+d[c+2]-p[a+2]-d[a+2];
  const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;
  for(const i of [a,b,c]){n[i]+=x;n[i+1]+=y;n[i+2]+=z;}
 }
 for(let i=0;i<n.length;i+=3){const l=Math.hypot(n[i],n[i+1],n[i+2])||1;n[i]/=l;n[i+1]/=l;n[i+2]/=l;}
 return n;
}
export function installScarfMotionTargets(T,g,compact,amplitude=1){
 const p=g.getAttribute('position').array,targets=scarfMotionTargets(p,compact?24:32),base=g.getAttribute('normal').array;
 if(amplitude!==1)for(const d of targets)for(let i=2;i<d.length;i+=3)d[i]*=amplitude;
 g.morphTargetsRelative=true;g.morphAttributes.position=targets.map(a=>new T.Float32BufferAttribute(a,3));
 g.morphAttributes.normal=targets.map(a=>{const n=scarfMotionNormals(p,g.index.array,a);for(let i=0;i<n.length;i++)n[i]-=base[i];return new T.Float32BufferAttribute(n,3);});
 g.computeBoundingSphere();
}
export function makeScarfMotionState(){return {phase:0,drive:0,air:0,previousAir:false,previousVy:0,landing:0,left:0,right:0};}
export function stepScarfMotion(m,dt,speed,air,vy,dash,calm){
 const clamp=x=>Math.max(0,Math.min(1,x));dt=Math.max(0,Math.min(.04,Number.isFinite(dt)?dt:0));speed=Number.isFinite(speed)?Math.max(0,speed):0;vy=Number.isFinite(vy)?vy:0;
 if(calm){m.phase=m.drive=m.air=m.landing=m.left=m.right=m.previousVy=0;m.previousAir=false;return m;}
 if(!air&&m.previousAir)m.landing=clamp(.25+Math.abs(m.previousVy)/7);
 m.previousAir=!!air;m.previousVy=vy;m.landing*=Math.exp(-dt*9);
 const k=1-Math.exp(-dt*12);m.drive+=(clamp(speed/3.5)-m.drive)*k;m.air+=((air?clamp(.40+vy*.075):0)-m.air)*k;
 m.phase=(m.phase+dt*(5+6*m.drive))%(Math.PI*2);
 const base=clamp(m.drive*(dash?.66:.37)+m.air*.48+m.landing*.55),sway=.19*m.drive+.08*m.air;
 m.left+=(clamp(base+sway*Math.sin(m.phase))-m.left)*k;m.right+=(clamp(base+sway*Math.sin(m.phase+1.45))-m.right)*k;
 if(!air&&speed<.015&&m.drive<.001&&m.air<.001&&m.landing<.001&&m.left<.002&&m.right<.002){m.drive=m.air=m.landing=m.left=m.right=0;}
 return m;
}
export function scarfSegmentDistanceSq(x,y,z,a,b){
 const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],l=dx*dx+dy*dy+dz*dz,t=l?Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy+(z-a[2])*dz)/l)):0;
 return (x-a[0]-dx*t)**2+(y-a[1]-dy*t)**2+(z-a[2]-dz*t)**2;
}
// Exact closest distance between the forward hem sweep and a posed arm segment.
export function scarfSweptDistanceSq(x,y,z,end,a,b){
 const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
 let best=Math.min(scarfSegmentDistanceSq(x,y,z,a,b),scarfSegmentDistanceSq(x,y,end,a,b));
 const xy=dx*dx+dy*dy;
 if(xy>1e-12){
  const t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/xy));
  const qz=a[2]+dz*t;
  if(qz>=z&&qz<=end)best=Math.min(best,(x-a[0]-dx*t)**2+(y-a[1]-dy*t)**2);
 }else if(Math.max(a[2],b[2])>=z&&Math.min(a[2],b[2])<=end){
  best=Math.min(best,(x-a[0])**2+(y-a[1])**2);
 }
 return best;
}
export function scarfArmLimit(samples,weight,arms){
 const radius=.165,radius2=radius*radius;
 weight=Math.max(0,Math.min(1,Number.isFinite(weight)?weight:0));
 if(!weight||!samples.length)return 0;
 // Build six segment bounds once per call; skip remote vertices before distance math.
 const segs=[];
 for(const points of arms)for(let j=0;j<3;j++){
  const a=points[j],b=points[j+1];
  segs.push({a,b,x0:Math.min(a[0],b[0])-radius,x1:Math.max(a[0],b[0])+radius,y0:Math.min(a[1],b[1])-radius,y1:Math.max(a[1],b[1])+radius,z0:Math.min(a[2],b[2])-radius,z1:Math.max(a[2],b[2])+radius});
 }
 for(let i=0;i<samples.length;i+=4){
  const x=samples[i],y=samples[i+1],z=samples[i+2],d=samples[i+3];
  for(const {a,b,x0,x1,y0,y1,z0,z1} of segs){
   if(x<x0||x>x1||y<y0||y>y1||z>z1||z+d*weight<z0)continue;
   const threshold=Math.min(radius2,scarfSegmentDistanceSq(x,y,z,a,b))-1e-7;
   if(scarfSweptDistanceSq(x,y,z,z+d*weight,a,b)>=threshold)continue;
   let lo=0,hi=weight;
   for(let k=0;k<8;k++){
    const mid=(lo+hi)*.5;
    if(scarfSweptDistanceSq(x,y,z,z+d*mid,a,b)>=threshold)lo=mid;else hi=mid;
   }
   weight=lo;
   if(weight<.004)return 0;
  }
 }
 return weight;
}
export function scarfMotionSamples(g){
 const p=g.getAttribute('position').array,result=[[],[]];
 for(let side=0;side<2;side++){const d=g.morphAttributes.position[side].array;for(let i=0;i<p.length;i+=3)if(d[i+2]>1e-6)result[side].push(p[i],p[i+1],p[i+2],d[i+2]);}
 return result.map(a=>new Float32Array(a));
}
export function buildMotionScarf(T,bodySurface,compact,buildWool){
 const group=buildWool(T,bodySurface,compact),mesh=group.children[0];installScarfMotionTargets(T,mesh.geometry,compact);mesh.updateMorphTargets();
 mesh.userData.scarfMotionEight=true;mesh.name='Stage 8 — independent hem motion';group.name='Avatar · motion scarf test';return group;
}
