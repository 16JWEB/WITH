// Stage 3: deterministic curved tulip ribbons, ground-conforming path, instanced LOD and wind.
export function tulipPath(){
 const anchors=[[-34,0],[-38,-13],[-47,-22],[-63,-29],[-65,-39],[-60,-45],[-57,-49],[-57,-52.25]],points=[];
 for(let i=0;i<anchors.length-1;i++){const a=anchors[Math.max(0,i-1)],b=anchors[i],c=anchors[i+1],d=anchors[Math.min(anchors.length-1,i+2)];const n=Math.max(8,Math.ceil(Math.hypot(c[0]-b[0],c[1]-b[1])/.22));for(let j=0;j<n;j++){const t=j/n;const v=k=>.5*((2*b[k])+(-a[k]+c[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(-a[k]+3*b[k]-3*c[k]+d[k])*t*t*t);points.push({x:v(0),z:v(1)});}}
 const end=anchors.at(-1);points.push({x:end[0],z:end[1]});return points;
}
export function pathDistance(x,z,path){
 let best=Infinity;for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i],dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)));best=Math.min(best,(x-a.x-dx*t)**2+(z-a.z-dz*t)**2);}return Math.sqrt(best);
}
export function tulipLayout(heightAt,roads,path=tulipPath()){
 const bands=[0xe94b58,0xffcf42,0xf48cb7,0x915bc8,0xfff3df,0xf58245],flowers=[];
 let seed=78321;const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 for(let band=0;band<9;band++)for(let row=0;row<5;row++){
  const r0=17.3+band*3.55+row*.57,count=Math.floor(2*Math.PI*r0/1.13);
  for(let i=0;i<count;i++){const a=i*2*Math.PI/count+row*.013+(rnd()-.5)*.002,r=r0+.65*Math.sin(a*3)+.42*Math.sin(a*5+.7)+(rnd()-.5)*.09,x=-57+Math.sin(a)*r,z=-57+Math.cos(a)*r;
   if(r<16.7||r>49.3||roads.some(q=>Math.abs(x-q.x)<q.w/2+.65&&Math.abs(z-q.z)<q.d/2+.65)||pathDistance(x,z,path)<2.65)continue;
   flowers.push({x,z,y:heightAt(x,z)+.012,color:bands[band%bands.length],band,row,scale:1.02+rnd()*.28,angle:rnd()*Math.PI*2});
  }
 }
 return flowers;
}
export function buildTulipGarden(T,{heightAt,roads,compact=false}){
 const root=new T.Group(),path=tulipPath(),flowers=tulipLayout(heightAt,roads,path),wind={value:0},chunks=[],dummy=new T.Object3D();root.name='Dutch tulip garden · curved color ribbons';
 const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.84,...extra});
 const pathMat=mat(0xe8d4ac,{polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}),pathEdge=mat(0xbfa379,{polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 function ribbon(width,offset,material){
  const vertices=[],idx=[],cross=10;
  for(let i=0;i<path.length;i++){const p=path[i],a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)||1;
   for(let j=0;j<=cross;j++){const d=(j/cross-.5)*width,x=p.x-dz/len*d,z=p.z+dx/len*d;vertices.push(x,heightAt(x,z)+offset,z);}
   if(i>0)for(let j=0;j<cross;j++){const a=(i-1)*(cross+1)+j,b=a+cross+1;idx.push(a,a+1,b,a+1,b+1,b);}
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(idx);g.computeVertexNormals();const mesh=new T.Mesh(g,material);mesh.receiveShadow=true;root.add(mesh);
 }
 ribbon(4.65,.040,pathEdge);ribbon(4.3,.053,pathMat);
 // One mesh for green stem and folded lanceolate leaves, one for a six-petal cup.
 function geometry(bloom,low,distant=false){
  const vertices=[],colors=[],indices=[];
  function point(x,y,z,shade){vertices.push(x,y,z);colors.push(shade,shade,shade);return vertices.length/3-1;}
  function grid(rows,cols,fn){const start=vertices.length/3;for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){const p=fn(i/rows,j/cols);point(...p);}
   for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){const a=start+i*(cols+1)+j,b=a+cols+1;indices.push(a,b,a+1,a+1,b,b+1);}}
  if(distant){
   if(bloom){grid(2,6,(t,u)=>{const a=u*Math.PI*2,r=t===0?.045:t===.5?.143:.092;return [Math.sin(a)*r,.535+.265*t,Math.cos(a)*r,.68+.32*t];});}
   else{grid(1,3,(t,u)=>{const a=u*Math.PI*2;return [Math.sin(a)*.021,.58*t,Math.cos(a)*.021,.8+.2*t];});for(let k=0;k<2;k++){const a=k*2.85+.6,dx=Math.cos(a),dz=Math.sin(a);grid(2,1,(t,u)=>{const d=.28*t*t,w=.075*Math.sin(Math.PI*t)*(u*2-1);return [dx*d-dz*w,.10+k*.09+.34*t,dz*d+dx*w,.78+.2*t];});}}
  }else if(!bloom){
   const sides=low?4:compact?6:8;
   grid(low?1:compact?3:5,sides,(t,u)=>{const a=u*Math.PI*2,r=.024*(1-.22*t);return [Math.sin(a)*r,.58*t,Math.cos(a)*r,.72+.28*t];});
   for(let k=0;k<2;k++){const a=k*2.85+.6,dx=Math.cos(a),dz=Math.sin(a),vx=-dz,vz=dx;
    grid(low?3:compact?5:8,low?2:compact?3:4,(t,u)=>{const w=.092*Math.pow(Math.sin(Math.PI*t),.85),v=(u*2-1),d=.31*t*t,h=.08+k*.09+.43*t-.10*t*t+.028*(1-v*v)*Math.sin(Math.PI*t);return [dx*d+vx*w*v,h,dz*d+vz*w*v,.72+.22*(1-Math.abs(v))+.05*t];});}
  }else{
   for(let k=0;k<6;k++){
    const a=k*Math.PI/3,inner=k%2,ca=Math.cos(a),sa=Math.sin(a);
    grid(low?2:compact?5:7,low?3:compact?4:6,(t,u)=>{const v=u*2-1,w=(.035+.087*Math.sin(Math.PI*t*.78))*Math.pow(Math.max(.005,1-t*.98),.40),radius=.042+.111*Math.sin(t*Math.PI*.61)-.029*t*t+(inner?.008:0);const tip=.045*(1-v*v)*t*t;const y=.535+.235*t+tip+(inner?.014:0),r=radius-.025*v*v*Math.sin(Math.PI*t);return [ca*r-sa*w*v,y,sa*r+ca*w*v,.62+.38*Math.min(1,t*1.5)-.07*Math.abs(v)];});
   }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();return g;
 }
 const geos={near:[geometry(false,false),geometry(true,false)],far:[geometry(false,true),geometry(true,true)],distant:[geometry(false,true,true),geometry(true,true,true)]};
 function applyWind(m){m.onBeforeCompile=shader=>{shader.uniforms.tulipWind=wind;shader.vertexShader='uniform float tulipWind;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
#ifdef USE_INSTANCING
 vec2 p=instanceMatrix[3].xz;
 float sway=sin(tulipWind*1.85+p.x*.36+p.y*.26)*.075+sin(tulipWind*2.8+p.y*.61)*.025;
 transformed.x+=sway*position.y*position.y;
 transformed.z+=sway*.55*position.y*position.y;
#endif`);};m.customProgramCacheKey=()=> 'with-tulip-breeze-v2';return m;
 }
 const animatedMaterial=color=>applyWind(mat(color,{vertexColors:true,side:T.DoubleSide}));
 const materials=[animatedMaterial(0x4c9244),animatedMaterial(0xffffff)],depth=compact?null:applyWind(new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide})),cells=new Map(),size=12;
 for(const f of flowers){const ix=Math.floor(f.x/size),iz=Math.floor(f.z/size),key=ix+':'+iz;if(!cells.has(key))cells.set(key,{x:(ix+.5)*size,z:(iz+.5)*size,flowers:[]});cells.get(key).flowers.push(f);}
 function make(c,level){
  const group=new T.Group();group.name='Tulip '+level;root.add(group);
  for(let k=0;k<2;k++){const g=geos[level][k],b=new T.InstancedMesh(g,materials[k],c.flowers.length);b.castShadow=false;b.receiveShadow=true;if(depth&&level==='near')b.customDepthMaterial=depth;
   c.flowers.forEach((f,i)=>{dummy.position.set(f.x,f.y,f.z);dummy.rotation.set(0,f.angle,0);dummy.scale.setScalar(f.scale);dummy.updateMatrix();b.setMatrixAt(i,dummy.matrix);if(k===1)b.setColorAt(i,new T.Color(f.color));});b.instanceMatrix.needsUpdate=true;b.computeBoundingSphere();if(b.boundingSphere)b.boundingSphere.radius+=.15;group.add(b);}
  return group;
 }
 for(const c of cells.values()){const near=make(c,'near'),far=make(c,'far'),distant=make(c,'distant');near.visible=false;far.visible=false;distant.visible=true;chunks.push({...c,near,far,distant,mode:'distant'});}
 // Avoid ordinary grass over the S road and planting ribbons, while retaining green gaps.
 function clearGrass(x,z){
  if(x<-108||x>0||z<-108||z>2)return false;
  if(pathDistance(x,z,path)<2.45)return true;
  const dx=x+57,dz=z+57,r=Math.hypot(dx,dz),a=Math.atan2(dx,dz);
  if(r<16.7||r>49.3)return false;
  const base=r-.65*Math.sin(a*3)-.42*Math.sin(a*5+.7)-17.3,b=Math.floor((base+.3)/3.55),local=base-b*3.55;
  return b>=0&&b<9&&local>=-.3&&local<=2.58;
 }
 let last=-Infinity,lastScenic=false;
 return {root,flowers,path,clearGrass,update(camera,t){wind.value=t;const scenic=!!camera.userData?.withScenicView;if(scenic===lastScenic&&t>=last&&t-last<.12)return;last=t;lastScenic=scenic;for(const c of chunks){const d=Math.hypot(camera.position.x-c.x,camera.position.z-c.z),near=compact?13:22,far=compact?130:180;const middle=compact?32:52;let mode=!scenic&&d>far+(c.mode==='off'?-5:5)?'off':d<near+(c.mode==='near'?3:-3)?'near':d<middle+(c.mode==='far'?4:-4)?'far':'distant';c.near.visible=mode==='near';c.far.visible=mode==='far';c.distant.visible=mode==='distant';if(depth)for(const b of c.near.children)b.castShadow=mode==='near'&&d<11;c.mode=mode;}}};
}
