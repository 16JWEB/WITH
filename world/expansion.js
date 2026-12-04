import {overlapsRink,RINK} from './ice-rink.js?v=3';
// Expanded districts around the unchanged original park / winter plaza.
export function expansionLayout(winter){
 const oldLimit=winter?24:19,limit=oldLimit*3,loop=oldLimit*1.86,plots=[],trees=[],rocks=[],banks=[],roads=[];
 let seed=winter?98731:48517;function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
 // Four open building plots, kept clear of decorative collision objects.
 for(const x of [-1,1])for(const z of [-1,1])plots.push({id:(x<0?'west':'east')+'-'+(z<0?'north':'south'),x:x*(loop-9),z:z*(loop-9),half: winter?11:9});
 // Relocate the existing northeast cottage to the plaza-side shop plot. Keep the ID for room entry/exit.
 {const shop=plots.find(p=>p.id==='east-north');Object.assign(shop,{x:14,z:-14,half:7});}
 const coreX=winter?24.5:14,coreZ=winter?24.5:19.5,loopWidth=winter?4.2:3.6;
 for(const sign of [-1,1]){
  roads.push({x:0,z:sign*(coreZ+limit)/2,w:winter?5.6:4.5,d:limit-coreZ,axis:'z'});
  roads.push({x:sign*(coreX+limit)/2,z:0,w:limit-coreX,d:winter?5.6:2.9,axis:'x'});
  roads.push({x:sign*loop,z:0,w:loopWidth,d:loop*2+loopWidth,axis:'z'});
  roads.push({x:0,z:sign*loop,w:loop*2-loopWidth,d:loopWidth,axis:'x'});
 }
 // Keep the southwest circuit connected around the rink instead of beneath the ice.
 // The central south approach remains continuous and joins the east half of the loop.
 // Meadow game cottage: link its south-facing entrance to the existing east promenade.
 if(!winter)roads.push({x:14,z:-5.3,w:2.8,d:10.6,axis:'z'});
 const originalRoads=roads.map(p=>({...p}));
 if(winter){
  const detourZ=RINK.minZ-7;
  const west=roads.find(p=>p.axis==='z'&&p.x===-loop);
  const south=roads.find(p=>p.axis==='x'&&p.z===loop);
  const northEnd=west.z-west.d/2,southEnd=detourZ+loopWidth/2;
  west.z=(northEnd+southEnd)/2;west.d=southEnd-northEnd;
  const eastEnd=south.x+south.w/2;south.x=eastEnd/2;south.w=eastEnd;
  roads.push({x:-loop/2,z:detourZ,w:loop,d:loopWidth,axis:'x'});
 }
 function open(x,z,r=2){
  if(Math.max(Math.abs(x),Math.abs(z))<oldLimit+3)return false;
  if(plots.some(p=>Math.abs(x-p.x)<p.half+r&&Math.abs(z-p.z)<p.half+r))return false;
  if(originalRoads.some(p=>Math.abs(x-p.x)<p.w/2+r+.7&&Math.abs(z-p.z)<p.d/2+r+.7))return false;
  return Math.max(Math.abs(x),Math.abs(z))<limit-r;
 }
 // A deterministic loose grove distribution with open paths between districts.
 for(let x=-limit+4;x<=limit-4;x+=7.2)for(let z=-limit+4;z<=limit-4;z+=7.2){
  const xx=x+(rand()-.5)*2.1,zz=z+(rand()-.5)*2.1;
  if(rand()<.56&&open(xx,zz,2.5))trees.push({x:xx,z:zz,h:winter?4.5+rand()*1.35:3.4+rand()*1.1});
  else if(rand()<.55&&open(xx,zz,1.4)){const size=.22+rand()*.22;rocks.push({x:xx,z:zz,r:size,h:.16+rand()*.12});}
  if(winter&&rand()<.45&&open(xx+1.8,zz+1.1,1.1))banks.push({x:xx+1.8,z:zz+1.1,r:.55+rand()*.35,h:.10+rand()*.1});
 }
 // Filter after deterministic generation so all retained scenery stays in place.
 const clearWinter=o=>!overlapsRink(o,o.r+6)&&!roads.some(p=>Math.abs(o.x-p.x)<p.w/2+o.r+.7&&Math.abs(o.z-p.z)<p.d/2+o.r+.7);
 return {oldLimit,limit,loop,plots,trees:winter?[]:trees,rocks:winter?rocks.filter(clearWinter):rocks,banks:winter?banks.filter(clearWinter):banks,roads};
}
export function buildExpansion(T,winter){
 const layout=expansionLayout(winter),root=new T.Group(),obstacles=[],chunks=[];
 root.name=winter?'Winter outer districts':'Meadow outer districts';
 const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.9,...extra});
 const road=mat(winter?0xaeb5bf:0xe5d6b5),border=mat(winter?0x858d9d:0xc3b492),wood=mat(0x795744),foliage=mat(0xffffff),snow=mat(0xf3f8ff),rockMat=mat(winter?0xa4b0bf:0xb6bba6);
 function flat(w,d,m,x,z,y){const a=new T.Mesh(new T.PlaneGeometry(w,d),m);a.rotation.x=-Math.PI/2;a.position.set(x,y,z);a.receiveShadow=true;root.add(a);}
 for(const p of layout.roads){flat(p.w+(winter&&p.axis==='z'?.6:.35),p.d+(winter&&p.axis==='x'?.6:.35),border,p.x,p.z,.005+(p.axis==='x'?.0008:0));flat(p.w,p.d,road,p.x,p.z,.016+(p.axis==='x'?.001:0));}
 // Each section owns its batches, so Three.js can frustum-cull them individually.
 const cells=new Map(),size=24;
 function cell(o){const key=Math.floor(o.x/size)+':'+Math.floor(o.z/size);if(!cells.has(key))cells.set(key,{trees:[],rocks:[],banks:[]});return cells.get(key);}
 for(const t of layout.trees)cell(t).trees.push(t);
 for(const r of layout.rocks)cell(r).rocks.push(r);
 for(const b of layout.banks)cell(b).banks.push(b);
 const trunkGeo=new T.CylinderGeometry(.15,.28,1,9),crownGeo=new T.SphereGeometry(1,13,9),coneGeo=new T.ConeGeometry(1,1,12),stoneGeo=new T.SphereGeometry(1,9,6),dummy=new T.Object3D();
 const greens=(winter?[0x325b53,0x417064,0x2b524d]:[0x709d5f,0x83b36b,0x94bc74,0x6a985c]).map(c=>new T.Color(c));
 function batch(g,m,n,group,shadow=false){if(!n)return null;const b=new T.InstancedMesh(g,m,n);b.castShadow=shadow;b.receiveShadow=true;group.add(b);return b;}
 function put(b,i,x,y,z,sx,sy,sz,ry=0){dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.rotation.set(0,ry,0);dummy.updateMatrix();b.setMatrixAt(i,dummy.matrix);}
 for(const [key,c] of cells){
  const group=new T.Group();group.name='district '+key;root.add(group);
  const n=c.trees.length,trunks=batch(trunkGeo,wood,n,group,true),crowns=batch(winter?coneGeo:crownGeo,foliage,n*3,group,true),caps=winter?batch(coneGeo,snow,n*3,group,true):null;
  c.trees.forEach(({x,z,h},i)=>{put(trunks,i,x,h*.38,z,1,h*.76,1);const spheres=[];
   if(winter){for(let j=0;j<3;j++){const y=h*(.37+j*.19),r=h*(.25-j*.047),hh=h*.49;put(crowns,i*3+j,x,y,z,r,hh,r,j*.3);crowns.setColorAt(i*3+j,greens[(i+j)%greens.length]);put(caps,i*3+j,x,y+hh*.14,z,r*.74,hh*.74,r*.74,j*.3);spheres.push({x,y,z,r:Math.hypot(r,hh*.5)});}}
   else{for(let j=0;j<3;j++){const dx=j===0?0:j===1?-.78:.78,y=h*(j===0?.89:.72),r=j===0?1.37:1.03;put(crowns,i*3+j,x+dx,y,z,r,r*1.02,r*.92);crowns.setColorAt(i*3+j,greens[(i+j)%greens.length]);spheres.push({x:x+dx,y,z,r:r*1.05});}}
   for(let y=.4;y<h*.76;y+=.65)spheres.push({x,y,z,r:.38});
   obstacles.push({x,z,r:winter?h*.27:.66,h,cameraSpheres:spheres});
  });
  const stones=batch(stoneGeo,rockMat,c.rocks.length,group);c.rocks.forEach((o,i)=>put(stones,i,o.x,.055,o.z,o.r,o.h,o.r*.82,i*.6));
  const drifts=batch(stoneGeo,snow,c.banks.length,group);c.banks.forEach((o,i)=>put(drifts,i,o.x,-.015,o.z,o.r,o.h,o.r*.8,i*.5));
  for(const b of group.children){b.instanceMatrix.needsUpdate=true;b.computeBoundingSphere();}
  const [ix,iz]=key.split(':').map(Number);chunks.push({group,x:(ix+.5)*size,z:(iz+.5)*size});
 }
 return {root,obstacles,layout,update(camera){const max=winter?132:100;for(const c of chunks)c.group.visible=Math.hypot(camera.position.x-c.x,camera.position.z-c.z)<max;}};
}
