// Independent cottage room. Only the room, common character and lights are rendered.
export const HOUSE_IDS=Object.freeze(['east-north','east-south']);
export function validHouse(id){return HOUSE_IDS.includes(id)?id:null;}
export const ROOM_LIMIT=5;
export function cottageDoors(plots){return plots.filter(p=>validHouse(p.id)).map(p=>({id:p.id,x:p.x,z:p.z+2.78,front:{x:p.x,z:p.z+4.2},heading:Math.PI,side:1}));}
export function roomDoor(id){return {id,x:0,z:5.99,front:{x:0,z:4.85},heading:0,side:-1};}
export function roomCameraLimit(origin,dx,dy,dz,wanted){
 let max=wanted;for(const [p,d,b] of [[origin.x,dx,5.72],[origin.z,dz,5.72]]){if(d>.00001)max=Math.min(max,(b-p)/d);else if(d<-.00001)max=Math.min(max,(-b-p)/d);}
 if(dy>.00001)max=Math.min(max,(5.72-origin.y)/dy);return Math.max(.18,max);
}
export function buildDoorTargets(T,scene,doors){
 const material=new T.MeshBasicMaterial({visible:false}),geo=new T.BoxGeometry(1.75,2.45,.28);
 return doors.map(d=>{const mesh=new T.Mesh(geo,material);mesh.position.set(d.x,1.30,d.z);mesh.userData.houseId=d.id;scene.add(mesh);mesh.updateMatrixWorld(true);return mesh;});
}
export function buildCottageRoom(T){
 const root=new T.Group();root.name='Timber cottage interior';
 const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.85,...extra});
 const wall=mat(0xb98557),beam=mat(0x765038),floor=mat(0xc49667),floorAlt=mat(0xb8895d),ceiling=mat(0xb58b66),door=mat(0x76483a),gold=mat(0xd7ad68,{metalness:.4,roughness:.45}),window=mat(0xffd99b,{emissive:0xffbd75,emissiveIntensity:.8}),trim=mat(0x694632);
 const box=new T.BoxGeometry(1,1,1);
 function part(m,x,y,z,sx,sy,sz,shadow=false){const a=new T.Mesh(box,m);a.position.set(x,y,z);a.scale.set(sx,sy,sz);a.castShadow=shadow;a.receiveShadow=true;root.add(a);return a;}
 // Enclosed wooden room; camera stays inside its walls. No outside scene is created.
 part(floor,0,-.10,0,12.2,.20,12.2);
 for(let i=0;i<24;i++){const z=-5.75+i*.5;part(i%3?floor:floorAlt,0,-.016,z,11.98,.032,.488);}
 part(wall,-6.05,3,0,.20,6,12.2);part(wall,6.05,3,0,.20,6,12.2);part(wall,0,3,-6.05,12.2,6,.20);part(wall,0,3,6.05,12.2,6,.20);
 part(ceiling,0,6.05,0,12.2,.20,12.2);
 for(const side of [-1,1]){
  for(let y=.35;y<6;y+=.42){part(beam,side*5.94,y,0,.028,.025,11.9);part(beam,0,y,side*5.94,11.9,.025,.028);}
  part(beam,side*5.84,.15,0,.14,.30,12);part(beam,0,.15,side*5.84,12,.30,.14);
  for(const z of [-5.78,0,5.78])part(beam,side*5.83,3,z,.21,6,.23);
 }
 for(let z=-5;z<=5;z+=2.5)part(beam,0,5.78,z,11.85,.36,.22);
 // Door matches exterior wood colors; warm opaque windows do not reveal outdoors.
 part(door,0,1.32,5.89,1.56,2.64,.12);for(const x of [-.88,.88])part(trim,x,1.43,5.80,.18,2.86,.16);part(trim,0,2.86,5.80,1.94,.18,.16);part(gold,.55,1.23,5.77,.13,.13,.12);
 for(const x of [-3.45,3.45]){part(window,x,2.55,-5.91,1.62,1.65,.08);for(const dx of [-.87,0,.87])part(trim,x+dx,2.55,-5.82,.12,1.84,.14);for(const dy of [-.90,0,.90])part(trim,x,2.55+dy,-5.82,1.88,.12,.14);}
 // Warm hanging lamp. No additional shadow pass from the point light.
 part(beam,0,5.62,0,.09,.53,.09);part(gold,0,5.28,0,.63,.13,.63);part(window,0,5.06,0,.43,.33,.43);part(gold,0,4.85,0,.58,.12,.58);
 const light=new T.PointLight(0xffcd91,22,15,2);light.position.set(0,4.65,0);root.add(light);
 return {root,obstacles:[],benches:[],benchTargets:[],limit:ROOM_LIMIT,spawn:{x:0,z:3.6,heading:Math.PI},update(){}};
}
