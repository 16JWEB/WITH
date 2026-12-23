import {housingRatio,housingShellHalf,HOUSING_BASE_SHELL_HALF} from './housing-expansion.mjs?v=2';
// Independent cottage room. Only the room, common character and lights are rendered.
export const HOUSE_IDS=Object.freeze(['east-north','east-south']);
export function validHouse(id,winter=true){return HOUSE_IDS.includes(id)&&(winter||id==='east-north')?id:null;}
// Double the physical width, depth and ceiling height; preserve character/door scale.
export const ROOM_LIMIT=11;
export const ROOM_HALF=HOUSING_BASE_SHELL_HALF,ROOM_HEIGHT=12;
const CAMERA_WALL=11.72,CAMERA_CEILING=11.72;
export function cottageDoors(plots,winter=true){return plots.filter(p=>validHouse(p.id,winter)).map(p=>{const side=p.facingZ===-1?-1:1;return {id:p.id,x:p.x,z:p.z+2.78*side,front:{x:p.x,z:p.z+4.2*side},heading:side===1?Math.PI:0,side};});}
export function roomDoor(id,half=ROOM_HALF){return {id,x:0,z:half-.01,front:{x:0,z:half-1.15},heading:0,side:-1};}
export function roomCameraLimit(origin,dx,dy,dz,wanted,wall=CAMERA_WALL){
 let max=wanted;for(const [p,d,b] of [[origin.x,dx,wall],[origin.z,dz,wall]]){if(d>.00001)max=Math.min(max,(b-p)/d);else if(d<-.00001)max=Math.min(max,(-b-p)/d);}
 if(dy>.00001)max=Math.min(max,(CAMERA_CEILING-origin.y)/dy);return Math.max(.18,max);
}
export function buildDoorTargets(T,scene,doors){
 const material=new T.MeshBasicMaterial({visible:false}),geo=new T.BoxGeometry(1.75,2.45,.28);
 return doors.map(d=>{const mesh=new T.Mesh(geo,material);mesh.position.set(d.x,1.30,d.z);mesh.userData.houseId=d.id;scene.add(mesh);mesh.updateMatrixWorld(true);return mesh;});
}
export function buildCottageRoom(T,{tier=100,houseId=null,floorLevel=1}={}){
 const ratio=housingRatio(tier),half=housingShellHalf(tier),width=half*2,boardsN=Math.ceil(width*2),boardStep=width/boardsN;
 const root=new T.Group();root.name='Timber cottage interior';
 const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.85,...extra});
 const wall=mat(0xb98557),beam=mat(0x765038),floor=mat(0xc49667),floorAlt=mat(0xb8895d),ceiling=mat(0xb58b66),door=mat(0x76483a),gold=mat(0xd7ad68,{metalness:.4,roughness:.45}),window=mat(0xffd99b,{emissive:0xffbd75,emissiveIntensity:.8}),trim=mat(0x694632);
 const box=new T.BoxGeometry(1,1,1);
 const floorBoards=[],wallPanels=[],wallGrooves=[],ceilingBeams=[],wallSurfaceParts={north:[],east:[],west:[],south:[]};
 const wallPart=(side,axis,mesh)=>{wallSurfaceParts[axis==='x'?(side<0?'west':'east'):(side<0?'north':'south')].push(mesh);return mesh;};
 function part(m,x,y,z,sx,sy,sz,shadow=false){const a=new T.Mesh(box,m);a.position.set(x,y,z);a.scale.set(sx,sy,sz);a.castShadow=shadow;a.receiveShadow=true;root.add(a);return a;}
 // The subfloor top is strictly below the plank bottoms. Only the planks touch y=0,
 // so the GPU never has to choose between two coplanar floor faces.
 part(floor,0,-.14,0,width+.4,.20,width+.4);
 // Two instanced batches keep the 48 boards at two draw calls.
 const dummy=new T.Object3D();
 for(const alternate of [false,true]){
  const rows=Array.from({length:boardsN},(_,i)=>i).filter(i=>(i%3===0)===alternate);
  const boards=new T.InstancedMesh(box,alternate?floorAlt:floor,rows.length);
  boards.name=alternate?'Dark oak planks':'Oak planks';boards.receiveShadow=true;
  rows.forEach((i,j)=>{dummy.position.set(0,-.016,-half+boardStep*(i+.5));dummy.scale.set(width-.02,.032,boardStep-.012);dummy.updateMatrix();boards.setMatrixAt(j,dummy.matrix);});
  boards.instanceMatrix.needsUpdate=true;boards.computeBoundingSphere();root.add(boards);floorBoards.push(boards);
 }
 // Side walls stop at the inner edges of the front/back walls to avoid overlapping faces.
 for(const side of [-1,1]){
  wallPanels.push(wallPart(side,'x',part(wall,side*(half+.05),6,0,.20,12,width-.1)),wallPart(side,'z',part(wall,0,6,side*(half+.05),width+.3,12,.20)));
 }
 const ceilingPanel=part(ceiling,0,12.05,0,width+.4,.20,width+.4);
 for(const side of [-1,1]){
  for(let y=.35;y<12;y+=.42)wallGrooves.push(wallPart(side,'x',part(beam,side*(half-.06),y,0,.028,.025,width-.1)),wallPart(side,'z',part(beam,0,y,side*(half-.06),width-.1,.025,.028)));
  wallPart(side,'x',part(beam,side*(half-.16),.15,0,.14,.30,width-.1));wallPart(side,'z',part(beam,0,.15,side*(half-.16),width-.1,.30,.14));
  for(const z of [.22-half,-half/2,0,half/2,half-.22])wallPart(side,'x',part(beam,side*(half-.17),6,z,.21,12,.23));
 }
 for(let z=-10*ratio;z<=10*ratio+.01;z+=2.5*ratio)ceilingBeams.push(part(beam,0,11.78,z,width-.15,.36,.22));
 // Keep the original door/window dimensions and relocate them to the larger walls.
 if(floorLevel!==2){part(door,0,1.32,half-.11,1.56,2.64,.12);for(const x of [-.88,.88])part(trim,x,1.43,half-.20,.18,2.86,.16);part(trim,0,2.86,half-.20,1.94,.18,.16);part(gold,.55,1.23,half-.23,.13,.13,.12);}
 if(houseId!=='east-south')for(const offset of [-8,-3.45,3.45,8]){const x=offset*ratio;part(window,x,2.55,.09-half,1.62,1.65,.08);for(const dx of [-.87,0,.87])part(trim,x+dx,2.55,(.18-half),.12,1.84,.14);for(const dy of [-.90,0,.90])part(trim,x,2.55+dy,(.18-half),1.88,.12,.14);}
 // Higher ceiling, suspended warm lamp and one non-shadow-casting light.
 const hangingFixture=new T.Group();hangingFixture.name='Warm ceiling fixture';root.add(hangingFixture);
 hangingFixture.add(part(beam,0,9.96,0,.09,3.60,.09),part(gold,0,8.15,0,.63,.13,.63),part(window,0,7.93,0,.43,.33,.43),part(gold,0,7.72,0,.58,.12,.58));
 const light=new T.PointLight(0xffcd91,75,30,2);light.position.set(0,7.5,0);hangingFixture.add(light);
 return {root,starterCeilingLight:houseId==='east-south'?hangingFixture:null,finishSurfaces:{floorBoards,wallPanels,wallGrooves,ceilingPanel,ceilingBeams},wallSurfaceParts,shellHalf:half,shellHeight:ROOM_HEIGHT,housingFloor:floorLevel,obstacles:[],benches:[],benchTargets:[],limit:half-1,spawn:{x:0,z:half-2.4,heading:Math.PI},door:houseId&&floorLevel!==2?roomDoor(houseId,half):null,cameraLimit:(o,dx,dy,dz,w)=>roomCameraLimit(o,dx,dy,dz,w,half-.28),update(){}};
}
