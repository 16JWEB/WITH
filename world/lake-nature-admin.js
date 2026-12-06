// Stage 5 · deterministic lakeside ecology and viewpoint. Admin preview only.
export function lakeNatureLayout(L,{norm,point,bed,paths,pathDistance,roads,obstacles,compact=false}){
 let seed=51789;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const dist=(x,z,o)=>Math.hypot(x-o.x,z-o.z),clear=(x,z,r)=>obstacles.every(o=>dist(x,z,o)>o.r+r);
 const roadClear=(x,z,r)=>roads.every(o=>Math.hypot(Math.max(0,Math.abs(x-o.x)-o.w/2),Math.max(0,Math.abs(z-o.z)-o.d/2))>r);
 const terrace={x:-20,z:89,yaw:Math.atan2(-68,-38),w:8.1,d:5.2};
 const local=(u,v)=>({x:terrace.x+Math.cos(terrace.yaw)*u+Math.sin(terrace.yaw)*v,z:terrace.z-Math.sin(terrace.yaw)*u+Math.cos(terrace.yaw)*v});
 const benches=[-2,2].map((u,i)=>({...local(u ,-.50),id:'lake-view-'+(i+1),yaw:terrace.yaw,y:0,seatY:.87,front:local(u,1.15)}));
 const trees=[[-80,30],[-10,32],[-86,86],[-68,94]].map(([x,z])=>({x,z,h:7.3+rand()*1.8,phase:rand()*6.28})).filter(p=>clear(p.x,p.z,1.5)&&roadClear(p.x,p.z,1.8)&&pathDistance(p.x,p.z,paths)>3.7);
 const pads=[],fish=[],rocks=[],flowers=[];
 const nearTerrace=(x,z,r)=>{const dx=x-terrace.x,dz=z-terrace.z,c=Math.cos(terrace.yaw),s=Math.sin(terrace.yaw);return Math.abs(dx*c-dz*s)<terrace.w/2+r&&Math.abs(dx*s+dz*c)<terrace.d/2+r;};
 for(let i=0;i<1400&&pads.length<124;i++){const a=rand()*Math.PI*2,p=point(a,L),r=.83+rand()*.13,x=L.x+(p.x-L.x)*r,z=L.z+(p.z-L.z)*r;
  if(Math.abs(z-L.bridgeZ)<4.4||Math.hypot(x+83,z-51)<11||pads.some(q=>dist(x,z,q)<1.1))continue;
  const scale=.60+rand()*.45;pads.push({x,z,scale,angle:rand()*6.28,flower:pads.length%3!==2,lotus:pads.length%5===0,color:[0xffb9cf,0xffe8e2,0xfff2c9,0xe6a5d5][pads.length%4]});
 }
 for(let i=0;i<2000&&fish.length<36;i++){const a=rand()*Math.PI*2,p=point(a,L),r=.79+rand()*.10,x=L.x+(p.x-L.x)*r,z=L.z+(p.z-L.z)*r,rx=1.4+rand()*1.8,rz=.85+rand()*1.4;
  if(Math.abs(z-L.bridgeZ)<6||Math.hypot(x+83,z-51)<12||fish.some(q=>dist(x,z,q)<1.65))continue;
  let safe=true;for(let j=0;j<72;j++){const t=j*Math.PI/36,xx=x+rx*Math.cos(t),zz=z+rz*Math.sin(t);if(norm(xx,zz,L)>.95||bed(xx,zz,L)>-.72||Math.abs(zz-L.bridgeZ)<3.5||Math.hypot(xx+83,zz-51)<9){safe=false;break;}}
  if(safe)fish.push({x,z,rx,rz,phase:rand()*6.28,speed:.32+rand()*.34,scale:.75+rand()*.55,color:[0xffab47,0xffe6ab,0xe88752,0xf8c67e][fish.length%4]});
 }
 for(let i=0;i<1300&&(rocks.length<48||flowers.length<150);i++){const a=rand()*6.283,p=point(a,L),r=1.075+rand()*.14,x=L.x+(p.x-L.x)*r,z=L.z+(p.z-L.z)*r;
  if(Math.abs(x)>105||z>105||Math.abs(z-L.bridgeZ)<4.1||pathDistance(x,z,paths)<2.45||!roadClear(x,z,.8)||!clear(x,z,.9)||nearTerrace(x,z,1.4)||trees.some(q=>dist(x,z,q)<1.6))continue;
  if(rocks.length<48&&i%3===0&&rocks.every(q=>dist(x,z,q)>1.35)){const s=.30+rand()*.43;rocks.push({x,z,s,angle:rand()*6.28});}
  else if(flowers.length<150&&rocks.every(q=>dist(x,z,q)>q.s+.3)&&flowers.every(q=>dist(x,z,q)>.38))flowers.push({x,z,s:.75+rand()*.4,color:[0xffc3d4,0xffe5a0,0xf9f4ed,0xc9b4e8][flowers.length%4]});
 }
 return {terrace,benches,trees,pads,fish,rocks,flowers};
}
export function lakeFishPose(f,t,bed,L){
 const a=t*f.speed+f.phase,x=f.x+f.rx*Math.cos(a),z=f.z+f.rz*Math.sin(a),depth=Math.max(.23*f.scale+.045,Math.min(.44+.075*Math.sin(a*2),-bed(x,z,L)-.15*f.scale-.075));
 return {x,z,y:.043-depth,yaw:Math.atan2(-f.rx*Math.sin(a),f.rz*Math.cos(a))};
}
export function createLakeSurfaceSampler(x,z,bed,L){const q=Math.max(0,Math.min(1,(-bed(x,z,L)-.04)/.36)),s=q*q*(3-2*q),a=x*.65+z*.27,b=z*.91-x*.32;return t=>.043+s*(.009*Math.sin(a+t*1.1)+.006*Math.sin(b-t*.83));}
export function lakeSurfaceY(x,z,t,bed,L){return createLakeSurfaceSampler(x,z,bed,L)(t);}
// Stage 4: short exposed roots and wood-only collision; leaf curtains are walkable.
export function willowRootPaths(tree){
 return Array.from({length:3},(_,i)=>{
  const a=tree.phase+i*2*Math.PI/3,dir=[Math.cos(a),Math.sin(a)];
  const p=(r,y)=>[dir[0]*r,y,dir[1]*r];
  return [p(.19,.07),p(.48,.15),p(.92,.04),p(1.20,-.09)];
 });
}
export function willowWoodObstacles(tree){
 const {x,z,h,phase}=tree,lean=phase+.6,radial=(a,r,y)=>[Math.cos(a)*r,y,Math.sin(a)*r];
 const trunk=[[0,-.12,0],radial(lean,.12,h*.28),radial(lean+1.3,.48,h*.70),radial(lean,.54,h*.98)];
 const at=(p,t)=>p[0].map((v,i)=>(1-t)**3*v+3*(1-t)**2*t*p[1][i]+3*(1-t)*t*t*p[2][i]+t**3*p[3][i]);
 const cameraSpheres=[];
 // Sample only the tapered wood; never use a broad canopy sphere.
 for(let i=0;i<=32;i++){const t=i/32,c=at(trunk,t),r=.50*Math.pow(1-t,.80)+.016*t+.035;cameraSpheres.push({x:x+c[0],y:c[1],z:z+c[2],r});}
 const result=[{x,z,r:.55,h,cameraSpheres,cameraProtectInside:true}];
 for(const p of willowRootPaths(tree)){
  for(const t of [.52,.82]){
   const c=at(p,t),r=.22*Math.pow(1-t,.85)+.012*t;
   result.push({x:x+c[0],z:z+c[2],r:r+.025,h:Math.max(.08,c[1]+r),vaultable:true,cameraSpheres:[{x:x+c[0],y:c[1],z:z+c[2],r:r+.025}]});
  }
 }
 return result;
}
export function willowSkeletonData(tree,compact=false){
 const {x,z,h,phase}=tree,positions=[],colors=[],uv=[],indices=[],rows=[],curves=[],seams=[];
 const tau=Math.PI*2;let seed=(Math.floor((x+120)*977+(z+120)*1237+phase*10000)>>>0)||1;
 const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const mix=(a,b,t)=>a+(b-a)*t,add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),scale=(a,t)=>a.map(v=>v*t),unit=a=>scale(a,1/(Math.hypot(...a)||1)),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 function bezier(p,t){const v=1-t;return p[0].map((a,i)=>v*v*v*a+3*v*v*t*p[1][i]+3*v*t*t*p[2][i]+t*t*t*p[3][i]);}
 function radiusAt(r,t){return r[0]*Math.pow(1-t,r[2]??.82)+r[1]*t;}
 function tube(p,r,steps,sides,kind){
  const base=positions.length/3,ph=rand()*tau;let frame=null,prev=null,length=0;
  for(let j=0;j<=steps;j++){
   const t=j/steps,c=bezier(p,t),d=unit(sub(bezier(p,Math.min(1,t+.002)),bezier(p,Math.max(0,t-.002))));
   if(prev)length+=Math.hypot(...sub(c,prev));prev=c;
   frame=frame?unit(sub(frame,scale(d,frame.reduce((a,v,i)=>a+v*d[i],0)))):unit(cross(d,Math.abs(d[1])>.87?[1,0,0]:[0,1,0]));
   if(Math.hypot(...frame)<.5)frame=unit(cross(d,[0,0,1]));
   const bin=unit(cross(d,frame)),rad=radiusAt(r,t);
   for(let i=0;i<=sides;i++){
    const a=tau*i/sides,flute=1+(.055*Math.sin(a*5+ph+t*.7)+.026*Math.cos(a*3-ph-t*2))*(1-t*.7),q=add(c,add(scale(frame,Math.cos(a)*rad*flute),scale(bin,Math.sin(a)*rad*flute)));
    positions.push(q[0]+x,q[1],q[2]+z);uv.push(i/sides,length*.55);
    const shade=.84+.10*Math.sin(a*5+ph+t*.7)+.045*Math.cos(a*3-ph);
    colors.push(.46*shade,.335*shade,.215*shade);
   }
   seams.push([base+j*(sides+1),base+j*(sides+1)+sides]);
   if(j)for(let i=0;i<sides;i++){const a=base+(j-1)*(sides+1)+i,b=a+sides+1;indices.push(a,a+1,b,a+1,b+1,b);}
  }
  // Tiny closed tips; no exposed large circular cuts.
  for(const end of [0,1]){const c=bezier(p,end),k=positions.length/3,ring=base+end*steps*(sides+1);positions.push(c[0]+x,c[1],c[2]+z);colors.push(.35,.255,.16);uv.push(.5,length*.55*end);for(let i=0;i<sides;i++)if(end)indices.push(k,ring+i,ring+i+1);else indices.push(k,ring+i+1,ring+i);}
  curves.push({kind,start:p[0],end:p[3],startRadius:r[0],tipRadius:r[1]});
 }
 function radial(a,r,y){return [Math.cos(a)*r,y,Math.sin(a)*r];}
 const lean=phase+.6,tip=radial(lean,.54,h*.98),trunk=[[0,-.12,0],radial(lean,.12,h*.28),radial(lean+1.3,.48,h*.70),tip];
 tube(trunk,[.50,.016,.80],compact?16:24,compact?9:13,'trunk');
 const mainCount=4+(phase>3.1?1:0);
 function leafAt(p,a,s=1,len=1){rows.push([x+p[0],p[1],z+p[2],s,len,s,0,a,0]);}
 for(let k=0;k<mainCount;k++){
  const a=phase+k*tau/mainCount+(rand()-.5)*.26,spread=3.4+rand()*.65,t=.46+rand()*.17,start=bezier(trunk,t),high=h*(.88+rand()*.075);
  const main=[start,add(start,radial(a,.95,h*.24)),radial(a-.09,spread*.68,high+.30),radial(a+.07,spread,high-.55-rand()*.35)];
  tube(main,[radiusAt([.50,.016,.80],t)*.73,.014,.92],compact?12:18,compact?7:10,'main');
  for(const q of [.50,.68,.85,.99]){const p=bezier(main,q);leafAt(p,a+.3,.95+rand()*.26,.92+rand()*.23);}
  for(let j=0;j<3;j++)for(const side of [-1,1]){
   const t=.43+j*.21,origin=bezier(main,t),b=a+side*(.48+rand()*.30),reach=.82+rand()*.78;
   const branch=[origin,add(origin,radial(b,reach*.47,.35)),add(origin,radial(b+.12*side,reach*.88,.12)),add(origin,radial(b,reach,-.65-rand()*.42))];
   tube(branch,[radiusAt([radiusAt([.50,.016,.80],.55)*.73,.014,.92],t)*.68,.007,.93],compact?6:10,compact?5:7,'secondary');
   for(const q of [.50,.83,1]){const p=bezier(branch,q);leafAt(p,b+side*.22,.82+rand()*.30,1.02+rand()*.25);}
  }
 }
 for(let i=0;i<3;i++){const a=phase+i*tau/3,start=bezier(trunk,.79+i*.035),branch=[start,add(start,radial(a,.28,.45)),add(start,radial(a,.72,.40)),add(start,radial(a,1.05,-.24))];tube(branch,[.047,.007,.9],compact?6:9,compact?5:7,'crown');for(const t of [.40,.72,1])leafAt(bezier(branch,t),a,.78+rand()*.26,.90+rand()*.24);}
 for(const p of willowRootPaths(tree))tube(p,[.22,.012,.85],compact?6:10,compact?6:9,'root');
 return {positions,colors,uv,indices,rows,curves,seams,mainCount};
}
export function willowFoliageRows(tree,anchors,trunkTip=null){
 const tau=2*Math.PI,rows=[];let seed=(Math.floor((tree.x+120)*4129+(tree.z+120)*1877+tree.phase*8921)>>>0)||1;
 const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 // Each sprig begins at an existing branch anchor, with a curved leafy shoot
 // spreading outward before its tips fall. Layering is deterministic across LODs.
 for(let i=0;i<anchors.length;i++){
  const a=anchors[i],dx=a[0]-tree.x,dz=a[2]-tree.z,r=Math.hypot(dx,dz),radial=Math.atan2(dx,dz),outer=Math.min(1,r/3.75);
  const palette=[0xffffff,0xd3e6b5,0xb9d693,0xe5edbf,0xa8c78d];
  const add=(kind,j)=>{const ang=radial+(j-1)*.85+(rand()-.5)*.8,spread=(kind===0?.8:kind===1?.95:.85)*( .84+rand()*.33),length=kind===0?(.78+rand()*.40):kind===1?(1.18+rand()*.42):(1.48+outer*.62+rand()*.40);
   // Local template's longest reach is 2.5m down. Limit low foliage to avoid the ground and path.
   const sy=Math.min(length,Math.max(.35,(a[1]-.75)/2.65));
   rows.push({kind,anchor:i,transform:[a[0],a[1],a[2],spread,sy,spread,0,ang,0,palette[(i+j+kind*2)%palette.length]],outer});
  };
  add(0,0);add(0,1);add(1,0);add(1,2);
  if(outer>.45){add(2,1);if(outer>.78)add(2,2);}
 }
 if(trunkTip){for(let i=0;i<12;i++){const a=i*tau/12+tree.phase,s=.85+rand()*.30;rows.push({kind:0,anchor:-1,transform:[tree.x+trunkTip[0],trunkTip[1],tree.z+trunkTip[2],s,.76+rand()*.26,s,0,a,0,[0xe5edbf,0xffffff,0xd3e6b5][i%3]],outer:0});}}
 return rows;
}
export function willowLeafSprigData(kind,detail=2){
 const p=[],c=[],ix=[],tau=Math.PI*2;
 // A spray contains three bowed branchlets, covered in overlapping narrow lanceolate leaves.
 // Upper sprays arch upward first, long curtain sprays arc outward and then hang.
 const shoots=detail===0?2:3,leaves=detail===2?18:detail===1?13:8;
 const vertical=kind===0?1.02:kind===1?1.78:2.48;
 const width=kind===0?.76:kind===1?.62:.47;
 function center(t,j){const a=(j-(shoots-1)/2)*.88;const reach=width*(.20*t+.80*Math.sin(t*Math.PI/2)),rise=kind===0?.95:kind===1?.36:.20;
  return [Math.sin(a)*reach+.09*Math.sin(t*4+j)*t,rise*Math.sin(Math.PI*t)-vertical*t*t,Math.cos(a)*reach];}
 function put(v,col){p.push(...v);c.push(...col);return p.length/3-1;}
 for(let j=0;j<shoots;j++){
  // Slender actual twig ribbon follows the center of each hanging spray.
  const segments=detail===2?10:6;
  for(let k=0;k<segments;k++){const a=center(k/segments,j),b=center((k+1)/segments,j),w=.010*(1-k/segments)+.002,base=p.length/3;for(const q of [[a[0]-w,a[1],a[2]],[a[0]+w,a[1],a[2]],[b[0]-w*.8,b[1],b[2]],[b[0]+w*.8,b[1],b[2]]])put(q,[.16,.24,.065]);ix.push(base,base+1,base+2,base+1,base+3,base+2);}
  for(let i=0;i<leaves;i++){
   const t=.065+.90*i/Math.max(1,leaves-1),a=center(t,j),size=(.82+.18*Math.sin(t*9+j))*(1-.29*t),len=(kind===0?.48:.42)*size,w=(kind===0?.105:.085)*size;
   const az=(j-(shoots-1)/2)*.88+(i%2?1:-1)*(1.15+.33*Math.sin(i*2.4+j)),out=[Math.sin(az),0,Math.cos(az)],cross=[Math.cos(az),0,-Math.sin(az)];
   const tip=[a[0]+out[0]*len*.64,a[1]-len*.78,a[2]+out[2]*len*.64];
   const mid=[a[0]+out[0]*len*.42,a[1]-len*.27,a[2]+out[2]*len*.42],shade=.78+.22*Math.sin(i*2.399+j*1.6)**2;
   const color=[.20*shade,.49*shade,.077*shade],light=[.29*shade,.59*shade,.105*shade],dark=[.145*shade,.36*shade,.058*shade];
   const base=p.length/3;put(a,dark);
   put([mid[0]+cross[0]*w,mid[1]-.025,mid[2]+cross[2]*w],color);
   put([mid[0],mid[1]+.045,mid[2]],light);
   put([mid[0]-cross[0]*w,mid[1]-.025,mid[2]-cross[2]*w],color);
   put(tip,dark);
   ix.push(base,base+1,base+2,base,base+2,base+3,base+1,base+4,base+2,base+2,base+4,base+3);
  }
 }
 return {positions:p,colors:c,indices:ix,leaves:shoots*leaves};
}
export function willowWindAt(x,y,z,tree,t){
 const smooth=(a,b,v)=>{const q=Math.max(0,Math.min(1,(v-a)/(b-a)));return q*q*(3-2*q);};
 const r=Math.hypot(x-tree.x,z-tree.z),flex=smooth(.85,4.4,r)*smooth(2.5,5.6,y),phase=tree.x*.051+tree.z*.037;
 return {x:flex*(.10*Math.sin(t*.78+phase)+.045*Math.sin(t*1.41+phase*.7)),z:flex*(.065*Math.cos(t*.69+phase)+.030*Math.sin(t*1.12-phase))};
}
export function willowSprayWind(x,y,z,tree,t,local,scaleY){
 const a=willowWindAt(x,y,z,tree,t),q=Math.min(1,Math.hypot(local[0],local[1],local[2])/2.55),bend=q*q,amp=Math.min(1.45,Math.max(.42,scaleY*.66)),phase=x*.19+z*.13;
 return {x:a.x+bend*amp*(.14*Math.sin(t*.94+phase-local[1]*.48)+.035*Math.sin(t*2.1+phase)),z:a.z+bend*amp*(.085*Math.cos(t*.81+phase-local[1]*.37))};
}
// Stage 6: cross every hysteresis boundary, even after a long teleport.
export function willowLod(distance,previous=-1,compact=false){
 const t=compact?[24,58,125]:[42,83,180];
 if(previous<0||previous>3)return distance<t[0]?0:distance<t[1]?1:distance<t[2]?2:3;
 let lod=previous;
 while(lod<3&&distance>=t[lod]+3)lod++;
 while(lod>0&&distance<t[lod-1]-3)lod--;
 return lod;
}
// CPU reference for regression-testing the leaf coverage shader.
export function willowLeafCoverage(eye,focus,leaf,tree){
 const smooth=(a,b,v)=>{const q=Math.max(0,Math.min(1,(v-a)/(b-a)));return q*q*(3-2*q);};
 const e=[leaf.x-eye.x,leaf.y-eye.y,leaf.z-eye.z],f=[focus.x-eye.x,focus.y-eye.y,focus.z-eye.z],ed=Math.hypot(...e);
 if(ed>=11)return 1;
 const fd=Math.hypot(...f),along=e.reduce((n,v,i)=>n+v*f[i],0)/Math.max(fd,.001);
 const k=Math.max(0,Math.min(1,along/Math.max(fd,.001))),lateral=Math.hypot(...e.map((v,i)=>v-f[i]*k));
 const under=1-smooth(4.6,5.5,Math.hypot(focus.x-tree.x,focus.z-tree.z));
 const corridor=under*(1-smooth(.65,1.45,lateral))*smooth(-.15,.55,along)*(1-smooth(fd+.05,fd+.65,along))*(1-smooth(8,11,ed));
 return Math.min(smooth(.20,1.35,ed),1-.80*corridor);
}
// Stage 5: reuse the existing sun and shadow map. No light objects, decals or render targets.
export function willowLightWeights(key){
 const smooth=(a,b,v)=>{const q=Math.max(0,Math.min(1,(v-a)/(b-a)));return q*q*(3-2*q);};
 return {day:smooth(1.20,2.05,key),night:1-smooth(1.15,1.70,key)};
}
export function installWillowGroundLight(T,material,trees,light,compact=false){
 if(!trees.length||!material)return;
 const centers={value:trees.map(t=>new T.Vector3(t.x,t.z,t.h))},previous=material.onBeforeCompile,cache=material.customProgramCacheKey.call(material);
 material.onBeforeCompile=function(shader,renderer){
  previous?.call(this,shader,renderer);
  shader.uniforms.withWillowCenters=centers;shader.uniforms.withWillowDay=light.day;shader.uniforms.withWillowNight=light.night;shader.uniforms.withWillowTint=light.tint;shader.uniforms.withWillowSun=light.sun;shader.uniforms.withWillowTime=light.time;
  shader.vertexShader='varying vec3 vWithWillowGround;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vWithWillowGround=(modelMatrix*vec4(transformed,1.0)).xyz;');
  shader.fragmentShader=`varying vec3 vWithWillowGround;
   uniform vec3 withWillowCenters[${trees.length}];
   uniform float withWillowDay,withWillowNight,withWillowTime;
   uniform vec3 withWillowTint;
   uniform vec2 withWillowSun;
   float withWillowHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
   float withWillowNoise(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
    return mix(mix(withWillowHash(i),withWillowHash(i+vec2(1.,0.)),f.x),mix(withWillowHash(i+vec2(0.,1.)),withWillowHash(i+vec2(1.,1.)),f.x),f.y);
   }
  `+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   float willowNightPool=0.0;
   // Only the dry lakeside ground near an actual willow receives the effect.
   if(vWithWillowGround.y>-.035 && vWithWillowGround.y<.40 && vWithWillowGround.x>-94.0 && vWithWillowGround.x<0.0 && vWithWillowGround.z>22.0 && vWithWillowGround.z<104.0){
    for(int wi=0;wi<${trees.length};wi++){
     vec2 wp=vWithWillowGround.xz-withWillowCenters[wi].xy;
     if(dot(wp,wp)<49.0){
      vec2 projected=wp+withWillowSun*min(1.3,withWillowCenters[wi].z*.16);
      float falloff=1.0-smoothstep(2.8,5.65,length(projected));
      if(falloff>.001 && withWillowDay>.001){
       vec2 drift=vec2(sin(withWillowTime*.71),cos(withWillowTime*.57))*.12;
       float holes=withWillowNoise(projected*1.65+drift+withWillowCenters[wi].xy*.14);
       ${compact?'':'holes=holes*.72+withWillowNoise(projected*3.4-drift*.5)*.28;'}
       float patches=smoothstep(.38,.70,holes);
       float shade=falloff*withWillowDay;
       diffuseColor.rgb*=1.0-.16*shade*(1.0-patches);
       diffuseColor.rgb+=withWillowTint*(.10*shade*patches)*diffuseColor.rgb;
      }
      if(withWillowNight>.001){float pool=(1.0-smoothstep(.7,4.7,length(wp)))*withWillowNight;willowNightPool=max(willowNightPool,pool);}
     }
    }
   }`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
   totalEmissiveRadiance+=vec3(.043,.033,.014)*willowNightPool;`);
 };
 material.customProgramCacheKey=()=>cache+'|admin-willow-ground-v6-'+trees.length+'-'+Number(compact);
 material.needsUpdate=true;
}
export function buildLakeNature(T,{spec:L,norm,point,bed,paths,pathDistance,roads,obstacles:baseObs,compact=false,groundMaterial=null}){
 const layout=lakeNatureLayout(L,{norm,point,bed,paths,pathDistance,roads,obstacles:baseObs,compact}),root=new T.Group(),dummy=new T.Object3D(),obstacles=[],benchTargets=[],clock={value:0};
 root.name='Lakeside garden · water lilies, koi, willows and viewpoint';
 const std=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.8,...extra}),box=new T.BoxGeometry(1,1,1),ball=new T.SphereGeometry(1,compact?8:12,8),cyl=new T.CylinderGeometry(1,1,1,compact?7:12);
 let seed=8191;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 function mesh(g,m,x,y,z,sx=1,sy=1,sz=1,parent=root){const o=new T.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
 function set(m,i,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0){dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.rotation.set(rx,ry,rz);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);}
 function batch(g,m,rows,parent=root,shadow=false,dynamic=false){const b=new T.InstancedMesh(g,m,rows.length);b.castShadow=shadow;b.receiveShadow=true;rows.forEach((r,i)=>{set(b,i,...r.slice(0,9));if(r[9]!==undefined)b.setColorAt(i,new T.Color(r[9]));});b.instanceMatrix.needsUpdate=true;if(b.instanceColor)b.instanceColor.needsUpdate=true;if(dynamic){b.frustumCulled=false;if(T.DynamicDrawUsage!==undefined)b.instanceMatrix.setUsage(T.DynamicDrawUsage);}else b.computeBoundingSphere();parent.add(b);return b;}
 function geom(pos,idx,colors){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));if(colors)g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(idx);g.computeVertexNormals();return g;}
 const leaf=std(0xffffff,{vertexColors:true,side:T.DoubleSide}),petal=std(0xffffff,{vertexColors:true,side:T.DoubleSide}),gold=std(0xf5ca57),stem=std(0x557f42);
 // Radially curved notched pads with raised rims and a subtle radial vein color.
 const pv=[0,0,0],pc=[.31,.56,.24],pi=[],pn=compact?20:32;
 for(let k=1;k<=3;k++)for(let i=0;i<=pn;i++){const a=.18+(Math.PI*2-.36)*i/pn,r=.52*k/3,y=.006*k*k+.006*Math.sin(a*7)*k/3;pv.push(Math.cos(a)*r,y,Math.sin(a)*r);const g=.80+.13*Math.sin(a*8);pc.push(.29*g,.65*g,.23*g);}
 for(let i=0;i<pn;i++)pi.push(0,2+i,1+i);
 for(let k=0;k<2;k++)for(let i=0;i<pn;i++){const a=1+k*(pn+1)+i,b=a+pn+1;pi.push(a,a+1,b,b,a+1,b+1);}
 const padGeo=geom(pv,pi,pc);
 function flowerGeo(lotus,low=false){const p=[],c=[],ix=[],rings=lotus?3:2,rows=low?3:compact?4:7,cols=low?2:compact?3:5;
  for(let k=0;k<rings;k++){const count=low?(lotus?6+k:6+k*2):(lotus?8+k*2:9+k*2);for(let i=0;i<count;i++){const a=i*6.283/count+k*.29,base=p.length/3;
   for(let j=0;j<=rows;j++)for(let l=0;l<=cols;l++){const t=j/rows,u=l/cols*2-1,r=.025+(.27-k*.052)*t,w=.11*Math.sin(Math.PI*t)*u,y=.035+(.08+k*.085)*t*t+.045*(1-u*u)*Math.sin(Math.PI*t);p.push(Math.cos(a)*r-Math.sin(a)*w,y,Math.sin(a)*r+Math.cos(a)*w);const shade=.65+.35*t;c.push(shade,shade,shade);}
   for(let j=0;j<rows;j++)for(let l=0;l<cols;l++){const a=base+j*(cols+1)+l,b=a+cols+1;ix.push(a,b,a+1,a+1,b,b+1);}
  }}return geom(p,ix,c);}
 const aquatic=new T.Group();root.add(aquatic);const pads=layout.pads,blossoms=pads.filter(p=>p.flower&&!p.lotus),lotuses=pads.filter(p=>p.flower&&p.lotus),allFlowers=blossoms.concat(lotuses);
 const padMesh=batch(padGeo,leaf,pads.map(p=>[p.x,.05,p.z,p.scale,p.scale,p.scale,0,p.angle,0]),aquatic,false,true);
 const flowerNear=flowerGeo(false),lotusNear=flowerGeo(true),flowerFar=flowerGeo(false,true),lotusFar=flowerGeo(true,true);
 const makeBlooms=(arr,isLotus)=>batch(isLotus?lotusNear:flowerNear,petal,arr.map(p=>[p.x,.12,p.z,p.scale,p.scale,p.scale,0,p.angle,0,p.color]),aquatic,false,true);
 const blooms=makeBlooms(blossoms,false),lotusMesh=makeBlooms(lotuses,true),cores=batch(ball,gold,allFlowers.map(p=>[p.x,.15,p.z,.066,.047,.066]),aquatic,false,true);
 const lotusStems=batch(cyl,stem,lotuses.map(p=>[p.x,.17,p.z,.018,.28,.018]),aquatic,false,true);
 // Each plant is fixed in X/Z; only its water-relative Y changes. Cache the
 // static bed and phase once, and sample each plant once per water tick.
 const waveSamples=new Map(pads.map(p=>[p,createLakeSurfaceSampler(p.x,p.z,bed,L)])),waveY=new Map();
 function updatePlantMatrices(waterTime){
  for(const p of pads)waveY.set(p,waveSamples.get(p)(waterTime));
  for(let i=0;i<pads.length;i++){const p=pads[i];set(padMesh,i,p.x,waveY.get(p)+.012,p.z,p.scale,p.scale,p.scale,0,p.angle,0);}padMesh.instanceMatrix.needsUpdate=true;
  for(const [arr,m,offset] of [[blossoms,blooms,.075],[lotuses,lotusMesh,.32]]){for(let i=0;i<arr.length;i++){const p=arr[i];set(m,i,p.x,waveY.get(p)+offset,p.z,p.scale,p.scale,p.scale,0,p.angle,0);}m.instanceMatrix.needsUpdate=true;}
  for(let i=0;i<allFlowers.length;i++){const p=allFlowers[i];set(cores,i,p.x,waveY.get(p)+(p.lotus?.32:.075)+.075*p.scale,p.z,.062*p.scale,.045*p.scale,.062*p.scale);}cores.instanceMatrix.needsUpdate=true;
  for(let i=0;i<lotuses.length;i++){const p=lotuses[i];set(lotusStems,i,p.x,waveY.get(p)+.14,p.z,.018,.28,.018);}lotusStems.instanceMatrix.needsUpdate=true;
 }
 // Conservative bounds include both LOD geometries and the complete wave
 // excursion (amplitude <= .015, so any two samples differ by <= .030).
 // Only the stationary plants qualify; keep moving fish on the original path.
 updatePlantMatrices(0);
 for(const [m,alternate] of [[padMesh,null],[blooms,flowerFar],[lotusMesh,lotusFar],[cores,null],[lotusStems,null]]){
  if(!m.count)continue;
  const original=m.geometry;m.computeBoundingSphere();const bound=m.boundingSphere.clone();
  if(alternate){m.geometry=alternate;m.computeBoundingSphere();bound.union(m.boundingSphere);m.geometry=original;}
  bound.radius+=.031;m.boundingSphere=bound;m.frustumCulled=true;
 }
 // Streamlined three-dimensional fish, including forked tails and paired fins.
 function fishGeo(){const p=[],ix=[],co=[],segments=compact?8:12,profile=[[-.39,.025,.025],[-.28,.085,.09],[-.08,.13,.15],[.16,.11,.13],[.30,.062,.07],[.37,.018,.02]];
  for(const [z,w,h] of profile)for(let i=0;i<segments;i++){const a=i*6.283/segments;p.push(Math.cos(a)*w,Math.sin(a)*h,z);const s=.73+.25*Math.sin(a);co.push(1,s,.75+.19*Math.sin(a));}
  for(let j=0;j<profile.length-1;j++)for(let i=0;i<segments;i++){const a=j*segments+i,b=j*segments+(i+1)%segments;ix.push(a,b,a+segments,b,b+segments,a+segments);}
  function fin(points){const k=p.length/3;for(const q of points){p.push(...q);co.push(.83,.67,.50);}for(let i=1;i<points.length-1;i++)ix.push(k,k+i,k+i+1);}
  fin([[0,0,-.35],[0,.18,-.65],[0,.025,-.57],[0,-.17,-.65]]);fin([[0,.10,-.14],[0,.23,-.09],[0,.12,.12]]);for(const s of [-1,1])fin([[s*.08,-.025,.04],[s*.24,-.09,-.19],[s*.07,-.04,-.17]]);
  return geom(p,ix,co);}
 const fishMat=std(0xffffff,{vertexColors:true,side:T.DoubleSide,roughness:.52});fishMat.onBeforeCompile=s=>{s.uniforms.lakeNatureTime=clock;s.vertexShader='uniform float lakeNatureTime;\n'+s.vertexShader;s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 float sway=max(0.0,-position.z-.12);transformed.x+=sin(lakeNatureTime*8.0+instanceMatrix[3].x*.37+position.z*5.0)*sway*.28;`);};fishMat.customProgramCacheKey=()=> 'lake-fish-tail-v1';
 const swimmers=layout.fish.slice(0,compact?22:36),fish=batch(fishGeo(),fishMat,swimmers.map(p=>[p.x,-.4,p.z,p.scale,p.scale,p.scale,0,0,0,p.color]),root,false,true);
 const eyeRows=[];for(const f of swimmers)for(const s of [-1,1])eyeRows.push([f.x,-.4,f.z,.018,.018,.018]);const eyes=batch(ball,std(0x352e28),eyeRows,root,false,true);
 // Stage 3: synchronized branch and spray deformation in world axes.
 // Reuse the same wind equation for the visible meshes and their shadow passes.
 const canopies=[],willowFocus={value:new T.Vector3()};
 // Shared shadow-only material: skip color rasterization, retain custom depth pass.
 const proxyMat=new T.MeshBasicMaterial({colorWrite:false,depthWrite:false,side:T.DoubleSide});
 proxyMat.onBeforeCompile=shader=>{shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n gl_Position=vec4(2.0,2.0,2.0,1.0);');};
 proxyMat.customProgramCacheKey=()=> 'admin-willow-shadow-proxy-v6';
 const willowLight={day:{value:1},night:{value:0},tint:{value:new T.Color(0xfff5e6)},sun:{value:new T.Vector2(.65,.57)},time:clock};
 installWillowGroundLight(T,groundMaterial,layout.trees,willowLight,compact);
 const foliageGeos=Array.from({length:3},(_,detail)=>Array.from({length:3},(_,kind)=>{const d=willowLeafSprigData(kind,detail);return geom(d.positions,d.indices,d.colors);}));
 const windGLSL=`
 uniform float lakeNatureTime;
 uniform vec2 willowTree;
 vec2 willowBranchWind(vec3 p){
  float r=length(p.xz-willowTree),flex=smoothstep(.85,4.4,r)*smoothstep(2.5,5.6,p.y);
  float phase=dot(willowTree,vec2(.051,.037)),t=lakeNatureTime;
  return flex*vec2(.10*sin(t*.78+phase)+.045*sin(t*1.41+phase*.7),.065*cos(t*.69+phase)+.030*sin(t*1.12-phase));
 }
 `;
 const woodTransform=`
 transformed.xz+=willowBranchWind(transformed);
 `;
 const sprayTransform=`
 vec3 anchor=instanceMatrix[3].xyz;
 float q=clamp(length(position)/2.55,0.0,1.0),bend=q*q;
 float amp=clamp(length(instanceMatrix[1].xyz)*.66,.42,1.45);
 float phase=dot(anchor.xz,vec2(.19,.13)),t=lakeNatureTime;
 vec2 sway=willowBranchWind(anchor)+bend*amp*vec2(.14*sin(t*.94+phase-position.y*.48)+.035*sin(t*2.1+phase),.085*cos(t*.81+phase-position.y*.37));
 // Convert shared world-axis sway back to the instance's rotated/scaled local space.
 vec3 delta=vec3(sway.x,0.0,sway.y);
 transformed+=vec3(dot(delta,instanceMatrix[0].xyz)/max(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),.0001),dot(delta,instanceMatrix[1].xyz)/max(dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),.0001),dot(delta,instanceMatrix[2].xyz)/max(dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz),.0001));
 `;
 function windMaterial(mat,tree,kind,withBark=false){
  const center={value:new T.Vector2(tree.x,tree.z)},fade=kind==='spray'&&mat.isMeshStandardMaterial===true;
  mat.onBeforeCompile=shader=>{
   shader.uniforms.lakeNatureTime=clock;shader.uniforms.willowTree=center;
   shader.vertexShader=windGLSL+(withBark?'varying vec2 vWillowBark;\n':'')+(fade?'varying vec3 vWillowWorld;\n':'')+shader.vertexShader;
   shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+(kind==='wood'?woodTransform:sprayTransform)+(withBark?'\n vWillowBark=uv;':'')+(fade?'\n vWillowWorld=(modelMatrix*instanceMatrix*vec4(transformed,1.0)).xyz;':''));
   if(withBark){shader.fragmentShader='varying vec2 vWillowBark;\n'+shader.fragmentShader;shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    float groove=sin(vWillowBark.x*113.097+sin(vWillowBark.y*3.5)*1.3+sin(vWillowBark.y*9.0)*.35);
    float finer=sin(vWillowBark.x*226.195+sin(vWillowBark.y*8.0)*.6);
    diffuseColor.rgb*=.94+.09*groove+.035*finer;`);}
   if(fade){
    shader.uniforms.willowFocus=willowFocus;shader.uniforms.willowTree=center;shader.uniforms.withWillowDay=willowLight.day;shader.uniforms.withWillowNight=willowLight.night;shader.uniforms.withWillowTint=willowLight.tint;
    shader.fragmentShader='varying vec3 vWillowWorld;\nuniform vec3 willowFocus;\nuniform vec2 willowTree;\nuniform float withWillowDay,withWillowNight;\nuniform vec3 withWillowTint;\n'+shader.fragmentShader;
    // Gentle translucency approximation on leaves, without additional light sources.
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
     float inner=1.0-smoothstep(1.0,5.6,length(vWillowWorld.xz-willowTree));
     float high=smoothstep(1.4,6.0,vWillowWorld.y);
     totalEmissiveRadiance+=diffuseColor.rgb*withWillowTint*(.14*withWillowDay*(.38+.62*high));
     totalEmissiveRadiance+=diffuseColor.rgb*vec3(.20,.25,.11)*withWillowNight*inner*(1.0-.55*high);`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
     // Ordered coverage fade, not alpha blending: keep normal opaque depth and batching.
     vec3 eyeToLeaf=vWillowWorld-cameraPosition;
     float eyeDist=length(eyeToLeaf);
     if(eyeDist<11.0){
     vec3 eyeToFocus=willowFocus-cameraPosition;
     float focusDist=length(eyeToFocus);
     float along=dot(eyeToLeaf,eyeToFocus)/max(focusDist,.001);
     float lateral=length(eyeToLeaf-eyeToFocus*clamp(along/max(focusDist,.001),0.0,1.0));
     float under=1.0-smoothstep(4.6,5.5,length(willowFocus.xz-willowTree));
     float corridor=under*(1.0-smoothstep(.65,1.45,lateral))*smoothstep(-.15,.55,along)*(1.0-smoothstep(focusDist+.05,focusDist+.65,along))*(1.0-smoothstep(8.0,11.0,eyeDist));
     float coverage=min(smoothstep(.20,1.35,eyeDist),1.0-.80*corridor);
     if(coverage<.999){
      float noise=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
      if(noise>=coverage)discard;
     }
     }`);
   }
  };mat.customProgramCacheKey=()=> 'lake-willow-wind-v6-'+kind+(withBark?'-bark':'')+(fade?'-near-fade':'');return mat;
 }
 for(const tree of layout.trees){
  const {x,z,h}=tree,data=willowSkeletonData(tree,compact),bark=windMaterial(std(0xffffff,{vertexColors:true,roughness:.96}),tree,'wood',true);
  bark.emissive.setRGB(.055,.042,.018);bark.emissiveIntensity=0;
  const frondMat=windMaterial(std(0xffffff,{vertexColors:true,side:T.DoubleSide,roughness:.87}),tree,'spray');
  const woodDepth=windMaterial(new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking}),tree,'wood');
  const leafDepth=windMaterial(new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide}),tree,'spray');
  const willowGeo=geom(data.positions,data.indices,data.colors);willowGeo.setAttribute('uv',new T.Float32BufferAttribute(data.uv,2));
  const wn=willowGeo.getAttribute('normal');for(const [a,b] of data.seams){const x=wn.getX(a)+wn.getX(b),y=wn.getY(a)+wn.getY(b),z=wn.getZ(a)+wn.getZ(b),l=Math.hypot(x,y,z)||1;wn.setXYZ(a,x/l,y/l,z/l);wn.setXYZ(b,x/l,y/l,z/l);}wn.needsUpdate=true;willowGeo.computeBoundingSphere();willowGeo.boundingSphere.radius+=.22;
  const wood=new T.Mesh(willowGeo,bark);wood.name='Curved tapered willow skeleton';wood.castShadow=true;wood.receiveShadow=true;wood.customDepthMaterial=woodDepth;root.add(wood);
  const rows=willowFoliageRows(tree,data.rows,data.curves[0].end),groups=[];
  for(let kind=0;kind<3;kind++){
   const all=rows.filter(r=>r.kind===kind),nearRows=compact?all.filter((r,i)=>r.anchor<0||i%3!==2):all,midRows=all.filter((r,i)=>r.anchor<0||i%2===0),farRows=all.filter((r,i)=>r.anchor<0||i%4===0);
   const near=batch(foliageGeos[compact?1:2][kind],frondMat,nearRows.map(r=>r.transform),root,false),mid=batch(foliageGeos[1][kind],frondMat,midRows.map(r=>r.transform),root,false),far=batch(foliageGeos[0][kind],frondMat,farRows.map(r=>r.transform),root,false);
   for(const o of [near,mid,far]){if(o.boundingSphere)o.boundingSphere.radius+=.55;o.visible=false;}
   far.customDepthMaterial=leafDepth;groups.push({near,mid,far});
  }
  canopies.push({tree,wood,groups,frondMat,proxyMat,lod:-1,shadow:false});
  obstacles.push(...willowWoodObstacles(tree));
 }
 const rockMat=std(0xffffff),rocks=layout.rocks;
 batch(new T.IcosahedronGeometry(1,1),rockMat,rocks.map((p,i)=>[p.x,p.s*.27,p.z,p.s,p.s*.72,p.s*.85,0,p.angle,0,[0x9a998b,0xb0aa98,0x858b7c][i%3]]),root,true);
 for(const p of rocks)obstacles.push({x:p.x,z:p.z,r:p.s*.83,h:p.s,cameraSpheres:[{x:p.x,y:p.s*.38,z:p.z,r:p.s*.8}]});
 const flowerRows=[],stemRows=[];for(const f of layout.flowers){stemRows.push([f.x,.15*f.s,f.z,.022,.30*f.s,.022]);flowerRows.push([f.x,.30*f.s,f.z,f.s*.62,f.s*.62,f.s*.62,0,rand()*6.28,0,f.color]);}
 batch(cyl,stem,stemRows);const bankFlowers=batch(flowerNear,petal,flowerRows);
 // Flush timber viewing deck on existing dry ground; no new elevated collision platform.
 const V=layout.terrace,deck=new T.Group();deck.position.set(V.x,0,V.z);deck.rotation.y=V.yaw;root.add(deck);
 const cv=document.createElement('canvas');cv.width=compact?128:256;cv.height=compact?256:512;const ctx=cv.getContext('2d');ctx.fillStyle='#ba905f';ctx.fillRect(0,0,cv.width,cv.height);for(let i=0;i<160;i++){const x=rand()*cv.width,y=rand()*cv.height;ctx.strokeStyle=i%3?'rgba(77,48,26,.16)':'rgba(255,224,177,.18)';ctx.beginPath();ctx.moveTo(x,y);ctx.bezierCurveTo(x+2,y+50,x-3,y+100,x+1,y+150);ctx.stroke();}
 const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=compact?2:4;const wood=std(0xe2c19a,{map:tex,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}),dark=std(0x936b46,{map:tex}),planks=[];
 for(let i=0;i<Math.ceil(V.w/.33);i++)planks.push([-V.w/2+(i+.5)*V.w/Math.ceil(V.w/.33),-.004,0,V.w/Math.ceil(V.w/.33)-.014,.036,V.d]);batch(box,wood,planks,deck);
 for(const b of layout.benches){const g=new T.Group();g.position.set(b.x,0,b.z);g.rotation.y=b.yaw;root.add(g);const slats=[],frame=[];
  for(let i=0;i<5;i++)slats.push([0,.80,-.40+i*.20,3.25,.14,.185]);for(let i=0;i<3;i++)slats.push([0,1.14+i*.22,-.53-i*.025,3.25,.19,.13,-.10]);for(const x of [-1.30,1.30]){for(const z of [-.31,.31])frame.push([x,.36,z,.17,.72,.18]);frame.push([x,1.05,-.55,.15,1.25,.17,-.10],[x,1.04,.04,.15,.12,.83],[x,.65,0,.16,.15,1.0]);}
  batch(box,wood,slats,g,true);batch(box,dark,frame,g,true);
  const pick=mesh(box,new T.MeshBasicMaterial({visible:false}),0,.91,0,3.5,1.85,1.38,g);pick.castShadow=false;pick.receiveShadow=false;pick.userData.benchId=b.id;benchTargets.push(pick);
  for(const d of [-1.12,0,1.12]){const x=b.x+Math.cos(b.yaw)*d,z=b.z-Math.sin(b.yaw)*d;obstacles.push({x,z,r:.67,h:1.68,benchId:b.id,cameraSpheres:[{x,y:.76,z,r:.72},{x,y:1.36,z,r:.48}]});}
 }
 let last=-Infinity,lastWater=-Infinity,nearFlowers=true;function update(camera,t,waterTime=t,focus=camera.position,sun=null){clock.value=t;willowFocus.value.copy(focus);
  if(sun){
   const w=willowLightWeights(sun.intensity);willowLight.day.value=w.day;willowLight.night.value=w.night;willowLight.tint.value.copy(sun.color);
   const dx=sun.position.x-sun.target.position.x,dz=sun.position.z-sun.target.position.z,n=Math.hypot(dx,dz)||1;
   willowLight.sun.value.set(dx/n,dz/n);
  }const d=Math.hypot(camera.position.x-L.x,camera.position.z-L.z);aquatic.visible=d<(compact?115:165);fish.visible=eyes.visible=d<(compact?47:72);const threshold=compact?44:68;if(nearFlowers?d>threshold+5:d<threshold-5){nearFlowers=!nearFlowers;blooms.geometry=bankFlowers.geometry=nearFlowers?flowerNear:flowerFar;lotusMesh.geometry=nearFlowers?lotusNear:lotusFar;}bankFlowers.visible=d<(compact?115:165);
  for(const a of canopies){
   const dd=Math.hypot(camera.position.x-a.tree.x,camera.position.z-a.tree.z),lod=willowLod(dd,a.lod,compact);
   const shadow=dd<(compact?16:26)+(a.shadow?2:-2)&&lod<2;
   if(lod!==a.lod||shadow!==a.shadow){a.lod=lod;a.shadow=shadow;a.wood.visible=lod<3;a.wood.castShadow=dd<(compact?40:65);
    for(const g of a.groups){g.near.visible=lod===0;g.mid.visible=lod===1;g.far.visible=lod===2||shadow;g.far.material=shadow?a.proxyMat:a.frondMat;g.far.castShadow=shadow;}
   }
   a.wood.castShadow=lod<3&&dd<(compact?40:65);
   const glow=willowLight.night.value*.52;if(a.wood.material.emissiveIntensity!==glow)a.wood.material.emissiveIntensity=glow;
  }
  if(t-last<(compact?1/20:1/30)&&t>=last)return;last=t;
  if(aquatic.visible&&waterTime!==lastWater){lastWater=waterTime;updatePlantMatrices(waterTime);}
  if(fish.visible){for(let i=0;i<swimmers.length;i++){const f=swimmers[i],p=lakeFishPose(f,t,bed,L);set(fish,i,p.x,p.y,p.z,f.scale,f.scale,f.scale,0,p.yaw,0);for(let j=0;j<2;j++){const s=j?1:-1,u=s*.083*f.scale,v=.235*f.scale;set(eyes,i*2+j,p.x+Math.cos(p.yaw)*u+Math.sin(p.yaw)*v,p.y+.035*f.scale,p.z-Math.sin(p.yaw)*u+Math.cos(p.yaw)*v,.019*f.scale,.019*f.scale,.019*f.scale);}}fish.instanceMatrix.needsUpdate=true;eyes.instanceMatrix.needsUpdate=true;}
 }
 function clearGrass(x,z){if(x<-108||x>5||z<19||z>106)return false;const dx=x-V.x,dz=z-V.z,c=Math.cos(V.yaw),s=Math.sin(V.yaw);return Math.abs(dx*c-dz*s)<V.w/2+.3&&Math.abs(dx*s+dz*c)<V.d/2+.3||layout.trees.some(p=>Math.hypot(x-p.x,z-p.z)<1.35)||rocks.some(p=>Math.hypot(x-p.x,z-p.z)<p.s);}
 function clearTrees(x,z){return clearGrass(x,z)||Math.hypot(x-V.x,z-V.z)<6.5||layout.trees.some(p=>Math.hypot(x-p.x,z-p.z)<4.5);}
 return {root,layout,benches:layout.benches,benchTargets,obstacles,clearGrass,clearTrees,update,counts:{pads:pads.length,waterLilies:blossoms.length,lotus:lotuses.length,fish:swimmers.length,trees:layout.trees.length,rocks:rocks.length,flowers:layout.flowers.length}};
}
