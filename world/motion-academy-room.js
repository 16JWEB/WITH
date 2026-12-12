// Dedicated, low-draw-call WITH Motion Academy interior.
// A single outline drives the physical wall, player clearance and camera clearance.
export const ACADEMY_INTERIOR_SCALE=3;
const ACADEMY_OUTLINE=Object.freeze([[-8,-12],[8,-12],[12,-8],[12,8],[8,12],[-8,12],[-12,8],[-12,-8]].map(p=>Object.freeze(p.map(v=>v*ACADEMY_INTERIOR_SCALE))));
export const ACADEMY_BODY_RADIUS=1.27;
const WALL_INSET=.25; // Covers .11 wall half thickness, .165 trim, and interior artwork/mirror projections.
export function createAcademyWallBoundary(){
 const planes=ACADEMY_OUTLINE.map(([ax,az],i)=>{const [bx,bz]=ACADEMY_OUTLINE[(i+1)%ACADEMY_OUTLINE.length],dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz),x=dz/len,z=-dx/len;return [x,z,x*ax+z*az-WALL_INSET];});
 const inside=(p,r)=>Number.isFinite(p.x)&&Number.isFinite(p.z)&&planes.every(([x,z,c])=>x*p.x+z*p.z<=c-r+1e-8);
 function hit(a,b,r){let best=null;for(const [x,z,c] of planes){const v=x*(b.x-a.x)+z*(b.z-a.z);if(v<=1e-9)continue;const t=(c-r-x*a.x-z*a.z)/v;if(t>=-1e-7&&t<1&&(!best||t<best.t))best={t:Math.max(0,t),x:-x,z:-z};}return best;}
 function project(p,r){const q={x:p.x,z:p.z};for(let i=0;i<8;i++)for(const [x,z,c] of planes){const excess=x*q.x+z*q.z-c+r;if(excess>0){q.x-=x*(excess+1e-5);q.z-=z*(excess+1e-5);}}return q;}
 function camera(o,dx,dz,wanted,r=.45){let max=wanted;for(const [x,z,c] of planes){const v=x*dx+z*dz;if(v>1e-5)max=Math.min(max,(c-r-x*o.x-z*o.z)/v);}return Math.max(.05,max);}
 return {clear:(a,b,r)=>inside(a,r)&&inside(b,r),hit,project,camera,bodyRadius:ACADEMY_BODY_RADIUS};
}
export function buildMotionAcademyRoom(T,{winter=true,compact=false,houseId='motion-academy',Reflector=null}={}){
 const root=new T.Group();root.name='WITH Motion Academy interior';
 const obstacles=[],cameraBoxes=[],benches=[],benchTargets=[],batches=new Map(),dummy=new T.Object3D(),geo=new T.BoxGeometry(1,1,1);
 const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.72,...extra});
 const m={wall:mat(0xd5cce6),dark:mat(0x453b59),floor:mat(0xc4b8d8,{roughness:.38}),tile:mat(0xd3c6e3,{roughness:.42}),trim:mat(0xb79bcb),gold:mat(0xe3bd83,{metalness:.45,roughness:.35}),white:mat(0xf6edf8),lav:mat(0x9e83cf),pink:mat(0xddaacb),seat:mat(0xb19acb),green:mat(0x669b79),pot:mat(0xe9d9ed),screen:mat(0x38304b),light:mat(0xffe4bd,{emissive:0xffce91,emissiveIntensity:1.1}),violet:mat(0xdcc4ff,{emissive:0xa77bea,emissiveIntensity:.95})};
 function box(k,x,y,z,w,h,d,ry=0){if(!batches.has(k))batches.set(k,[]);batches.get(k).push([x,y,z,w,h,d,ry]);}
 function mesh(g,k,x,y,z){const o=new T.Mesh(g,m[k]);o.position.set(x,y,z);o.receiveShadow=true;root.add(o);return o;}
 // Identical immutable geometry and artwork are shared within this room only.
 const geometryCache=new Map(),artworkCache=new Map(),staticInstances=new Map();
 // Only explicitly registered opaque, static decorations are eligible; keep pick meshes and mirror separate.
 function instance(g,material,x,y,z,rx=0,ry=0,sx=1,sy=1,sz=1,receiveShadow=true){const key=g.uuid+':'+material.uuid+':'+receiveShadow;if(!staticInstances.has(key))staticInstances.set(key,{g,material,receiveShadow,rows:[]});staticInstances.get(key).rows.push([x,y,z,rx,ry,sx,sy,sz]);}
 function sharedGeometry(key,build){if(!geometryCache.has(key))geometryCache.set(key,build());return geometryCache.get(key);}
 function ring(k,x,y,z,r,t=.035){instance(sharedGeometry('ring:'+r+':'+t,()=>new T.TorusGeometry(r,t,8,compact?32:64)),m[k],x,y,z,-Math.PI/2);}
 function disk(k,x,y,z,r,h){instance(sharedGeometry('disk:'+r+':'+h,()=>new T.CylinderGeometry(r,r,h,compact?32:64)),m[k],x,y,z);}
 function collision(x,z,w,d,h){cameraBoxes.push({x,z,w,d,h});const nx=Math.max(1,Math.ceil(w/.9)),nz=Math.max(1,Math.ceil(d/.9));for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)obstacles.push({x:x-w/2+(i+.5)*w/nx,z:z-d/2+(j+.5)*d/nz,r:Math.hypot(w/nx,d/nz)/2,h});}
 function panel(w,h,x,y,z,paint,rot=0,artworkKey=null){let material=artworkKey&&artworkCache.get(artworkKey);if(!material){const c=document.createElement('canvas');c.width=1024;c.height=512;const ctx=c.getContext('2d');if(!ctx)return;paint(ctx);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;material=new T.MeshBasicMaterial({map:t,toneMapped:false,side:T.DoubleSide});if(artworkKey)artworkCache.set(artworkKey,material);}const g=sharedGeometry('panel:'+w+':'+h,()=>new T.PlaneGeometry(w,h));if(artworkKey){instance(g,material,x,y,z,0,rot,1,1,1,false);return;}const p=new T.Mesh(g,material);p.position.set(x,y,z);p.rotation.y=rot;root.add(p);return p;}
 function sign(w,h,x,y,z,title,subtitle='',rot=0){return panel(w,h,x,y,z,c=>{c.fillStyle='#493a61';c.fillRect(0,0,1024,512);c.strokeStyle='#d9b9ed';c.lineWidth=9;c.strokeRect(12,12,1000,488);c.fillStyle='#fff0db';c.textAlign='center';c.textBaseline='middle';c.font='bold 90px sans-serif';c.fillText(title,512,subtitle?205:256,950);if(subtitle){c.fillStyle='#e8d8ff';c.font='48px sans-serif';c.fillText(subtitle,512,335,950);}},rot);}
 // Octagonal footprint: 72 m across, original human-scale ceiling and furniture.
 const outline=ACADEMY_OUTLINE,wallBoundary=createAcademyWallBoundary();
 const shape=new T.Shape();outline.forEach(([x,z],i)=>i?shape.lineTo(x,z):shape.moveTo(x,z));shape.closePath();
 const slab=new T.ShapeGeometry(shape);
 const floor=mesh(slab,'floor',0,0,0);floor.rotation.x=-Math.PI/2;
 const ceiling=mesh(slab,'dark',0,7.6,0);ceiling.rotation.x=Math.PI/2;
 for(let i=0;i<outline.length;i++){const [ax,az]=outline[i],[bx,bz]=outline[(i+1)%outline.length],dx=bx-ax,dz=bz-az,L=Math.hypot(dx,dz),x=(ax+bx)/2,z=(az+bz)/2,ry=-Math.atan2(dz,dx);
  box('wall',x,3.8,z,L+.13,7.6,.22,ry);if(i!==6){box('dark',x,.34,z,L,.68,.3,ry);box('gold',x,.72,z,L,.055,.33,ry);box('trim',x,5.8,z,L,.23,.30,ry);box('light',x,5.98,z,L,.075,.34,ry);}
  // Wall collision is handled by the continuous inward-facing planes, not overlapping circles.
 }
 // Exit and spawn follow the southern wall without scaling the door.
 const doorShift=24;
 box('dark',0,1.48,11.77+doorShift,2.2,2.96,.20);box('lav',0,1.37,11.63+doorShift,1.72,2.63,.10);
 for(const x of [-.98,.98])box('gold',x,1.5,11.49+doorShift,.09,3,.10);
 box('gold',0,3.02,11.49+doorShift,2.08,.09,.10);box('gold',.57,1.25,11.49+doorShift,.11,.16,.12);
 sign(2.9,.65,0,3.68,11.49+doorShift,'EXIT','',Math.PI);
 // Central open circular lobby; no obstacles on entry-to-coach path.
 disk('tile',0,.011,2.5,4.1,.022);ring('gold',0,.035,2.5,3.98,.035);ring('violet',0,.038,2.5,3.75,.025);
 ring('gold',0,6.78,2.0,3.8,.10);ring('violet',0,6.65,2.0,3.67,.065);ring('light',0,6.65,2.0,3.9,.04);
 for(const x of [-2.7,2.7])for(const z of [-.7,4.7])box('gold',x,7.13,z,.045,.8,.045);
 // Reception behind the original coach; player approaches from the open center.
 box('dark',0,.53,-6.72,5.3,1.06,1.28);box('white',0,.58,-6.02,5.05,.84,.14);box('gold',0,.15,-5.91,5.05,.065,.08);box('violet',0,.98,-5.91,5.05,.055,.08);box('white',0,1.12,-6.72,5.6,.13,1.5);collision(0,-6.72,5.6,1.5,1.19);
 for(const x of [-1.6,1.6]){box('screen',x,1.52,-6.5,.78,.55,.10);box('gold',x,1.24,-6.5,.12,.23,.13);}
 sign(7.4,1.75,0,4.85,-35.72,'MOTION ACADEMY','WITH  ·  모션 아카데미');
 for(const x of [-12,12]){box('dark',x,2.15,-35.55,2.65,4.15,.45);for(let y=.55;y<4.2;y+=.85)box('gold',x,y,-35.2,2.6,.07,.7);for(let y=.9;y<4;y+=.85)for(const dx of [-.7,.1,.75]){box('pink',x+dx,y,-35.18,.28,.5,.26);box('white',x+dx+.17,y-.05,-35.16,.09,.42,.28);}collision(x,-35.4,2.65,.8,4.3);}
 // Left: compact dance strip, flush with the room floor and exactly as wide as the mirror.
 // Continuous floor-to-ceiling planar mirror, slightly inset from both wall ends.
 const mirrorWidth=44,mirrorHeight=7.5,mirrorX=-35.79,danceDepth=33.25;
 // Bright satin lavender performance floor: no wood grain or dark lighting changes.
 const danceMat=mat(0x9086b1,{roughness:.57,metalness:.06,emissive:0x7769a0,emissiveIntensity:.16});
 const danceFloor=new T.Mesh(new T.PlaneGeometry(danceDepth,mirrorWidth),danceMat);
 danceFloor.name='Bright lavender neon performance floor';danceFloor.rotation.x=-Math.PI/2;danceFloor.position.set(mirrorX+danceDepth/2,.008,0);danceFloor.receiveShadow=true;root.add(danceFloor);
 // Flush decorative LED perimeter; one merged mesh and no additional dynamic lights.
 const edgeInset=.16,edgeWidth=.075,outerX=danceDepth/2-edgeInset,outerZ=mirrorWidth/2-edgeInset,innerX=outerX-edgeWidth,innerZ=outerZ-edgeWidth;
 const edgeGeometry=new T.BufferGeometry();
 edgeGeometry.setAttribute('position',new T.Float32BufferAttribute([-outerX,0,-outerZ,outerX,0,-outerZ,outerX,0,outerZ,-outerX,0,outerZ,-innerX,0,-innerZ,innerX,0,-innerZ,innerX,0,innerZ,-innerX,0,innerZ],3));
 edgeGeometry.setIndex([0,4,1,1,4,5,1,5,2,2,5,6,2,6,3,3,6,7,3,7,0,0,7,4]);edgeGeometry.computeVertexNormals();
 const edge=new T.Mesh(edgeGeometry,new T.MeshBasicMaterial({color:0xe0cfff,toneMapped:false,side:T.DoubleSide}));
 edge.name='Soft lavender LED perimeter';edge.position.set(mirrorX+danceDepth/2,.014,0);root.add(edge);
 let mirror;
 if(Reflector){
  try{
   mirror=new Reflector(new T.PlaneGeometry(mirrorWidth,mirrorHeight),{color:0x808080,textureWidth:compact?512:1024,textureHeight:compact?384:768,clipBias:.003,multisample:0});
   const renderReflection=mirror.onBeforeRender;let last=-Infinity;
   mirror.onBeforeRender=function(renderer,scene,camera,...args){const now=performance.now();if(now-last<(compact?50:30))return;renderReflection.call(this,renderer,scene,camera,...args);last=now;};
  }catch(error){console.warn('Academy live mirror unavailable',error);mirror=null;}
 }
 if(!mirror){mirror=new T.Mesh(new T.PlaneGeometry(mirrorWidth,mirrorHeight),mat(0xb9b9cf,{roughness:.16,metalness:.55}));}
 mirror.name='Academy full-height dance mirror';mirror.position.set(mirrorX,3.8,0);mirror.rotation.y=Math.PI/2;root.add(mirror);
 // Slim perimeter only; no fake gradient panels or obstructing horizontal trim.
 for(const z of [-mirrorWidth/2-.035,mirrorWidth/2+.035])box('dark',-35.77,3.8,z,.12,7.6,.08);
 for(const y of [.035,7.565])box('dark',-35.77,y,0,.12,.07,mirrorWidth+.16);
 // Move the studio sign onto the adjoining northwest wall, away from the reflective surface.
 sign(5.4,.85,-29.78,5.75,-29.78,'DANCE STUDIO','',Math.PI/4);
 // Right: a real five-person lounge, using the shared sofa seating and clone slot system.
 const cx=21.0,cz=2.2,sofaX=24.0,sofaYaw=-Math.PI/2,sofaId='academy-lounge-sofa';
 const seatSlots=[-5.6,-2.8,0,2.8,5.6],seatHalf=7.0;
 disk('tile',cx,.012,cz,8.3,.024);ring('gold',cx,.04,cz,8.12,.035);
 box('seat',sofaX,.28,cz,2.25,.52,14.2);
 box('pink',sofaX+.92,1.14,cz,.48,1.15,14.2);
 for(const offset of seatSlots){
  box('lav',sofaX,.67,cz+offset,2.12,.26,2.72);
  box('pink',sofaX+.65,1.20,cz+offset,.40,.96,2.70);
 }
 for(const z of [cz-7.12,cz+7.12]){box('seat',sofaX,.68,z,2.25,.96,.28);box('pink',sofaX,1.17,z,2.25,.18,.36);}
 collision(sofaX,cz,2.5,14.6,1.76);cameraBoxes.pop();
 cameraBoxes.push({x:sofaX+.92,z:cz,w:.48,d:14.2,h:1.76});
 for(const z of [cz-7.12,cz+7.12])cameraBoxes.push({x:sofaX,z,w:2.25,d:.36,h:1.26});
 const sofa={id:sofaId,kind:'sofa',x:sofaX,z:cz,y:.024,yaw:sofaYaw,seatY:.776,front:{x:sofaX-2.4,z:cz},frontRange:3.4,seatOffset:.18,allowVault:false,seatHalf,seatSlots,wideApproach:true};
 benches.push(sofa);
 const pick=new T.Mesh(new T.BoxGeometry(2.5,1.8,14.6),new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide}));
 pick.position.set(sofaX,.9,cz);pick.userData.benchId=sofaId;root.add(pick);benchTargets.push(pick);
 // Move the coffee table away from the five forward approach/standing positions.
 disk('white',17.2,.58,cz,1.35,.15);disk('gold',17.2,.27,cz,.22,.54);obstacles.push({x:17.2,z:cz,r:1.4,h:.66});cameraBoxes.push({x:17.2,z:cz,w:2.7,d:2.7,h:.66});
 for(const z of [cz-9.0,cz+9.0]){disk('pot',24.5,.42,z,.48,.84);instance(sharedGeometry('plant',()=>new T.SphereGeometry(.7,10,8)),m.green,24.5,1.25,z,0,0,.72,1.25,.72);obstacles.push({x:24.5,z,r:.8,h:2.1});cameraBoxes.push({x:24.5,z,w:1.3,d:1.3,h:2.1});}
 sign(4.8,.88,35.5,5.55,1.9,'MOTION LOUNGE','',-Math.PI/2);
 // Seasonal scenic artwork rather than a live exterior render.
 for(const z of [-15,0,15])panel(4.6,3.25,35.53,3,z,c=>{const g=c.createLinearGradient(0,0,0,512);g.addColorStop(0,winter?'#343661':'#9fd1e8');g.addColorStop(1,winter?'#b6a4e4':'#e7efbc');c.fillStyle=g;c.fillRect(0,0,1024,512);c.fillStyle=winter?'#e7e9fb':'#a4c987';c.beginPath();c.moveTo(0,400);for(let x=0;x<=1024;x+=128)c.lineTo(x,345+35*Math.sin(x*.012));c.lineTo(1024,512);c.lineTo(0,512);c.fill();for(let i=0;i<8;i++){let x=70+i*126,y=375+20*Math.sin(i);c.fillStyle=winter?'#657899':'#679d72';c.beginPath();c.moveTo(x,y-120);c.lineTo(x-55,y+20);c.lineTo(x+55,y+20);c.fill();}if(winter){c.strokeStyle='#a5e6df';c.lineWidth=12;c.beginPath();c.moveTo(0,130);c.bezierCurveTo(330,30,700,250,1024,75);c.stroke();}},-Math.PI/2,'seasonal-artwork');
 for(const x of [-24,0,24])for(const z of [-24,-12,12,24]){box('dark',x,7.45,z,2.8,.16,.32);box('light',x,7.34,z,2.55,.055,.23);}
 const lamp=new T.PointLight(0xffe2d2,compact?20:35,18,2);lamp.position.set(0,6.35,2);root.add(lamp);
 for(const [k,rows] of batches){const a=new T.InstancedMesh(geo,m[k],rows.length);a.receiveShadow=true;rows.forEach(([x,y,z,w,h,d,ry],i)=>{dummy.position.set(x,y,z);dummy.rotation.set(0,ry,0);dummy.scale.set(w,h,d);dummy.updateMatrix();a.setMatrixAt(i,dummy.matrix);});a.instanceMatrix.needsUpdate=true;a.computeBoundingSphere();root.add(a);}
 // Keep singleton meshes unchanged; group repeated identical geometry/material into one draw.
 for(const {g,material,receiveShadow,rows} of staticInstances.values()){
  const a=rows.length===1?new T.Mesh(g,material):new T.InstancedMesh(g,material,rows.length);a.receiveShadow=receiveShadow;
  rows.forEach(([x,y,z,rx,ry,sx,sy,sz],i)=>{if(rows.length===1){a.position.set(x,y,z);a.rotation.set(rx,ry,0);a.scale.set(sx,sy,sz);}else{dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,0);dummy.scale.set(sx,sy,sz);dummy.updateMatrix();a.setMatrixAt(i,dummy.matrix);}});
  if(rows.length>1){a.instanceMatrix.needsUpdate=true;a.computeBoundingSphere();}root.add(a);
 }
 function cameraLimit(o,dx,dy,dz,wanted){
  let max=wallBoundary.camera(o,dx,dz,wanted);
  if(dy>1e-5)max=Math.min(max,(7.15-o.y)/dy);
  for(const b of cameraBoxes){
   let lo=0,hi=max;
   for(const [p,v,min,upper] of [[o.x,dx,b.x-b.w/2-.23,b.x+b.w/2+.23],[o.y,dy,-.23,b.h+.23],[o.z,dz,b.z-b.d/2-.23,b.z+b.d/2+.23]]){
    if(Math.abs(v)<1e-6){if(p<min||p>upper){hi=-1;break;}}
    else{const a=(min-p)/v,c=(upper-p)/v;lo=Math.max(lo,Math.min(a,c));hi=Math.min(hi,Math.max(a,c));if(hi<lo)break;}
   }
   if(hi>=lo&&hi>=0)max=Math.min(max,Math.max(0,lo-.06));
  }
  return Math.max(.05,max);
 }
 return {root,walkableSurfaces:[{x:0,z:2.5,r:4.1,y:.022},{x:21,z:2.2,r:8.3,y:.024}],obstacles,benches,benchTargets,limit:35.5,spawn:{x:0,z:33.6,heading:Math.PI},door:{id:houseId,x:0,z:35.99,front:{x:0,z:34.15},heading:0,side:-1},wallBoundary,cameraLimit,academyInterior:true,update(){}};
}
