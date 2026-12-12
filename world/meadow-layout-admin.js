// Admin-only meadow layout preview. Production meadow unchanged.
import {MEADOW_SQUARE_SPEC} from './with-square-admin.js?v=2';
import {buildDutchWindmill} from './dutch-windmill-admin.js?v=3';
import {buildTulipGarden} from './tulip-garden-admin.js?v=6';
import {buildSummitView} from './windmill-view-admin.js?v=5';
import {lakeSpec,lakeBanks,lakeBedHeight,lakeClear,lakeNorm,lakePoint,lakeCliffCameraClearance,createLakeBoundary,buildLakeStage1} from './lake-landscape-admin.js?v=8';
import {bridgeSpec,bridgeHeight,lakeWalkPaths,lakePathDistance,buildLakeBridge} from './lake-bridge-admin.js?v=5';
import {buildWaterfall} from './waterfall-admin.js?v=3';
import {buildLakeWater} from './lake-water-admin.js?v=3';
import {buildLakeNature} from './lake-nature-admin.js?v=10';
export function hillHeight(x,z){
 const r=Math.hypot(x+57,z+57);
 if(r>=50)return 0;
 if(r<=16)return 12;
 const t=(r-16)/34;
 return 12*(1-t*t*(3-2*t));
}
const meadowLakeSpec=lakeSpec(),meadowBridgeSpec=bridgeSpec(meadowLakeSpec);
export function meadowSurfaceHeight(x,z){return Math.max(hillHeight(x,z),bridgeHeight(x,z,meadowBridgeSpec));}
export function hillCameraLimit(origin,dx,dy,dz,wanted){
 const B=meadowBridgeSpec,c=meadowLakeSpec.cliff,nearCliff=Math.hypot(origin.x-c.x,origin.z-c.z)<Math.max(c.rx,c.rz)*1.1+wanted;
 if(!nearCliff&&Math.hypot(origin.x+57,origin.z+57)>50+wanted&&(origin.x<B.west-wanted||origin.x>B.east+wanted||Math.abs(origin.z-B.z)>B.half+wanted))return wanted;
 const clearance=t=>{const x=origin.x+dx*t,y=origin.y+dy*t,z=origin.z+dz*t;return Math.min(y-meadowSurfaceHeight(x,z)-.28,nearCliff?lakeCliffCameraClearance(x,y,z,meadowLakeSpec):Infinity);};
 let prev=0;
 for(let t=Math.min(.25,wanted);t<=wanted+1e-8;t=Math.min(wanted,t+.25)){
  if(clearance(t)<0){let a=prev,b=t;for(let i=0;i<8;i++){const m=(a+b)/2;if(clearance(m)>=0)a=m;else b=m;}return Math.max(.01,a);}
  if(t===wanted)break;prev=t;
 }
 return wanted;
}
export function hillAirOffset(jump,previousGround,nextGround){return jump+previousGround-nextGround;}
// Align the base grid with the hill's 100m square and omit the covered triangles.
export function meadowGroundAxis(n=100){const a=Array.from({length:n+1},(_,i)=>-170+340*i/n);for(const v of [-107,-94,-7,-4,26,94])a[Math.round((v+170)*n/340)]=v;return a;}
export function meadowGroundColor(x,z){return Math.max(0,Math.min(1,.5+.2*Math.sin(x*.25-z*.15)+.15*Math.cos(z*.4)));}
export function meadowPreviewLayout(){
 const limit=108,loop=44.64,oldLimit=24,roads=[],plots=[{id:'east-north',x:69,z:-65,half:12},{id:'legacy-shop-clearing',x:34,z:54,half:7},{id:'with-square',name:'위드스퀘어',x:MEADOW_SQUARE_SPEC.x,z:MEADOW_SQUARE_SPEC.z,half:MEADOW_SQUARE_SPEC.half,reserved:true},{id:'lake-reserve',x:-49,z:60,half:45},{id:'plaza-reserve',x:0,z:0,half:9.65},{id:'windmill-hill',x:-57,z:-57,half:51},{id:'picnic-reserve',x:-26.5,z:15,half:8},{id:'flowers-reserve',x:30,z:15,half:9}];
 const lake=lakeSpec(),detourZ=24;
 const road=(x,z,w,d,axis)=>roads.push({x,z,w,d,axis});
 road(0,0,5.6,2*limit,'z');road(0,0,2*limit,5.6,'x');
 road(-loop,detourZ/2,4.2,detourZ,'z');road(loop,0,4.2,2*loop+4.2,'z');
 road(loop/2,-loop,loop,4.2,'x');road(loop/2,loop,loop,4.2,'x');road(-52.5,detourZ,105,4.2,'x');
 road(69,-52.32,3.6,15.36,'z');road(34,49,3,9,'z');
 const B=bridgeSpec(lake),west=B.west,east=B.east;
 road(east/2,lake.bridgeZ,-east,3.4,'x');road((-104+west)/2,lake.bridgeZ,west+104,3.4,'x');
 // Preserve all existing districts and add a connected outer circuit for future content.
 const outerLoop=90;
 road(outerLoop,0,4.2,outerLoop*2+4.2,'z');road(outerLoop/2,outerLoop,outerLoop,4.2,'x');road(-105,12,4.2,24+4.2,'z');road(-104,89.5,4.2,23+4.2,'z');road(-52,101,104+4.2,4.2,'x');road(outerLoop/2,-outerLoop,outerLoop,4.2,'x');road(-105,-52.5,4.2,105,'z');road(-52.5,-105,105+4.2,4.2,'x');
 const originalRoadCount=roads.length;
 road(67.32,-44.64,45.36,4.2,'x');
 // Link the plaza gate to both east circuits; connect the south and east edges, outside the building footprint.
 road((loop+outerLoop)/2,39.8,outerLoop-loop,4.2,'x');road(65,41.4,4.2,3.2,'z');road(65,88.5,4.2,3,'z');road(88.5,65,3,4.2,'x');
 return {limit,loop,outerLoop,oldLimit,roads,originalRoadCount,plots,lake,lakeClear:(x,z)=>lakeClear(x,z,1),heightAt:meadowSurfaceHeight,spawn:{x:0,z:limit-2,heading:Math.PI}};
}
export function buildMeadowPreview(T,{compact=false}={}){
 const layout=meadowPreviewLayout(),root=new T.Group(),outer=new T.Group(),obstacles=[],benchTargets=[],benches=[];
 root.name='Meadow park';outer.name='Meadow preview districts';
 const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.85,...extra});
 const grass=mat(0xffffff,{vertexColors:true}),sand=mat(0xe1cda3),edge=mat(0xbba77d),wood=mat(0xa47748),lightWood=mat(0xd2a778),bark=mat(0x88603d),white=mat(0xffffff),stone=mat(0xb0b7a2),green=mat(0x80af60),cream=mat(0xf6e4b9),roof=mat(0x98704e);
 const box=new T.BoxGeometry(1,1,1),ball=new T.SphereGeometry(1,16,12),cyl=new T.CylinderGeometry(1,1,1,20),dummy=new T.Object3D();
 function mesh(g,m,x,y,z,sx=1,sy=1,sz=1,parent=outer,shadow=true){const o=new T.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=shadow;o.receiveShadow=true;parent.add(o);return o;}
 function flat(g,m,x,z,y,sx=1,sy=1,parent=outer){const o=mesh(g,m,x,y,z,sx,sy,1,parent,false);o.rotation.x=-Math.PI/2;return o;}
 function batch(g,m,items,shadow=false,parent=outer){if(!items.length)return;const b=new T.InstancedMesh(g,m,items.length);b.castShadow=shadow;b.receiveShadow=true;items.forEach(([x,y,z,sx,sy,sz,ry=0,color],i)=>{dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.rotation.set(0,ry,0);dummy.updateMatrix();b.setMatrixAt(i,dummy.matrix);if(color!==undefined)b.setColorAt(i,new T.Color(color));});b.instanceMatrix.needsUpdate=true;b.computeBoundingSphere();parent.add(b);return b;}
 function block(x,z,r,h=2,cameraSpheres){obstacles.push({x,z,r,h,...(cameraSpheres?{cameraSpheres}:{})});}
 const terrain=new T.PlaneGeometry(340,340,100,100),p=terrain.attributes.position,uv=terrain.attributes.uv,colors=[],axis=meadowGroundAxis(),indices=[];
 const darkGrass=new T.Color(0x87b865),lightGrass=new T.Color(0xb9d78b),shade=new T.Color();
 for(let row=0;row<=100;row++)for(let col=0;col<=100;col++){const i=row*101+col,x=axis[col],z=axis[row];p.setXYZ(i,x,-z,0);uv.setXY(i,(x+170)/340,(170-z)/340);shade.copy(darkGrass).lerp(lightGrass,meadowGroundColor(x,z));colors.push(shade.r,shade.g,shade.b);}
 for(let row=0;row<100;row++)for(let col=0;col<100;col++){if((axis[col]>=-107&&axis[col+1]<=-7&&axis[row]>=-107&&axis[row+1]<=-7)||(axis[col]>=-94&&axis[col+1]<=-4&&axis[row]>=26&&axis[row+1]<=94))continue;const a=row*101+col,b=a+101;indices.push(a,b,a+1,b,b+1,a+1);}
 terrain.setIndex(indices);terrain.computeVertexNormals();terrain.setAttribute('color',new T.Float32BufferAttribute(colors,3));flat(terrain,grass,0,0,0,1,1,root);
 // A local smooth heightfield keeps the large surrounding plane unchanged.
 const hillSegments=compact?120:160,hg=new T.PlaneGeometry(100,100,hillSegments,hillSegments),hp=hg.attributes.position,hu=hg.attributes.uv,hc=[];
 for(let i=0;i<hp.count;i++){const x=-57+hp.getX(i),z=-57-hp.getY(i),h=hillHeight(x,z);hp.setZ(i,h);hu.setXY(i,(x+170)/340,(170-z)/340);shade.copy(darkGrass).lerp(lightGrass,meadowGroundColor(x,z));hc.push(shade.r,shade.g,shade.b);}
 hg.setAttribute('color',new T.Float32BufferAttribute(hc,3));hg.computeVertexNormals();
 const hill=flat(hg,grass,-57,-57,0,1,1,root);hill.name='Walkable windmill hill';
 // Separate the nonwalkable lake basin from the walkable hill heightfield.
 const lb=layout.lake.bounds,lw=lb.maxX-lb.minX,ld=lb.maxZ-lb.minZ,lx=(lb.minX+lb.maxX)/2,lz=(lb.minZ+lb.maxZ)/2;
 const basinGeo=new T.PlaneGeometry(lw,ld,compact?72:110,compact?54:84),bp=basinGeo.attributes.position,bu=basinGeo.attributes.uv,bc=[];
 const bedColor=new T.Color(0xb4a582);
 for(let i=0;i<bp.count;i++){const x=lx+bp.getX(i),z=lz-bp.getY(i),y=lakeBedHeight(x,z,layout.lake);bp.setZ(i,y);bu.setXY(i,(x+170)/340,(170-z)/340);shade.copy(darkGrass).lerp(lightGrass,meadowGroundColor(x,z)).lerp(bedColor,Math.min(1,-y/.8));bc.push(shade.r,shade.g,shade.b);}
 basinGeo.setAttribute('color',new T.Float32BufferAttribute(bc,3));basinGeo.computeVertexNormals();const basin=flat(basinGeo,grass,lx,lz,0,1,1,root);basin.name='Recessed lake basin';
 function roadSurface(w,d,m,x,z,y){const near=Math.abs(x+57)<=w/2+50&&Math.abs(z+57)<=d/2+50;const step=compact?.9:.65;const g=new T.PlaneGeometry(w,d,near?Math.max(1,Math.ceil(w/step)):1,near?Math.max(1,Math.ceil(d/step)):1);if(near){const p=g.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,hillHeight(x+p.getX(i),z-p.getY(i)));g.computeVertexNormals();}return flat(g,m,x,z,y+.003);}
 // Sample the same road footprint and elevation used by the visible surface.
 function walkSurfaceHeight(x,z){
  let y=meadowSurfaceHeight(x,z);
  for(const [i,r] of layout.roads.entries()){
   const dx=Math.abs(x-r.x),dz=Math.abs(z-r.z);
   if(dx>r.w/2+.21||dz>r.d/2+.21)continue;
   const offset=(dx<=r.w/2&&dz<=r.d/2?.018:.009)+i*.0001;
   y=Math.max(y,hillHeight(x,z)+offset);
  }
  return y;
 }
 layout.heightAt=walkSurfaceHeight;
 for(const [i,r] of layout.roads.entries()){roadSurface(r.w+.42,r.d+.42,edge,r.x,r.z,.006+i*.0001);roadSurface(r.w,r.d,sand,r.x,r.z,.015+i*.0001);}
 flat(new T.CircleGeometry(9.65,64),edge,0,0,.024);flat(new T.CircleGeometry(9.35,64),sand,0,0,.027);
 flat(new T.CircleGeometry(3,40),green,0,0,.034);
 const originalTree=new T.Group();originalTree.name='기본 중앙나무';outer.add(originalTree);
 mesh(new T.CylinderGeometry(.65,1.1,5.7,12),bark,0,2.85,0,1,1,1,originalTree);
 const crown=[[0,6.5,0,3.4,3,3.2],[-2.1,5.4,.4,2.3,2.4,2.4],[2.1,5.5,-.4,2.4,2.4,2.3],[.5,8,-.3,2.3,2.1,2.3]];
 batch(ball,white,crown.map((c,i)=>[...c,0,[0x659e4e,0x83b864,0x76ac56,0x9ac772][i]]),true,originalTree);
 block(0,0,1.3,10,crown.map(([x,y,z,sx,sy,sz])=>({x,y,z,r:Math.max(sx,sy,sz)})).concat([{x:0,y:2,z:0,r:1}]));
 const centralTree=createCentralTreeSelector(T,outer,originalTree,{compact,obstacle:obstacles[obstacles.length-1]});
 function bench(id,x,z,yaw){
  const group=new T.Group();group.position.set(x,0,z);group.rotation.y=yaw;group.scale.x=1.5;outer.add(group);group.name='Bench '+id;
  const part=(m,x,y,z,sx,sy,sz)=>mesh(box,m,x,y,z,sx,sy,sz,group);
  for(let i=0;i<4;i++)part(i%2?lightWood:wood,0,.8,-.39+i*.26,3.35,.14,.235);
  for(let i=0;i<3;i++)part(lightWood,0,1.13+i*.23,-.53,3.35,.19,.12);
  for(const dx of [-1.35,1.35]){part(bark,dx,.4,-.3,.16,.8,.16);part(bark,dx,.4,.3,.16,.8,.16);part(bark,dx,1.16,-.55,.15,1.2,.15);}
  const pick=mesh(box,new T.MeshBasicMaterial({visible:false}),0,.92,0,3.6,1.85,1.28,group,false);pick.userData.benchId=id;benchTargets.push(pick);
  benches.push({id,x,z,yaw,seatY:.87,seatHalf:2.175,seatSlots:[-1.8,-.9,0,.9,1.8],front:{x:x+Math.sin(yaw)*1.65,z:z+Math.cos(yaw)*1.65}});
  for(const d of [-2,-1,0,1,2]){const xx=x+Math.cos(yaw)*d,zz=z-Math.sin(yaw)*d;obstacles.push({x:xx,z:zz,r:.67,h:1.65,benchId:id,cameraSpheres:[{x:xx,y:.8,z:zz,r:.75}]});}
 }
 for(const [id,x,z,yaw] of [...centralGardenBenchLayout(),['picnic-one',-26.5,12,0],['picnic-two',-31.5,17,Math.PI/2]])bench(id,x,z,yaw);
 const lakeArea=buildLakeStage1(T,{compact,customWater:true,customBridge:true});outer.add(lakeArea.root);obstacles.push(...lakeArea.obstacles);const waterfall=buildWaterfall(T,{spec:lakeArea.spec,containsWater:(x,z)=>lakeNorm(x,z,lakeArea.spec)<.99,compact});outer.add(waterfall.root);const lakeWater=buildLakeWater(T,{spec:lakeArea.spec,point:lakePoint,impact:waterfall.impact,basin,compact});outer.add(lakeWater.root);const bridge=buildLakeBridge(T,{spec:lakeArea.spec,compact});outer.add(bridge.root);obstacles.push(...bridge.obstacles);
 const lakeNature=buildLakeNature(T,{spec:lakeArea.spec,norm:lakeNorm,point:lakePoint,bed:lakeBedHeight,paths:bridge.paths,pathDistance:lakePathDistance,roads:layout.roads,obstacles,compact,groundMaterial:grass});outer.add(lakeNature.root);obstacles.push(...lakeNature.obstacles);benches.push(...lakeNature.benches);benchTargets.push(...lakeNature.benchTargets);
 // Stage 2: the permanent Dutch windmill sits on the unchanged summit heightfield.
 const wx=-57,wz=-57,wy=hillHeight(wx,wz),mill=buildDutchWindmill(T,{x:wx,y:wy,z:wz,compact});
 outer.add(mill.root);obstacles.push(...mill.obstacles);
 const garden=buildTulipGarden(T,{heightAt:hillHeight,roads:layout.roads,compact});outer.add(garden.root);const view=buildSummitView(T,{heightAt:hillHeight,flowers:garden.flowers,compact});outer.add(view.root);benches.push(...view.benches);benchTargets.push(...view.benchTargets);obstacles.push(...view.obstacles);layout.gardenClear=(x,z)=>garden.clearGrass(x,z)||view.clearGrass(x,z)||lakeArea.clearGrass(x,z)||bridge.clearGrass(x,z)||lakeNature.clearGrass(x,z);let gardenTime=0,bedLinked=false;
 // Preserve the picnic clearing; the closed placeholder shop is replaced by WITH SQUARE.
 flat(new T.PlaneGeometry(5.5,3.7),mat(0xf4c8b3),-26.5,17,.035);
 const stripes=[];for(let i=0;i<6;i++)stripes.push([-29+i, .04,17,.19,.008,3.65,0]);batch(box,cream,stripes);
 mesh(box,wood,-25,.28,17,.9,.55,.65);block(-25,17,.55,.55,[]);
 let seed=3127;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const oldBanks=lakeBanks(layout.lake.bridgeZ,layout.lake),oldWest=oldBanks.west-1.1,oldEast=oldBanks.east+1.1;
 const treeRoads=layout.roads.slice(0,layout.originalRoadCount).map(r=>r.z===layout.lake.bridgeZ&&r.axis==='x'?(r.x< -49?{...r,x:(-104+oldWest)/2,w:oldWest+104}:{...r,x:oldEast/2,w:-oldEast}):r);
 // Keep the original random sampling outside the retired grove stable.
 const treePlots=layout.plots.map(p=>p.id==='east-north'?{...p,x:14,z:-14,half:7}:p);
 const oldHouseRoad={x:14,z:-5.3,w:2.8,d:10.6,axis:'z'};
 const samplingRoads=treeRoads.filter(p=>!(p.x===67.32&&p.z===-44.64)).map(p=>p.x===69&&p.z===-52.32?oldHouseRoad:p);
 const open=(x,z)=>!lakeClear(x,z,3)&&!samplingRoads.some(p=>Math.abs(x-p.x)<p.w/2+2&&Math.abs(z-p.z)<p.d/2+2)&&!treePlots.some(p=>p.id!=='lake-reserve'&&p.id!=='with-square'&&Math.abs(x-p.x)<p.half+1.8&&Math.abs(z-p.z)<p.half+1.8);
 const plaza=MEADOW_SQUARE_SPEC;const newClear=(x,z)=>Math.abs(x-plaza.x)<plaza.half+2&&Math.abs(z-plaza.z)<plaza.half+2||layout.roads.slice(layout.originalRoadCount).some(p=>Math.abs(x-p.x)<p.w/2+2&&Math.abs(z-p.z)<p.d/2+2);
 const trunks=[],crowns=[];
 for(let x=-layout.limit+6;x<=layout.limit-6;x+=7.5)for(let z=-layout.limit+6;z<=layout.limit-6;z+=7.5){const xx=x+(rand()-.5)*2,zz=z+(rand()-.5)*2;if(!open(xx,zz)||rand()>(xx>0&&zz<0?.9:.24))continue;const h=3.4+rand()*2;if(xx>=36&&zz<=-36)continue;if(lakePathDistance(xx,zz,bridge.paths)<=3.5||bridge.clearGrass(xx,zz)||lakeNature.clearTrees(xx,zz)||newClear(xx,zz))continue;trunks.push([xx,h*.43,zz,.24,h*.86,.24,0]);for(let j=0;j<3;j++)crowns.push([xx+(j-1)*.65,h*(j===1?.9:.74),zz,1.25,1.45,1.25,0,[0x699d52,0x8cbb66,0x78ad58][j]]);block(xx,zz,.66,h);}
 batch(cyl,bark,trunks,true);batch(ball,white,crowns,true);
 const stems=[],petals=[],centers=[];for(let i=0;i<300;i++){const x=30+(rand()-.5)*16,z=15+(rand()-.5)*16,h=.25+rand()*.25,c=[0xffc8d8,0xffedb4,0xf5f3e6,0xc6b1e6][i%4];stems.push([x,h/2,z,.022,h,.022,0]);centers.push([x,h,z,.07,.05,.07,0]);for(let j=0;j<5;j++){const a=j*Math.PI*2/5;petals.push([x+Math.cos(a)*.09,h,z+Math.sin(a)*.09,.08,.045,.08,0,c]);}}
 batch(cyl,green,stems);batch(ball,white,petals);batch(ball,mat(0xe9b743),centers);
 return {root,centralTree,obstacles:obstacles.filter(o=>!o.waterBoundary),lakeBoundary:createLakeBoundary(meadowLakeSpec),benches,benchTargets,heightAt:walkSurfaceHeight,hillCameraLimit,hillAirOffset,hillMesh:hill,terrainSurfaces:[hill,bridge.surface],limit:layout.limit,spawn:layout.spawn,expansion:{root:outer,obstacles:[],layout,update(camera,focus,sun){if(!bedLinked&&grass.map){lakeWater.bed.map=grass.map;lakeWater.bed.bumpMap=grass.bumpMap;lakeWater.bed.bumpScale=grass.bumpScale;lakeWater.bed.needsUpdate=true;bedLinked=true;}centralTree.update(camera);garden.update(camera,gardenTime);view.update(camera,gardenTime);waterfall.update(camera,gardenTime);lakeWater.update(camera,gardenTime);lakeNature.update(camera,gardenTime,lakeWater.water.material.uniforms.lakeClock.value,focus,sun);}},update(t){mill.update(t);gardenTime=t;}};
}

/** WITH central garden concept variants, admin only. The original stays default.
 * Pink cherry blossom, red maple, golden ginkgo from the approved concept sheet. */
// Four tangent benches close to the central lawn; their +Z front faces radially outward.
export function centralGardenBenchLayout(){
 const d=2.7;
 return [['west-north',-d,-d,-3*Math.PI/4],['east-north',d,-d,3*Math.PI/4],['west-south',-d,d,-Math.PI/4],['east-south',d,d,Math.PI/4]];
}
export const CHERRY_CANOPY_WIDTH_SCALE=1.30;
export const CENTRAL_TREE_VARIANTS=Object.freeze([
 {id:'original',name:'기본 나무'},
 {id:'cherry',name:'벚나무',seed:261,spread:4.45,height:9.8,wood:0x775047,leaf:[0xffa8c8,0xffc9df,0xffe3ed,0xe980ad]},
 {id:'maple',name:'단풍나무',seed:372,spread:4.15,height:10.4,wood:0x785039,leaf:[0xa82422,0xd94b24,0xf47e27,0xe23c22,0xffb141]},
 {id:'ginkgo',name:'은행나무',seed:483,spread:3.65,height:11.4,wood:0x867451,leaf:[0xd49b16,0xf0c62c,0xffdc51,0xeeb333]}
].map(Object.freeze));
export function centralTreePlan(id,compact=false){
 const s=CENTRAL_TREE_VARIANTS.find(v=>v.id===id&&v.id!=='original');if(!s)return null;
 let seed=s.seed;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const branches=[],clusters=[],foliage=[];
 const branch=(points,radii)=>branches.push({points,radii});
 branch([[0,.04,0],[-.18,2.1,.05],[.13,4.2,-.06],[.05,6.2,.10],[.08,s.height*.83,0]],[.96,.78,.58,.32,.09]);
 for(let i=0;i<7;i++){const a=i*2*Math.PI/7+.18;branch([[1.15*Math.cos(a),.08,1.15*Math.sin(a)],[.72*Math.cos(a),.32,.72*Math.sin(a)],[.26*Math.cos(a),1.06,.26*Math.sin(a)]],[.11,.30,.40]);}
 // A broad blossom canopy with a continuous lower skirt, not exposed scaffold limbs.
 if(id==='cherry'){
  const TAU=Math.PI*2,ring=(a,r,y)=>[Math.cos(a)*r,y,Math.sin(a)*r],mix=(p,q,t)=>p.map((v,i)=>v+(q[i]-v)*t);
  const cluster=(p,r,vertical=.78,density=1)=>clusters.push({x:p[0],y:p[1],z:p[2],r,vertical,density});
  // Four short primary limbs stay inside the dense canopy. The secondary limbs
  // start partway along them, never as a bundle at the trunk.
  for(let i=0;i<4;i++){
   const a=i*TAU/4+.23+(rand()-.5)*.18;
   const base=[0,3.20+i*.15,0],shoulder=ring(a-.06,1.38,4.02+i*.09),fork=ring(a+.04,2.70,5.00+rand()*.22),tip=ring(a,4.05,6.10+rand()*.25);
   branch([base,shoulder,fork,tip],[.275,.19,.10,.022]);
   for(let j=0;j<4;j++){
    const ang=a+(j-1.5)*.39,parent=mix(shoulder,fork,.68+j*.08),joint=ring(ang,4.25,5.50+rand()*.35),outer=ring(ang,5.90+rand()*.29,6.42+rand()*.30);
    branch([parent,joint,outer],[.060,.033,.008]);
    cluster(outer,1.34,.86,.90);
    const upper=ring(ang,4.25+rand()*.34,7.65+rand()*.50);
    branch([joint,mix(joint,upper,.56),upper],[.029,.017,.006]);cluster(upper,1.38,.76,.90);
    // Hanging flower shoots are visibly finer than the structural branches.
    const low=ring(ang+.10,4.9+rand()*.55,4.74+rand()*.40);
    branch([mix(joint,outer,.50),low],[.015,.004]);cluster(low,1.20,.78,1.12);
   }
   const inner=ring(a,2.10,8.75+rand()*.30),top=ring(a+.18,1.80,9.55+rand()*.22);
   branch([fork,ring(a,2.55,6.8),inner,top],[.045,.025,.014,.005]);
   cluster(inner,1.47,.83,.85);cluster(top,1.20,.75,.85);
  }
  // Fill the ENTIRE lower silhouette in every viewing direction, including the
  // center and the gaps between limbs. These are blossom placement volumes,
  // never opaque spheres. Their irregular overlap creates a scalloped edge.
  for(let layer=0;layer<3;layer++){
   const n=[9,14,18][layer],radius=[1.85,3.90,5.95][layer],height=[4.65,4.86,5.25][layer];
   for(let i=0;i<n;i++){
    const a=(i+.37*(layer+1))*TAU/n+(rand()-.5)*.09;
    const p=ring(a,radius+(rand()-.5)*.36,height+(rand()-.5)*.50);
    cluster(p,[1.18,1.25,1.22][layer]+rand()*.12,.78,1.12);
   }
  }
  // Middle-to-upper transition prevents a flat cap above the new lower skirt.
  for(let i=0;i<12;i++){
   const a=(i+.2)*TAU/12,r=3.25+rand()*.48;
   cluster(ring(a,r,6.88+rand()*.48),1.36,.83,.95);
  }
  cluster([0,5.25,0],1.32,.78,1.10);
  cluster([0,7.08,0],1.58,.86,.95);
  cluster([0,8.65,0],1.46,.80,.90);
  cluster([0,10.12,0],1.29,.78,.90);
 }else{
  const maple=id==='maple',tau=Math.PI*2;
  const ring=(a,r,y)=>[Math.cos(a)*r,y,Math.sin(a)*r],mix=(p,q,t)=>p.map((v,i)=>v+(q[i]-v)*t);
  const cluster=(p,r,vertical,density=1)=>clusters.push({x:p[0],y:p[1],z:p[2],r,vertical,density});
  const main=[],count=maple?5:7;
  // Spreading maple scaffolds and ascending staggered ginkgo limbs.
  for(let i=0;i<count;i++){
   const a=i*2.399963+.25,level=i/(count-1),baseY=maple?3.3+level*.65:3.6+level*4.25;
   const reach=maple?4.65+rand()*.5:4.05*(1-.45*level)+rand()*.25,topY=maple?6.4+level*.8:baseY+2.05;
   const base=[0,baseY,0],shoulder=ring(a,reach*.31,baseY+.7),fork=ring(a+.09,reach*.67,topY-.65),tip=ring(a,reach,topY);
   branch([base,shoulder,fork,tip],[maple?.225:.17,.105,.052,.010]);main.push({shoulder,fork,tip});
   cluster(tip,maple?1.45:1.18,maple?.76:1.12);
   for(let j=0;j<4;j++){
    const b=a+(j-1.5)*.33,parent=mix(shoulder,fork,.65+j*.09),rr=reach*(.83+rand()*.28);
    const end=ring(b,rr,Math.max(maple?4.8:5.0,topY+(.4+rand()*.7)*(j%2?1:-1)));
    branch([parent,mix(parent,end,.58),end],[.043,.021,.005]);cluster(end,maple?1.18:1.02,maple?.80:1.05);
    const low=ring(b+.12,rr*.86,Math.max(maple?4.25:4.85,end[1]-.8));
    branch([mix(parent,end,.78),low],[.019,.005]);cluster(low,maple?1.04:.88,maple?.83:1.02,.95);
   }
  }
  // Irregular overlapping leaf sprays, with no opaque sphere cores.
  const tiers=maple?[
    [4.75,1.5,7,1.14,.72],[4.95,3.05,12,1.24,.75],[5.20,4.75,17,1.30,.78],
    [6.45,5.25,18,1.38,.85],[7.65,4.15,14,1.40,.87],[8.65,2.40,9,1.35,.93],
    [9.35,0,1,1.35,.94],[6.15,0,1,1.55,.91],[7.95,0,1,1.62,.91]
   ]:[
    [4.95,1.50,8,1.10,1.04],[5.20,2.65,11,1.08,1.02],[5.95,3.55,14,1.15,1.12],
    [7.05,3.80,14,1.17,1.16],[8.20,3.15,12,1.16,1.14],[9.50,2.25,10,1.07,1.15],
    [10.65,1.25,7,1.00,1.15],[11.4,0,1,.95,1.12],[6.25,0,1,1.40,1.05],[8.55,0,1,1.35,1.12]
   ];
  for(const [y,rr,n,rad,vertical] of tiers)for(let i=0;i<n;i++){
   const a=i*tau/n+y*.31+(rand()-.5)*.14,p=ring(a,Math.max(0,rr+(rand()-.5)*.28),y+(rand()-.5)*.38);
   let nearest=[0,Math.min(y-.65,s.height*.83),0],best=Math.hypot(p[0],p[1]-nearest[1],p[2]);
   for(const limb of main)for(const q of [limb.shoulder,limb.fork,limb.tip]){const d=Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2]);if(d<best){best=d;nearest=q;}}
   if(best>.12)branch([nearest,mix(nearest,p,.63),p],[.024,.013,.004]);
   cluster(p,rad*(.94+rand()*.12),vertical,y<6.5?1.18:1.06);
  }
 }
 for(const p of clusters)for(let j=0;j<(id==='cherry'?Math.round((compact?57:94)*(p.density||1)*1.48):Math.round((compact?74:119)*(p.density||1)));j++){
  const a=rand()*Math.PI*2,u=rand()*2-1,r=Math.cbrt(rand())*p.r,k=Math.sqrt(1-u*u);
  foliage.push({x:p.x+r*k*Math.cos(a),y:p.y+r*u*(p.vertical||.71),z:p.z+r*k*Math.sin(a),size:(id==='cherry'?.35:id==='maple'?.37:.35)*(.72+rand()*.68),rx:rand()*Math.PI,ry:rand()*Math.PI*2,rz:rand()*Math.PI,color:s.leaf[Math.floor(rand()*s.leaf.length)]});
 }
 // Stretch only the flowering crown and attached limbs horizontally. Keep root,
 // trunk, flower height and individual petal proportions intact.
 {
  const k=id==='cherry'?CHERRY_CANOPY_WIDTH_SCALE:1.30;
  for(const b of branches.slice(8))for(const v of b.points){v[0]*=k;v[2]*=k;}
  for(const p of clusters){p.x*=k;p.z*=k;p.horizontal=k;}
  for(const f of foliage){f.x*=k;f.z*=k;}
 }
 return {spec:s,branches,clusters,foliage};
}
export function buildCentralTreeVariant(T,id,{compact=false}={}){
 const p=centralTreePlan(id,compact);if(!p)throw Error('Unknown central tree '+id);
 const root=new T.Group();root.name=p.spec.name+' · central garden';const sides=compact?8:12;
 const barkPos=[],barkColors=[],barkIndex=[];
 for(const b of p.branches){
  const curve=new T.CatmullRomCurve3(b.points.map(v=>new T.Vector3(...v))),steps=compact?8:13,base=barkPos.length/3,frames=curve.computeFrenetFrames(steps,false);
  for(let j=0;j<=steps;j++){
   const u=j/steps,q=curve.getPointAt(u),k=u*(b.radii.length-1),i=Math.min(b.radii.length-2,Math.floor(k)),radius=b.radii[i]+(b.radii[i+1]-b.radii[i])*(k-i);
   for(let n=0;n<sides;n++){
    const a=n*2*Math.PI/sides,r=radius*(1+.11*Math.sin(a*5+j*.48)+.055*Math.cos(a*3-j*.9)),x=q.clone().addScaledVector(frames.normals[j],Math.cos(a)*r).addScaledVector(frames.binormals[j],Math.sin(a)*r);
    barkPos.push(x.x,x.y,x.z);const f=.73+.24*(.5+.5*Math.sin(a*5+j*.37)),color=new T.Color(p.spec.wood).multiplyScalar(f);barkColors.push(color.r,color.g,color.b);
    if(j<steps){const v=base+j*sides+n,w=base+j*sides+(n+1)%sides;barkIndex.push(v,w,w+sides,v,w+sides,v+sides);}
   }
  }
 }
 const bg=new T.BufferGeometry();bg.setAttribute('position',new T.Float32BufferAttribute(barkPos,3));bg.setAttribute('color',new T.Float32BufferAttribute(barkColors,3));bg.setIndex(barkIndex);bg.computeVertexNormals();
 const trunk=new T.Mesh(bg,new T.MeshStandardMaterial({vertexColors:true,roughness:.94,side:T.DoubleSide}));trunk.castShadow=true;trunk.receiveShadow=true;root.add(trunk);
 const shape=new T.Shape();
 if(id==='cherry'){const n=compact?20:30;for(let i=0;i<=n;i++){const a=i*Math.PI*2/n,r=.72+.25*Math.cos(5*a),x=Math.cos(a)*r,y=Math.sin(a)*r;i?shape.lineTo(x,y):shape.moveTo(x,y);}}
 else if(id==='maple'){[[0,-.85],[-.18,-.4],[-.78,-.48],[-.58,-.06],[-1,.26],[-.42,.32],[-.5,.76],[-.14,.53],[0,1],[.14,.53],[.5,.76],[.42,.32],[1,.26],[.58,-.06],[.78,-.48],[.18,-.4]].forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));}
 else{shape.moveTo(0,-.82);shape.quadraticCurveTo(-1.06,-.04,-.91,.48);shape.quadraticCurveTo(-.65,1.05,-.08,.83);shape.lineTo(0,.68);shape.lineTo(.08,.83);shape.quadraticCurveTo(.65,1.05,.91,.48);shape.quadraticCurveTo(1.06,-.04,0,-.82);}
 shape.closePath();const geo=new T.ShapeGeometry(shape,compact?5:9),mat=new T.MeshStandardMaterial({color:0xffffff,roughness:.82,side:T.DoubleSide}),leaves=new T.InstancedMesh(geo,mat,p.foliage.length),dummy=new T.Object3D();
 for(const [i,l] of p.foliage.entries()){dummy.position.set(l.x,l.y,l.z);dummy.rotation.set(l.rx,l.ry,l.rz);dummy.scale.setScalar(l.size);dummy.updateMatrix();leaves.setMatrixAt(i,dummy.matrix);leaves.setColorAt(i,new T.Color(l.color));}
 leaves.instanceMatrix.needsUpdate=true;leaves.instanceColor.needsUpdate=true;leaves.computeBoundingSphere();leaves.castShadow=true;leaves.receiveShadow=true;root.add(leaves);
 // Keep every blossom instance, transform, color and size. Reduce only the outline samples of distant petals.
 if(id==='cherry'){
  const distantShape=new T.Shape(),n=20;for(let i=0;i<=n;i++){const a=i*Math.PI*2/n,r=.72+.25*Math.cos(5*a),x=Math.cos(a)*r,y=Math.sin(a)*r;i?distantShape.lineTo(x,y):distantShape.moveTo(x,y);}distantShape.closePath();
  const distantGeo=compact?geo:new T.ShapeGeometry(distantShape,5);let far=false;
  root.userData.updateAppearanceLod=camera=>{const zoom=Math.tan((camera.fov||54)*Math.PI/360)/Math.tan(54*Math.PI/360),d=Math.hypot(camera.position.x,camera.position.y-7,camera.position.z)*zoom,next=d>(far?42:48);if(next!==far){far=next;leaves.geometry=far?distantGeo:geo;}};
 }
 // No opaque sphere cores: individual blossoms and leaf silhouettes form the entire crown.
 return root;
}
export function createCentralTreeSelector(T,parent,original,{compact=false,obstacle=null}={}){
 const models=new Map([['original',original]]),originalSpheres=obstacle?.cameraSpheres,originalH=obstacle?.h,originalRadius=obstacle?.cameraRadius,originalEllipsoids=obstacle?.cameraEllipsoids;let current='original';
 function select(id){if(!CENTRAL_TREE_VARIANTS.some(v=>v.id===id))return false;if(id===current)return true;
  if(!models.has(id)){const m=buildCentralTreeVariant(T,id,{compact});m.visible=false;parent.add(m);models.set(id,m);}
  models.get(current).visible=false;models.get(id).visible=true;current=id;
  if(obstacle){const p=centralTreePlan(id,compact);const trunk=Array.from({length:6},(_,i)=>({x:0,y:.5+i*.85,z:0,r:Math.max(.35,1-i*.12)}));obstacle.h=p?Math.max(...p.foliage.map(f=>f.y+f.size)):originalH;obstacle.cameraSpheres=p?trunk:originalSpheres;obstacle.cameraEllipsoids=p?p.clusters.map(q=>({x:q.x,y:q.y,z:q.z,rx:q.r*(q.horizontal||1)+.35,ry:q.r*(q.vertical||.71)+.35})):originalEllipsoids;obstacle.cameraRadius=p?Math.max(...p.clusters.map(q=>Math.hypot(q.x,q.z)+q.r*(q.horizontal||1)+.35)):originalRadius;}
  return true;
 }
 return {options:CENTRAL_TREE_VARIANTS.map(({id,name})=>({id,name})),select,update(camera){models.get(current)?.userData.updateAppearanceLod?.(camera);},get current(){return current;}};
}
