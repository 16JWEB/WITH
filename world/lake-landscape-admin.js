// Lake renewal stage 1 · admin-only organic basin, cliff, headwater and temporary bridge.
export function lakeSpec(){return {x:-49,z:60,rx:42.5,rz:32.5,bridgeZ:78,cliff:{x:-96,z:51,rx:10.5,rz:22,height:25,waterfallWidth:14,lipX:-88.5,lipY:25.05},bounds:{minX:-94,maxX:-4,minZ:26,maxZ:94}};}
export function lakeRad(a){return .968+.018*Math.sin(3*a+.55)+.011*Math.cos(5*a-.7)+.003*Math.sin(8*a);}
export function lakeNorm(x,z,L=lakeSpec()){const u=(x-L.x)/L.rx,v=(z-L.z)/L.rz;return Math.hypot(u,v)/lakeRad(Math.atan2(v,u));}
export function lakePoint(a,L=lakeSpec()){const r=lakeRad(a);return {x:L.x+Math.cos(a)*L.rx*r,z:L.z+Math.sin(a)*L.rz*r};}
export function lakeBanks(z,L=lakeSpec()){function find(sign){let a=0,b=L.rx*1.05;for(let i=0;i<30;i++){const m=(a+b)/2;if(lakeNorm(L.x+sign*m,z,L)<1)a=m;else b=m;}return L.x+sign*(a+b)/2;}return {west:find(-1),east:find(1)};}
export function lakeBedHeight(x,z,L=lakeSpec()){const t=Math.max(0,Math.min(1,(1-lakeNorm(x,z,L))/.20));return -3.4*t*t*(3-2*t);}
export function cliffNorm(x,z,L=lakeSpec()){const c=L.cliff;return Math.hypot((x-c.x)/c.rx,(z-c.z)/c.rz);}
// Conservative camera envelope of the layered rock mesh, including its maximum radial and height noise.
export function lakeCliffCameraClearance(x,y,z,L=lakeSpec()){
 const c=L.cliff,levels=[[0,1.04],[2,1.02],[5,.98],[8,.96],[11,.91],[14,.88],[17,.84],[20,.79],[23,.75],[24.5,.71],[25,.69]],h=Math.max(0,y-.65);let r=.69;
 for(let i=1;i<levels.length;i++)if(h<=levels[i][0]){const a=levels[i-1],b=levels[i],t=(h-a[0])/(b[0]-a[0]);r=a[1]+(b[1]-a[1])*t;break;}
 return Math.max(y-25.28,-y-.28,(cliffNorm(x,z,L)-r*1.067)*Math.min(c.rx,c.rz)-.28);
}
export function lakeClear(x,z,margin=0,L=lakeSpec()){return lakeNorm(x,z,L)<1+margin/Math.min(L.rx,L.rz)||cliffNorm(x,z,L)<1.12+margin/L.cliff.rx;}
export function createLakeBoundary(L=lakeSpec()){
 const B=L.bridgeZ,west=-88,east=-11,rail=1.98,railRadius=.22,railStart=west+1.8,railEnd=railStart+Math.floor((east-1.8-railStart)/.5)*.5;
 // Continuous analytic shoreline; the only opening is the actual bridge deck.
 function distance(x,z,r=.43){
  const shore=(lakeNorm(x,z,L)-1)*Math.min(L.rx,L.rz)-r;
  const lane=Math.min(1.87-r-Math.abs(z-B),x-west+.8,east+.8-x);
  // Exact rounded-end rail segments replace the scalloped chain of collision circles.
  const railX=x-Math.max(railStart,Math.min(railEnd,x));
  const railGap=Math.hypot(railX,Math.abs(z-B)-rail)-railRadius-r;
  return Math.min(Math.max(shore,lane),railGap);
 }
 function hit(a,b,r=.43){
  const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
  if(Math.min(a.x,b.x)>L.x+L.rx+3||Math.max(a.x,b.x)<L.x-L.rx-3||Math.min(a.z,b.z)>L.z+L.rz+3||Math.max(a.z,b.z)<L.z-L.rz-3)return null;
  let t=0,d=distance(a.x,a.z,r);
  if(d< -1e-7)return {t:0,x:a.x,z:a.z};
  if(len<1e-9)return null;
  // Conservative adaptive sweep; short steps close to the curved boundary, long steps on dry land.
  for(let i=0;i<Math.ceil(len/.04)+2&&t<1;i++){
   const next=Math.min(1,t+Math.max(.04,d*.35)/len),x=a.x+dx*next,z=a.z+dz*next,nd=distance(x,z,r);
   if(nd< -1e-7){let lo=t,hi=next;for(let j=0;j<17;j++){const m=(lo+hi)/2;if(distance(a.x+dx*m,a.z+dz*m,r)>=0)lo=m;else hi=m;}return {t:lo,x:a.x+dx*lo,z:a.z+dz*lo};}
   t=next;d=nd;
  }
  return null;
 }
 function normal(x,z,r=.43){const e=.002,dx=distance(x+e,z,r)-distance(x-e,z,r),dz=distance(x,z+e,r)-distance(x,z-e,r),n=Math.hypot(dx,dz);return n>1e-10?{x:dx/n,z:dz/n}:null;}
 return {distance,hit,normal,clear:(a,b,r)=>!hit(a,b,r)};
}
export function lakeObstacles(L=lakeSpec(),{customBridge=false}={}){
 const out=[],add=(x,z,r,h,cameraSpheres=[],waterBoundary=false)=>out.push({x,z,r,h,cameraSpheres,waterBoundary}),B=L.bridgeZ,bank=lakeBanks(B,L),c=L.cliff;
 // Aligned rows ensure a clear central lane and continuous water coverage.
 for(const side of [-1,1])for(let d=3.25;d<66;d+=2.4){const z=B+side*d;if(z<L.z-L.rz||z>L.z+L.rz)continue;for(let x=L.x-L.rx;x<=L.x+L.rx;x+=2.4)if(lakeNorm(x,z,L)<1)add(x,z,1.85,.05,[],true);}
 for(let i=0;i<240;i++){const p=lakePoint(i*Math.PI*2/240,L);if(Math.abs(p.z-B)>=2.7)add(p.x,p.z,.8,.05,[],true);}
 for(let z=c.z-c.rz;z<=c.z+c.rz;z+=3)for(let x=c.x-c.rx;x<=c.x+c.rx;x+=3){const r=cliffNorm(x,z,L);if(r>1.04)continue;const h=r<.72?25:Math.max(2,25*(1.06-r)/.34),s=[];for(let y=1.2;y<h+1.4;y+=3)s.push({x,y,z,r:2.35});add(x,z,2.2,h,s);}
 for(let i=0;i<96;i++){const a=i*Math.PI*2/96,x=c.x+Math.cos(a)*c.rx*1.045,z=c.z+Math.sin(a)*c.rz*1.045;add(x,z,.82,2,[{x,y:1,z,r:1.1}]);}
 if(!customBridge)for(const side of [-1,1])for(let x=bank.west-1.35;x<=bank.east+1.35;x+=.75)add(x,B+side*1.96,.25,.9,[{x,y:.5,z:B+side*1.96,r:.28}]);
 return out;
}
export function buildLakeStage1(T,{compact=false,customWater=false,customBridge=false}={}){
 const L=lakeSpec(),root=new T.Group(),c=L.cliff,bank=lakeBanks(L.bridgeZ,L);root.name='Southwest lake · natural basin and western cliff';
 const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.83,...extra});
 const sand=mat(0xd9c5a0),water=mat(0x64b8c7,{roughness:.30,metalness:.05}),deep=mat(0x50a8bc,{roughness:.36}),rock=mat(0xffffff,{vertexColors:true,roughness:.93}),wood=mat(0xb98c5f),dark=mat(0x89633f),moss=mat(0x779b58),dummy=new T.Object3D(),box=new T.BoxGeometry(1,1,1);
 function mesh(g,m,x=0,y=0,z=0,shadow=true){const o=new T.Mesh(g,m);o.position.set(x,y,z);o.castShadow=shadow;o.receiveShadow=true;root.add(o);return o;}
 function batch(g,m,parts,shadow=true){if(!parts.length)return;const b=new T.InstancedMesh(g,m,parts.length);b.castShadow=shadow;b.receiveShadow=true;parts.forEach(([x,y,z,sx,sy,sz,ry=0,col],i)=>{dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.rotation.set(0,ry,0);dummy.updateMatrix();b.setMatrixAt(i,dummy.matrix);if(col!==undefined)b.setColorAt(i,new T.Color(col));});b.instanceMatrix.needsUpdate=true;b.computeBoundingSphere();root.add(b);return b;}
 function surface(scale,y,m){const n=128,v=[L.x,y,L.z],idx=[];for(let i=0;i<n;i++){const p=lakePoint(i*Math.PI*2/n,L);v.push(L.x+(p.x-L.x)*scale,y,L.z+(p.z-L.z)*scale);}for(let i=0;i<n;i++)idx.push(0,1+(i+1)%n,1+i);const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(idx);g.computeVertexNormals();return mesh(g,m,0,0,0,false);}
 // Only the shoreline is sand; the recessed bed remains available for the transparent water pass in stage 3.
 const rimPos=[],rimIdx=[],rimN=128;for(let i=0;i<rimN;i++){const p=lakePoint(i*Math.PI*2/rimN,L);for(const r of [.975,1.045])rimPos.push(L.x+(p.x-L.x)*r,.012,L.z+(p.z-L.z)*r);}
 for(let i=0;i<rimN;i++){const a=i*2,b=((i+1)%rimN)*2;rimIdx.push(a,b,a+1,a+1,b,b+1);}
 const rimGeo=new T.BufferGeometry();rimGeo.setAttribute('position',new T.Float32BufferAttribute(rimPos,3));rimGeo.setIndex(rimIdx);rimGeo.computeVertexNormals();mesh(rimGeo,sand,0,0,0,false);
 if(!customWater){surface(1,.041,water);surface(.77,.043,deep);}
 const n=compact?56:88,levels=[[0,1.04],[2,1.02],[5,.98],[8,.96],[11,.91],[14,.88],[17,.84],[20,.79],[23,.75],[24.5,.71],[25,.69]],pos=[],cols=[],idx=[],palette=[0x948a7a,0xaaa18f,0x80796f,0xb3a994,0x8e877b],shade=new T.Color();
 for(let j=0;j<levels.length;j++){const [y,r]=levels[j];for(let i=0;i<n;i++){const a=i*2*Math.PI/n,noise=.025*Math.sin(a*11+j*.67)+.018*Math.cos(a*17-j*.31)+.024*Math.sin(a*5+.7),rr=r*(1+noise),yy=Math.min(j===levels.length-1?25:24.92,y+(j>0&&j<levels.length-1?.46*Math.sin(a*7+j*.9)+.18*Math.cos(a*13-j):0));pos.push(c.x+Math.cos(a)*c.rx*rr,yy,c.z+Math.sin(a)*c.rz*rr);shade.setHex(palette[j%palette.length]);shade.lerp(new T.Color(palette[(j+1)%palette.length]),.42+.28*Math.sin(a*3.0+j*.47));shade.multiplyScalar(.92+.06*Math.sin(a*9+j*.4)+.025*Math.cos(a*17-j*.8));cols.push(shade.r,shade.g,shade.b);}}
 for(let j=0;j<levels.length-1;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n,d=a+n,e=b+n;idx.push(a,d,b,b,d,e);}
 const top=pos.length/3;pos.push(c.x,25,c.z);shade.setHex(0x8da06a);cols.push(shade.r,shade.g,shade.b);const k=(levels.length-1)*n;for(let i=0;i<n;i++)idx.push(top,k+(i+1)%n,k+i);
 // World-space rock grain follows the irregular surface without stretched UVs or a texture download.
 rock.onBeforeCompile=s=>{s.vertexShader='varying vec3 vLakeRock;\n'+s.vertexShader;s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vLakeRock=(modelMatrix*vec4(transformed,1.0)).xyz;');s.fragmentShader='varying vec3 vLakeRock;\n'+s.fragmentShader;s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 float strata=sin(vLakeRock.y*2.8+.45*sin(vLakeRock.x*.42)+.38*cos(vLakeRock.z*.58));
 float grain=sin(vLakeRock.x*17.2+vLakeRock.y*13.6)*sin(vLakeRock.z*15.3-vLakeRock.y*8.2);
 diffuseColor.rgb*=.98+.045*strata+.025*grain;`);};rock.customProgramCacheKey=()=> 'lake-rock-grain-v1';
 const cliffGeo=new T.BufferGeometry();cliffGeo.setAttribute('position',new T.Float32BufferAttribute(pos,3));cliffGeo.setAttribute('color',new T.Float32BufferAttribute(cols,3));cliffGeo.setIndex(idx);cliffGeo.computeVertexNormals();mesh(cliffGeo,rock).name='Western 25m layered natural cliff';
 const source=mesh(new T.CircleGeometry(1,48),water,c.x,25.025,c.z,false);source.rotation.x=-Math.PI/2;source.scale.set(4,7,1);
 // Source ribbon tapers to the actual crest. Full moving waterfall comes in stage 2.
 const channel=mesh(new T.PlaneGeometry(7,7.2),water,c.x+3.4,25.045,c.z,false);channel.rotation.x=-Math.PI/2;channel.name='Waterfall headwater · stage 2 attachment';
 let seed=813;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};const rubble=[],mosses=[];
 for(let i=0;i<(compact?34:56);i++){const a=i*2.399,r=.84+rand()*.12,x=c.x+Math.cos(a)*c.rx*r,z=c.z+Math.sin(a)*c.rz*r;if(Math.abs(z-L.bridgeZ)<5)continue;const s=.75+rand()*1.1;rubble.push([x,.5+s*.48,z,s,1.2*s,s,rand()*6.283,[0x9c9685,0x817e72,0xb1a791][i%3]]);}
 for(let i=0;i<16;i++){const a=i*2.399,r=.32+rand()*.23,x=c.x+Math.cos(a)*c.rx*r,z=c.z+Math.sin(a)*c.rz*r;if(Math.abs(z-c.z)<8&&x>c.x-4.2)continue;mosses.push([x,25.03,z,.65+rand()*.6,.09,1+rand()*.6,rand()*6.28]);}
 batch(new T.IcosahedronGeometry(1,1),mat(0xffffff),rubble);batch(new T.SphereGeometry(1,8,6),moss,mosses,false);
 if(!customBridge){const west=bank.west-1.35,east=bank.east+1.35,len=east-west,planks=[],rails=[],posts=[],count=Math.ceil(len/.6);
 for(let i=0;i<count;i++)planks.push([west+(i+.5)*len/count,.06,L.bridgeZ,len/count-.025,.11,3.45]);
 for(const side of [-1,1]){const z=L.bridgeZ+side*1.96;rails.push([(west+east)/2,.65,z,len,.13,.12]);for(let x=west+.25;x<east;x+=3)posts.push([x,.4,z,.15,.8,.15]);}
 batch(box,wood,planks,false);batch(box,dark,rails);batch(box,dark,posts);}
 return {root,obstacles:lakeObstacles(L,{customBridge}),spec:L,clearGrass:(x,z)=>lakeClear(x,z,1,L)};
}
