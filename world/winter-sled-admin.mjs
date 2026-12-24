import {SLED_COIN_COUNT,SLED_RAW_REWARD_CAP,SLED_PAYOUT_RATE,assignSledValues} from './winter-sled-values.mjs?v=2';
export const SLED_SECONDS=30,SLED_COIN_CAP=SLED_COIN_COUNT,SLED_MOUND_COUNT=15;
export const SLED_FAST_COURSE_RATE=6,SLED_FAST_STEER_COURSE=.8;
export const SLED_FAST_SECONDS=SLED_SECONDS/SLED_FAST_COURSE_RATE;
import {SLED_STATION,SLED_PLATFORM,SLED_TERRACE,sledCabinClearance,sledBoardPoint,canSledSummitWalk} from './winter-sled-layout.mjs?v=3-gondola2';
export {SLED_STATION,sledBoardPoint,canSledSummitWalk,sledCabinClearance};
const lanes=[-.62,0,.62];
export function newSledRun(id,{fast=false,values=false}={}){
 let seed=[...id].reduce((a,b)=>(Math.imul(a,33)+b.charCodeAt(0))|0,5381);
 const pick=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>16)%3;};
 // Four staggered coins per segment; alternate lanes instead of stacking coins.
 const objects=[],rows=[];let previousLane=-1;
 for(let section=0;section<SLED_MOUND_COUNT;section++){
  const side=pick()%2===0?0:2,pair=!fast&&section%5===4?[0,2]:[1,side],first=pair[pick()%2],a=fast&&previousLane>=0?(previousLane===1?side:1):first===previousLane?pair.find(v=>v!==first):first,b=pair.find(v=>v!==a);
  for(let j=0;j<4;j++){
   const lane=j%2===0?a:b;rows.push({lane,mound:j===1?3-a-b:null});
   previousLane=lane;
  }
 }
 // Across-lane jumps get more time, so collecting every coin remains physically possible.
 // Fast mode alternates the center and a side instead of forcing an impossible
 // instantaneous opposite-lane jump. Allocate the 27 logical seconds using
 // reachable contact points inside the original 1-coin hit region; all values
 // can then be reached without changing actual steering speed or ride time.
 const aim=rows.map((r,i)=>{const x=lanes[r.lane];return x?x-Math.sign(x)*.215:.215*Math.sign((lanes[rows[i-1]?.lane]||0)+(lanes[rows[i+1]?.lane]||0));});
 const gaps=rows.slice(1).map((r,i)=>fast?Math.max(.24,Math.abs(aim[i+1]-aim[i])/SLED_FAST_STEER_COURSE+.04):Math.abs(r.lane-rows[i].lane)===2?.72:.40),scale=27/gaps.reduce((a,b)=>a+b,0);let at=1.8;
 rows.forEach((r,i)=>{if(i)at+=scale*gaps[i-1];objects.push({at,x:lanes[r.lane],coin:true,value:1});if(!fast&&r.mound!==null)objects.push({at,x:lanes[r.mound],coin:false});});
 if(values)assignSledValues(objects.filter(o=>o.coin),()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296;});
 return {id,t:0,x:0,coins:0,reward:0,hits:0,stun:0,done:false,objects,fast,values};
}
// Special coins are visibly larger than the 1-coin disk. Match their
// pickup region to the sled body rather than testing one center-line instant.
// 0.38 * 3.25m ~= 0.65m sled half-width + 0.594m special coin radius.
// The along-trail sweep allows contact during the same visible overlap.
export const SLED_SPECIAL_PICKUP_X=.38,SLED_SPECIAL_PICKUP_TIME=.34;
function specialPickup(o,prior,t,priorX,x){
 if(o.hit||t<o.at-SLED_SPECIAL_PICKUP_TIME||prior>o.at+SLED_SPECIAL_PICKUP_TIME)return false;
 const ax=(prior-o.at)/SLED_SPECIAL_PICKUP_TIME,ay=(priorX-o.x)/SLED_SPECIAL_PICKUP_X;
 const bx=(t-o.at)/SLED_SPECIAL_PICKUP_TIME,by=(x-o.x)/SLED_SPECIAL_PICKUP_X;
 const dx=bx-ax,dy=by-ay,den=dx*dx+dy*dy;
 const u=den?Math.max(0,Math.min(1,-(ax*dx+ay*dy)/den)):0;
 return (ax+u*dx)**2+(ay+u*dy)**2<=1;
}
export function stepSled(s,dt,steer){
 if(s.done||!Number.isFinite(dt)||dt<=0)return;
 const prior=s.t,priorX=s.x;s.t=Math.min(SLED_SECONDS,s.t+dt*(s.fast?SLED_FAST_COURSE_RATE:1));s.stun=Math.max(0,s.stun-dt);
 s.x=Math.max(-1,Math.min(1,s.x+Math.sign(steer)*(s.fast?SLED_FAST_STEER_COURSE:s.stun?.65:1.55)*(s.t-prior)));
 for(const o of s.objects)if(!o.hit&&(s.fast&&o.coin&&o.value>1?specialPickup(o,prior,s.t,priorX,s.x):prior<o.at&&s.t>=o.at&&Math.abs((s.fast?priorX+(s.x-priorX)*(o.at-prior)/(s.t-prior):s.x)-o.x)<(o.coin?.23:.28))){
  o.hit=true;if(o.coin){s.coins++;s.reward+=(o.value??1);}else{s.hits++;s.stun=.65;}
 }
 s.done=s.t===SLED_SECONDS;
}
export function currentSledPayout(s){
 const raw=Math.max(0,Math.min(s.values?SLED_RAW_REWARD_CAP:SLED_COIN_CAP,s.reward??s.coins));
 return Math.floor(raw*(s.fast?SLED_PAYOUT_RATE:1));
}
export function completedSledReward(s){
 return s.done&&s.t===SLED_SECONDS?currentSledPayout(s):0;
}

// Bake the immutable opaque facade into local-space material/shadow batches.
// Geometry (including every UV, normal, and triangle) is preserved; transparent
// cabin glass, moving cable/cabin, terrain, and collision data stay independent.
function batchStationFacade(T,facade){
 facade.updateWorldMatrix(true,true);
 const inv=facade.matrixWorld.clone().invert(),buckets=new Map(),all=[];
 facade.traverse(o=>{
  if(!o.isMesh||o.isInstancedMesh||o.isSkinnedMesh||!o.visible||Array.isArray(o.material)||o.material?.transparent||!o.geometry)return;
  const g=o.geometry,keys=Object.keys(g.attributes).sort();if(keys.join(',')!=='normal,position,uv')return;
  if(g.morphAttributes.position?.length||g.getAttribute('position').itemSize!==3||g.getAttribute('normal').itemSize!==3||g.getAttribute('uv').itemSize!==2)return;
  const key=[o.material.uuid,o.castShadow,o.receiveShadow,o.renderOrder,o.frustumCulled].join(':');
  if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(o);all.push(o);
 });
 const oldGeometry=new Set();let sourceTriangles=0,batchTriangles=0,removed=0,added=0;
 const count=o=>(o.geometry.index?.count??o.geometry.getAttribute('position').count)/3;
 for(const list of buckets.values()){
  sourceTriangles+=list.reduce((n,o)=>n+count(o),0);
  if(list.length<2){batchTriangles+=count(list[0]);continue;}
  const verts=list.reduce((n,o)=>n+o.geometry.getAttribute('position').count,0);
  const indices=list.reduce((n,o)=>n+(o.geometry.index?.count??o.geometry.getAttribute('position').count),0);
  const arrays={position:new Float32Array(verts*3),normal:new Float32Array(verts*3),uv:new Float32Array(verts*2)},ix=new Uint32Array(indices);
  let cursor=0,idx=0;
  for(const o of list){
   const g=o.geometry.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inv,o.matrixWorld)),n=g.getAttribute('position').count;
   for(const [k,a] of Object.entries(arrays)){const attr=g.getAttribute(k);a.set(attr.array,cursor*attr.itemSize);}
   const index=g.index?.array;if(index){for(let i=0;i<index.length;i++)ix[idx++]=cursor+index[i];}else{for(let i=0;i<n;i++)ix[idx++]=cursor+i;}
   cursor+=n;g.dispose();oldGeometry.add(o.geometry);o.removeFromParent();removed++;
  }
  const g=new T.BufferGeometry();for(const [k,a] of Object.entries(arrays))g.setAttribute(k,new T.BufferAttribute(a,k==='uv'?2:3));g.setIndex(new T.BufferAttribute(ix,1));g.computeBoundingBox();g.computeBoundingSphere();
  const source=list[0],m=new T.Mesh(g,source.material);m.name='Station facade • static material batch';m.castShadow=source.castShadow;m.receiveShadow=source.receiveShadow;m.renderOrder=source.renderOrder;m.frustumCulled=source.frustumCulled;facade.add(m);added++;batchTriangles+=indices/3;
 }
 // All geometry was freshly generated here, before its first GPU upload.
 // Avoid disposing any geometry still referenced by an unbatched sibling.
 const used=new Set();facade.traverse(o=>{if(o.geometry)used.add(o.geometry);});for(const g of oldGeometry)if(!used.has(g))g.dispose();
 return Object.freeze({sourceMeshes:all.length,renderMeshes:all.length-removed+added,sourceTriangles,batchTriangles});
}
export function buildSledStation(T,ground,{festive=false,batchStatic=true}={}){
 const spec=SLED_STATION,root=new T.Group();root.position.set(spec.x,ground,spec.z);root.name='East sled gondola station';
 const red=new T.MeshStandardMaterial({color:0x994344}),wood=new T.MeshStandardMaterial({color:0x553233}),ice=new T.MeshStandardMaterial({color:0xcee6fa}),glass=new T.MeshStandardMaterial({color:0x8edfff,transparent:true,opacity:.24,depthWrite:false,roughness:.18});
 function box(parent,w,h,d,x,y,z,m){const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=!m.transparent;o.receiveShadow=true;parent.add(o);return o;}
 const platform=SLED_PLATFORM,terrace=SLED_TERRACE;
 const dx=spec.topX-spec.x,dz=spec.topZ-spec.z,dy=spec.topFloor-ground,top=dy-.18;
 function stationFacade(name,x,y,z,yaw){
  const facade=new T.Group();facade.name=name;facade.position.set(x,y,z);facade.rotation.y=yaw;root.add(facade);
  // The real boarding deck is adjacent to the cabin, never beneath its cable.
  box(facade,8.7,.15,3.6,0,.025,.45,wood);box(facade,8.7,.04,3.6,0,.115,.45,new T.MeshStandardMaterial({color:0xffe4ad,roughness:.72}));
 if(festive){
  // The decorative facade faces the approach (+Z); the rear and northwest cable path stay open.
  const green=new T.MeshStandardMaterial({color:0x155344,roughness:.65}),scarlet=new T.MeshStandardMaterial({color:0xa52d36,roughness:.58}),gold=new T.MeshStandardMaterial({color:0xdcb350,metalness:.38,roughness:.42}),cream=new T.MeshStandardMaterial({color:0xffe4ad,roughness:.72}),snow=new T.MeshStandardMaterial({color:0xf0f8ff,roughness:.9}),leaf=new T.MeshStandardMaterial({color:0x215d3b,roughness:.85}),bulb=new T.MeshStandardMaterial({color:0xffdf87,emissive:0xffb13b,emissiveIntensity:1.5}),glow=new T.MeshStandardMaterial({color:0xffd58b,emissive:0xffb13b,emissiveIntensity:.85});
  const deco=new T.Group();deco.name='Christmas festival clock arch and kiosk wings';facade.add(deco);
  const B=(w,h,d,x,y,z,m)=>box(deco,w,h,d,x,y,z,m);
  const sphere=new T.SphereGeometry(1,12,8);
  function ball(x,y,z,sx,sy,sz,m){const a=new T.Mesh(sphere,m);a.scale.set(sx,sy,sz);a.position.set(x,y,z);deco.add(a);return a;}
  // The deck itself is shared by both identical station facades.
  // Two low steps keep the open boarding entrance easy to approach.
  B(5.5,.08,.55,0,.038,2.25,wood);B(5.5,.04,.55,0,.092,2.25,snow);
  for(const side of [-1,1]){
   const x=side*3.35;
   B(.46,3.05,.46,x,1.55,1.5,scarlet);B(.62,.18,.62,x,.14,1.5,gold);
   B(.58,.18,.58,x,3.08,1.5,gold);B(.16,2.8,.17,x,1.55,1.78,green);
   // Festive kiosk wings only, with a completely open center and departure corridor.
   B(1.56,2.54,1.65,side*4.05,1.32,-.08,green);
   B(1.66,.14,1.77,side*4.05,.09,-.08,wood);
   B(1.66,.13,1.77,side*4.05,2.64,-.08,gold);
   for(const hz of [-.87,.71])for(const ox of [-.77,.77])B(.12,2.48,.12,side*4.05+ox,1.35,hz,scarlet);
   B(1.55,1.12,.20,side*4.05,.65,.90,green);B(1.75,.10,.32,side*4.05,1.23,.90,gold);
   B(1.48,1.15,.06,side*4.05,1.9,.89,glow);
   B(.09,1.15,.12,side*4.05,1.9,.98,wood);B(1.52,.08,.12,side*4.05,1.91,.98,wood);
   B(1.58,.12,.12,side*4.05,2.48,.98,gold);
   for(let i=0;i<7;i++){
    const sx=side*(2.97+i*.32),stripe=B(.34,.13,2.14,sx,3.22,.68,i%2?green:scarlet);
    stripe.rotation.x=.19;B(.33,.16,.17,sx,3.02,1.75,i%2?green:scarlet);
    ball(sx,2.91,1.86,.065,.065,.065,bulb);
   }
   B(2.3,.09,.45,side*3.95,3.38,.0,snow);
   // Flower boxes and soft red ribbon / evergreen wreath trim.
   B(1.33,.36,.40,side*4.0,.31,1.35,wood);
   for(let i=0;i<6;i++){const xx=side*4.0-.52+i*.21;ball(xx,.62,1.39,.18,.16,.15,leaf);ball(xx,.70,1.43,.10,.09,.10,scarlet);}
  }
  function archBand(width,rise,thickness,z,mat){
   const shape=new T.Shape();shape.moveTo(-width/2,2.8);
   shape.quadraticCurveTo(-width/2,4.18,0,4.18+rise);
   shape.quadraticCurveTo(width/2,4.18,width/2,2.8);
   shape.lineTo(width/2-thickness,2.8);
   shape.quadraticCurveTo(width/2-thickness,4.0,0,4.18+rise-thickness);
   shape.quadraticCurveTo(-width/2+thickness,4.0,-width/2+thickness,2.8);
   shape.closePath();const mesh=new T.Mesh(new T.ExtrudeGeometry(shape,{depth:.12,bevelEnabled:false,curveSegments:18}),mat);
   mesh.position.z=z;mesh.castShadow=true;deco.add(mesh);
  }
  archBand(6.95,.78,.52,1.52,scarlet);archBand(6.75,.69,.37,1.68,green);archBand(6.42,.55,.12,1.83,gold);
  for(let i=0;i<=22;i++){
   const u=i/22,xx=-3.10+6.20*u,yy=2.98+1.72*Math.sin(Math.PI*u);
   ball(xx,yy,1.86,.075,.075,.075,bulb);
   if(i%2===0){ball(xx,yy+.20,1.82,.16,.11,.11,leaf);ball(xx,yy+.20,1.94,.045,.045,.045,scarlet);}
  }
  // Shallow striped canopy behind the facade, clear of the elevated cable and cabin path.
  for(let i=0;i<22;i++){
   const x=-3.45+(i+.5)*6.90/22,y=3.20+1.55*Math.cos(x/3.45*Math.PI/2);
   const slope=-1.55*Math.PI/(2*3.45)*Math.sin(x/3.45*Math.PI/2);
   const panel=B(6.90/22*Math.sqrt(1+slope*slope)+.025,.14,1.05,x,y,.91,i%2?green:scarlet);panel.rotation.z=Math.atan(slope);
   const cap=B(6.90/22*Math.sqrt(1+slope*slope)+.035,.075,.28,x,y+.115,.59,snow);cap.rotation.z=panel.rotation.z;
  }
  // Oversize clock and golden star at the crown; visible from the path rather than inside cabin.
  function disk(rad,depth,x,y,z,mat){const m=new T.Mesh(new T.CylinderGeometry(rad,rad,depth,36),mat);m.rotation.x=Math.PI/2;m.position.set(x,y,z);deco.add(m);return m;}
  disk(.63,.16,0,4.76,1.85,gold);disk(.54,.13,0,4.76,1.97,cream);
  for(let i=0;i<12;i++){const a=i*Math.PI/6;const k=B(.045,.11,.04,.43*Math.sin(a),4.76+.43*Math.cos(a),2.06,wood);k.rotation.z=-a;}
  const hand=B(.045,.38,.04,-.125,4.90,2.10,wood);hand.rotation.z=.60;
  const minute=B(.04,.48,.04,.14,4.96,2.11,wood);minute.rotation.z=-.56;ball(0,4.76,2.15,.06,.06,.03,gold);
  for(const side of [-1,1]){const bow=ball(side*.24,4.00,2.00,.26,.15,.09,scarlet);bow.rotation.z=side*.25;
   const tail=B(.15,.36,.07,side*.14,3.80,2.03,scarlet);tail.rotation.z=side*.25;}
  ball(0,4.00,2.10,.13,.13,.09,scarlet);
  const star=new T.Mesh(new T.OctahedronGeometry(.25),gold);star.scale.set(.8,1.35,.42);star.position.set(0,5.55,1.91);deco.add(star);
 }
  if(batchStatic)facade.userData.staticBatch=batchStationFacade(T,facade);
  return facade;
 }
 const baseFacade=stationFacade('Ground gondola boarding platform',platform.offset,0,0,Math.PI/2);
 const summitFacade=stationFacade('Summit gondola disembarking platform',dx-platform.offset,top-platform.deckTop,dz,-Math.PI/2);
 // Raised wood walkways end flush beside the cabin doors; neither platform spans its route.
 const bridgeCream=new T.MeshStandardMaterial({color:0xffe4ad,roughness:.72});
 function bridge(name,x,y,z){
  const g=new T.Group();g.name=name;g.position.set(x,y,z);root.add(g);
  const w=platform.bridgeOuter-platform.bridgeInner;
  box(g,w,.15,2.7,0,-.095,0,wood);box(g,w,.04,2.7,0,-.02,0,bridgeCream);
  return g;
 }
 const mid=(platform.bridgeOuter+platform.bridgeInner)/2;
 bridge('Boarding deck side connection',mid,platform.deckTop,0);
 bridge('Summit deck side connection',dx-mid,top,dz);
 const cabin=new T.Group();cabin.name='Moving winter gondola';cabin.rotation.y=Math.PI/2;root.add(cabin);
 box(cabin,3.25,.18,2.75,0,-.09,0,red);box(cabin,3.3,.20,2.8,0,3.22,0,red);
 for(const x of [-1.52,1.52])for(const z of [-1.24,1.24])box(cabin,.15,3.05,.15,x,1.57,z,wood);
 for(const x of [-1.55,1.55]){box(cabin,.14,.65,2.65,x,.33,0,red);box(cabin,.045,1.7,2.55,x,1.53,0,glass);}
 // Both east and west boarding doors stay open; the long north/south sides retain safety glass.
 box(cabin,.12,.55,.12,0,3.55,0,wood);

 const cable=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(0,3.85,0),new T.Vector3(dx,dy+3.65,dz)]),new T.LineBasicMaterial({color:0x71829f}));root.add(cable);
 // Raised snow-covered landing terrain. The cabin floor meets the terrace at its north end.
 const landX=spec.landingX-spec.x,landZ=spec.landingZ-spec.z;
 const vertices=[],indices=[];
 for(const [h,west,east,wz] of [[0,terrace.baseWest,terrace.baseEast,terrace.baseZ],[top,terrace.topWest,terrace.topEast,terrace.topZ]])for(const [x,z] of [[-1,-1],[1,-1],[1,1],[-1,1]])vertices.push(landX+(x<0?-west:east),h,landZ+z*wz);
 indices.push(4,6,5,4,7,6,0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7);
 const landGeo=new T.BufferGeometry();landGeo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));landGeo.setIndex(indices);landGeo.computeVertexNormals();
 const snowLand=new T.Mesh(landGeo,new T.MeshStandardMaterial({color:0xe8f4ff,roughness:.9,flatShading:true}));snowLand.name='Snowy summit landing terrace';snowLand.castShadow=true;snowLand.receiveShadow=true;root.add(snowLand);
 // Short side railings frame the lookout without obstructing the village panorama.
 for(const side of [-1,1]){const x=landX+terrace.topEast;for(const z of [side*3.45,side*4.85])box(root,.16,.92,.16,x,top+.46,landZ+z,wood);box(root,.13,.13,1.55,x,top+.82,landZ+side*4.15,wood);}
 // Nothing is placed under the moving cabin at the summit: the dedicated corridor stays open.
 root.userData.cabin=cabin;root.userData.platforms=[baseFacade,summitFacade];root.userData.clearance=sledCabinClearance();
 root.userData.setProgress=(p)=>{p=Math.max(0,Math.min(1,p));cabin.position.set(dx*p,.20+(dy-.20)*p,dz*p);return {x:spec.x+cabin.position.x,y:ground+cabin.position.y,z:spec.z+cabin.position.z};};
 root.userData.setProgress(0);
 return root;
}
const caption={boarding:'곤돌라 탑승',ascent:'정상으로 올라가는 중',summit:'정상 전망 공간',mount:'썰매 출발 지점으로 이동 중',run:'눈썰매 하강',result:'하강 완료'};
export function mountWinterSled({eligible,wallet,fast=false,values=false,onClose=()=>{},onPhase=()=>{},mountDuration=()=>.25}){
 const d=document.createElement('dialog');
 d.id='with-winter-sled';d.setAttribute('aria-label','별빛 눈썰매');
 d.style.cssText='box-sizing:border-box;width:min(850px,96vw);max-height:94dvh;overflow:auto;color:#eef8ff;background:#14233e;border:1px solid #87aacf;border-radius:17px;padding:12px;font:600 15px system-ui';
 const style=document.createElement('style');style.textContent='#with-winter-sled::backdrop{background:#070b20bd}#with-winter-sled button{font:700 15px system-ui;color:#fff;background:#305782;border:1px solid #7ca7cf;padding:10px 16px;border-radius:10px;min-height:44px;touch-action:none}#with-winter-sled button:disabled{opacity:.6}#with-winter-sled button[hidden]{display:none}#with-winter-sled[data-world-view]{position:fixed;top:12px;bottom:auto;margin:0 auto;background:#14233edb;width:min(380px,88vw)!important;padding:8px 12px!important}#with-winter-sled[data-world-view]::backdrop{background:transparent;touch-action:none}#with-winter-sled[data-world-view]{touch-action:none}#with-winter-sled[data-world-view] canvas{display:none!important}#with-winter-sled[data-sled-run],#with-winter-sled[data-sled-summit]{overflow:visible}#with-winter-sled [data-walk-pad]{position:fixed;bottom:max(16px,env(safe-area-inset-bottom));left:max(16px,env(safe-area-inset-left));width:clamp(100px,26vw,136px);height:clamp(100px,26vw,136px);border:2px solid #ffffff8c;border-radius:50%;background:#142b4052;box-shadow:0 3px 15px #0003;padding:0;display:grid;place-items:center;touch-action:none}#with-winter-sled [data-walk-pad][hidden]{display:none}#with-winter-sled [data-walk-knob]{position:absolute;left:50%;top:50%;width:45%;height:45%;border:2px solid #ffffffe0;border-radius:50%;background:#d8fff4ad;box-shadow:0 2px 10px #0005;transform:translate(-50%,-50%);pointer-events:none}@media(any-pointer:coarse) and (orientation:landscape){#with-winter-sled [data-walk-pad]{width:102px;height:102px;bottom:12px}}#with-winter-sled[data-sled-run] [data-left],#with-winter-sled[data-sled-run] [data-right]{position:fixed;bottom:clamp(26px,10vh,90px);width:clamp(92px,25vw,145px);height:62px;background:#233e66e8;font-size:17px;box-shadow:0 3px 12px #091b3c66}#with-winter-sled[data-sled-run] [data-left]{left:5vw}#with-winter-sled[data-sled-run] [data-right]{right:5vw}body:has(#with-winter-sled[open][data-world-view]) #touchControls{visibility:hidden}';
 d.innerHTML='<header style="display:flex;justify-content:space-between;align-items:center;gap:8px"><strong>❄ 별빛 눈썰매</strong><button type="button" data-exit>나가기</button></header><div style="display:flex;align-items:center;gap:6px;padding:7px 0"><img data-coin-icon src="./with-coin-admin.svg?v=1" alt="WITH COIN" width="24" height="24" hidden><div data-status></div></div><p data-note role="status" style="margin:8px 0"></p><footer style="display:flex;justify-content:center;gap:12px;flex-wrap:wrap"><button type="button" data-left aria-label="왼쪽">◀ 왼쪽</button><button type="button" data-action></button><button type="button" data-right aria-label="오른쪽">오른쪽 ▶</button></footer><button type="button" data-walk-pad hidden aria-label="이동 조이스틱"><span data-walk-knob aria-hidden="true"></span></button>';
 d.append(style);document.body.append(d);
 const q=s=>d.querySelector(s),coinIcon=q('[data-coin-icon]'),status=q('[data-status]'),note=q('[data-note]'),action=q('[data-action]'),left=q('[data-left]'),right=q('[data-right]');
 let phase='boarding',raf=0,previous=0,age=0,round=null,payment=null,lookYaw=0,lookPitch=0,lookDrag=null,mountSeconds=.25,walkStickId=null;
 const held=new Set(),keys=new Map([['a',-1],['ArrowLeft',-1],['d',1],['ArrowRight',1]]),pointers=new Map();
 const walkPad=q('[data-walk-pad]'),walkKnob=q('[data-walk-knob]'),walkHeld=new Set(),walkPointers=new Map(),walkKeys=new Map([['w',[0,1]],['ArrowUp',[0,1]],['s',[0,-1]],['ArrowDown',[0,-1]],['a',[-1,0]],['ArrowLeft',[-1,0]],['d',[1,0]],['ArrowRight',[1,0]]]);
 const reset=()=>{held.clear();pointers.clear();walkHeld.clear();walkPointers.clear();walkStickId=null;walkKnob.style.transform='translate(-50%,-50%)';lookDrag=null;};
 function display(){
  coinIcon.hidden=phase!=='run'&&phase!=='result';
  status.textContent=phase==='run'?'남은 시간 '+Math.ceil((SLED_SECONDS-round.t)/(fast?SLED_FAST_COURSE_RATE:1))+'초 · 코인 '+round.coins+' / '+SLED_COIN_CAP+((values||fast)?' · 예상 보상 '+currentSledPayout(round)+' / '+Math.floor((values?SLED_RAW_REWARD_CAP:SLED_COIN_CAP)*(fast?SLED_PAYOUT_RATE:1)):'')+(fast?'':' · 충돌 '+round.hits):caption[phase];
  action.hidden=['run','ascent','mount'].includes(phase);walkPad.hidden=phase!=='summit'||age<.60||!matchMedia('(any-pointer:coarse)').matches;left.hidden=right.hidden=phase!=='run';
  action.disabled=phase==='result'&&payment===null||phase==='summit'&&age<.60;
  action.textContent=phase==='boarding'?'곤돌라 타기':phase==='summit'?'썰매 타기':'다시 타기';
  if(phase==='boarding')note.textContent=fast?'곤돌라 '+SLED_STATION.seconds+'초 상승 후 썰매로 '+SLED_FAST_SECONDS+'초간 달려요.':'곤돌라로 정상에 올라 30초간 달려요.';
  if(phase==='ascent')note.textContent='설원을 따라 정상까지 이동 중 · 화면을 드래그해 둘러보기';
  if(phase==='summit')note.textContent='WASD / 방향키 또는 조이스틱으로 둘러보고, 썰매 타기를 눌러 시작하세요.';
  if(phase==='mount')note.textContent='썰매 출발 지점으로 이동 중';
  if(phase==='run')note.textContent=fast?'완주하면 모은 코인 액면가 합계의 '+Math.round(SLED_PAYOUT_RATE*100)+'% 지급 (소수점 버림)':'완주하면 실제로 모은 코인만큼 지급돼요. 충돌하면 조작이 느려져요.';
  if(phase==='result')note.textContent='코인 '+round.coins+'개'+(values||fast?' · 액면 합계 '+round.reward:'')+(fast?' · '+Math.round(SLED_PAYOUT_RATE*100)+'% 정산 · ':' · 충돌 '+round.hits+'회 · ')+(payment===null?'정산 중 ('+completedSledReward(round)+'코인)':payment);
 }
 function go(next){phase=next;age=0;reset();if(next==='ascent'){lookYaw=0;lookPitch=0;}d.setAttribute('data-world-view','');d.toggleAttribute('data-sled-run',next==='run');d.toggleAttribute('data-sled-summit',next==='summit');onPhase(next);display();if(!action.hidden&&!action.disabled)action.focus({preventScroll:true});}
 function loop(now){
  if(!d.open||!eligible()){if(d.open)d.close();return;}
  const dt=previous?Math.min(fast&&(phase==='run'||phase==='ascent')?1:.10,(now-previous)/1000):0;previous=now;age+=dt;
  if(phase==='ascent'&&age>=SLED_STATION.seconds)go('summit');
  if(phase==='summit'&&action.disabled&&age>=.60){display();action.focus({preventScroll:true});}
  if(phase==='mount'&&age>=mountSeconds){round=newSledRun(crypto.randomUUID(),{fast,values});payment=null;go('run');q('[data-exit]').focus({preventScroll:true});raf=requestAnimationFrame(loop);return;}
  if(phase==='run'){
   const values=[...held].map(k=>keys.get(k)).concat([...pointers.values()]);stepSled(round,dt,values.reduce((a,b)=>a+b,0));display();
   if(round.done){
    const finished=round,amount=completedSledReward(finished);go('result');
    Promise.resolve().then(()=>amount&&wallet?wallet.earn({source:'sled',id:finished.id,amount}):null).then(
     receipt=>receipt?.ok?amount+' WITH 코인 지급':amount?'코인을 지급하지 못했습니다':'보상 0코인',
     ()=> '코인을 지급하지 못했습니다').then(message=>{if(round!==finished||!d.open)return;payment=message;display();action.focus({preventScroll:true});});
   }
  }
  raf=requestAnimationFrame(loop);
 }
 for(const [button,dir] of [[left,-1],[right,1]]){
  button.addEventListener('pointerdown',e=>{if(phase!=='run')return;e.preventDefault();button.setPointerCapture(e.pointerId);pointers.set(e.pointerId,dir);});
  for(const event of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(event,e=>pointers.delete(e.pointerId));
 }
 function updateWalkStick(e){const r=walkPad.getBoundingClientRect(),radius=Math.max(1,r.width*.32),x=(e.clientX-r.left-r.width/2)/radius,y=(e.clientY-r.top-r.height/2)/radius,len=Math.hypot(x,y),bound=Math.max(1,len);walkKnob.style.transform='translate(calc(-50% + '+(x/bound*radius)+'px),calc(-50% + '+(y/bound*radius)+'px))';const strength=Math.max(0,(Math.min(1,len)-.12)/.88);walkPointers.set(e.pointerId,len?[x/len*strength,-y/len*strength]:[0,0]);}
 walkPad.addEventListener('pointerdown',e=>{if(phase!=='summit'||age<.60||walkStickId!==null)return;e.preventDefault();e.stopPropagation();walkStickId=e.pointerId;walkPad.setPointerCapture(e.pointerId);updateWalkStick(e);});
 walkPad.addEventListener('pointermove',e=>{if(e.pointerId===walkStickId){e.preventDefault();e.stopPropagation();updateWalkStick(e);}});
 for(const event of ['pointerup','pointercancel','lostpointercapture'])walkPad.addEventListener(event,e=>{if(e.pointerId!==walkStickId)return;walkPointers.delete(e.pointerId);walkStickId=null;walkKnob.style.transform='translate(-50%,-50%)';});
 d.addEventListener('keydown',e=>{if(phase==='summit'&&walkKeys.has(e.key)){e.preventDefault();e.stopPropagation();walkHeld.add(e.key);}else if(phase==='run'&&keys.has(e.key)){e.preventDefault();e.stopPropagation();held.add(e.key);}});
 // A modal's transparent backdrop sends outside pointers to the dialog itself.
 const lookAvailable=()=>phase==='ascent'||phase==='summit';
 d.addEventListener('pointerdown',e=>{if(!lookAvailable()||e.target.closest('button')||lookDrag||e.button!==0)return;e.preventDefault();lookDrag={id:e.pointerId,x:e.clientX,y:e.clientY};d.setPointerCapture(e.pointerId);});
 d.addEventListener('pointermove',e=>{if(!lookAvailable()||lookDrag?.id!==e.pointerId)return;e.preventDefault();lookYaw-=(e.clientX-lookDrag.x)*.009;lookPitch=Math.max(-.20,Math.min(.7,lookPitch+(e.clientY-lookDrag.y)*.005));lookDrag.x=e.clientX;lookDrag.y=e.clientY;});
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])d.addEventListener(ev,e=>{if(lookDrag?.id===e.pointerId)lookDrag=null;});
 d.addEventListener('keyup',e=>{held.delete(e.key);walkHeld.delete(e.key);});window.addEventListener('blur',reset);
 document.addEventListener('visibilitychange',()=>{previous=0;reset();});
 q('[data-exit]').onclick=()=>d.close();
 d.addEventListener('close',()=>{cancelAnimationFrame(raf);reset();round=null;payment=null;previous=0;onClose();});
 action.onclick=()=>{if(phase==='boarding'||phase==='result')go('ascent');else if(phase==='summit'){
  mountSeconds=Math.max(.25,Math.min(3,mountDuration()));go('mount');
 }};
 return Object.freeze({get active(){return d.open;},get phase(){return phase;},get round(){return round;},get phaseAge(){return age;},get lookYaw(){return lookYaw;},get lookPitch(){return lookPitch;},get walkVector(){const v=[...walkHeld].map(k=>walkKeys.get(k)).concat([...walkPointers.values()]);return v.reduce((a,b)=>[a[0]+b[0],a[1]+b[1]],[0,0]);},get mountProgress(){return phase==='mount'?Math.min(1,age/mountSeconds):0;},get summitProgress(){return phase==='mount'?1:phase==='summit'?Math.min(1,age/.60):0;},get ascentProgress(){return phase==='summit'||phase==='mount'?1:Math.min(1,age/SLED_STATION.seconds);},open(){if(d.open||!eligible()||document.querySelector('dialog[open]'))return false;previous=0;go(fast?'ascent':'boarding');d.showModal();(fast?q('[data-exit]'):action).focus();raf=requestAnimationFrame(loop);return true;}});
}
