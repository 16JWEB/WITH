// Christmas-only southwest rink: Three.js +Z is south.
export const RINK=Object.freeze({minX:-66,maxX:-5.8,minZ:26,maxZ:66});
// Keep the outer snow corridor open; lanterns sit toward the map boundary.
export function rinkLanterns(){
 const lamps=[],add=(x,z)=>lamps.push({x,z,festival:false});
 for(const z of [30,42,54,66]){add(RINK.minX-4,z);add(RINK.maxX+1.35,z);}
 for(const x of [-60,-48,-41,-28.5,-14.5])add(x,RINK.minZ-3.5);
 for(const x of [-60,-48,-36,-24,-12])add(x,RINK.maxZ+4);
 return lamps;
}
export function southwestTree(o){return o.x<0&&o.z>0;}
export function overlapsRink(o,r=0){return o.x+r>RINK.minX&&o.x-r<RINK.maxX&&o.z+r>RINK.minZ&&o.z-r<RINK.maxZ;}
export function buildIceRink(T){
 const root=new T.Group();root.name='Christmas ice rink · clear of pedestrian paths';
 const w=RINK.maxX-RINK.minX,d=RINK.maxZ-RINK.minZ,cx=(RINK.minX+RINK.maxX)/2,cz=(RINK.minZ+RINK.maxZ)/2;
 const canvas=document.createElement('canvas');canvas.width=1536;canvas.height=1024;
 const ctx=canvas.getContext('2d');let seed=3741;
 function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
 const grad=ctx.createLinearGradient(0,0,canvas.width,canvas.height);
 grad.addColorStop(0,'#93b9d1');grad.addColorStop(.35,'#c1dce9');grad.addColorStop(.7,'#a6cadf');grad.addColorStop(1,'#c9e2ec');
 ctx.fillStyle=grad;ctx.fillRect(0,0,canvas.width,canvas.height);
 for(let i=0;i<85;i++){const x=rnd()*canvas.width,y=rnd()*canvas.height,r=35+rnd()*190,g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,i%2?'rgba(245,252,255,0.10)':'rgba(65,135,175,0.08)');g.addColorStop(1,'rgba(180,220,240,0)');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);}
 ctx.lineCap='round';
 for(let i=0;i<2300;i++){const x=rnd()*canvas.width,y=rnd()*canvas.height,a=rnd()*Math.PI*2,len=5+rnd()*38,bend=(rnd()-.5)*len*.32;ctx.strokeStyle=i%4?'rgba(241,250,255,0.16)':'rgba(93,151,182,0.10)';ctx.lineWidth=.45+rnd()*.65;ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+Math.cos(a)*len*.5-Math.sin(a)*bend,y+Math.sin(a)*len*.5+Math.cos(a)*bend,x+Math.cos(a)*len,y+Math.sin(a)*len);ctx.stroke();}
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
 const material=new T.MeshStandardMaterial({name:'Smooth pale blue skating ice',color:0xffffff,map,roughness:.26,metalness:.04});
 const plane=new T.Mesh(new T.PlaneGeometry(w,d),material);plane.name='Ice surface';plane.rotation.x=-Math.PI/2;plane.position.set(cx,.052,cz);plane.receiveShadow=true;root.add(plane);
 const edgeMat=new T.MeshStandardMaterial({color:0xe1f2fa,roughness:.58});
 for(const [x,z,ww,dd] of [[cx,RINK.minZ+.09,w,.18],[cx,RINK.maxZ-.09,w,.18],[RINK.minX+.09,cz,.18,d],[RINK.maxX-.09,cz,.18,d]]){const edge=new T.Mesh(new T.PlaneGeometry(ww,dd),edgeMat);edge.rotation.x=-Math.PI/2;edge.position.set(x,.056,z);edge.receiveShadow=true;root.add(edge);}
 return root;
}
