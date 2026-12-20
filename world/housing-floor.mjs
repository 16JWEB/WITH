// Housing has a separate loaded scene per level; one floor's colliders never enter the other.
export const HOUSING_SECOND_FLOOR_PRICE=5000;
export const HOUSING_FLOOR_RECEIPT='shop:housing-floor-v1:east-south:2';
export const normalizeHousingFloor=(value)=>value===2||value==='2'?2:1;
export function resolveHousingFloor({requested,checkpoint,owned}){
 return owned===true?normalizeHousingFloor(requested??checkpoint):1;
}
export function buildHousingElevator(T,room,floor){
 const half=room.shellHalf??room.limit+1,x=0,z=-half+3.0,root=new T.Group();
 root.name='Canal housing elevator shell';root.position.set(x,0,z);
 const geo=new T.BoxGeometry(1,1,1);
 const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.52,metalness:.18,...extra});
 const bronze=mat(0x987147),trim=mat(0xd8b981),inlay=mat(0x293542),glow=mat(0xecd6a3,{emissive:0x9e6b24,emissiveIntensity:.62});
 function part(m,px,py,pz,sx,sy,sz){const mesh=new T.Mesh(geo,m);mesh.position.set(px,py,pz);mesh.scale.set(sx,sy,sz);mesh.receiveShadow=true;root.add(mesh);}
 part(bronze,0,1.47,-.34,2.8,2.94,1.38);
 part(inlay,0,1.27,.38,2.03,2.50,.12);
 for(const side of [-1,1]){part(trim,side*1.07,1.33,.47,.14,2.66,.12);part(bronze,side*.51,1.25,.49,.96,2.42,.09);}
 part(trim,0,2.60,.47,2.28,.15,.12);part(glow,0,2.81,.48,.65,.12,.12);part(glow,.86,1.20,.56,.13,.15,.12);
 room.root.add(root);room.obstacles.push({x,z:z-.25,r:1.52,h:2.94});
 return {id:'east-south-lift',x,z:z+.54,front:{x,z:z+2.22},heading:Math.PI,side:1,labelY:2.78,
  housingLift:true,destination:floor===2?1:2,spawn:{x,z:z+2.22,heading:0}};
}
