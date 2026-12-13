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
 const m={wall:mat(0xd5cce6),studioWall:mat(0x7253a2,{roughness:.62,emissive:0x5424a1,emissiveIntensity:.11}),studioFrame:mat(0x31243f,{roughness:.55}),dark:mat(0x453b59),floor:mat(0xc4b8d8,{roughness:.38}),tile:mat(0xd3c6e3,{roughness:.42}),trim:mat(0xb79bcb),gold:mat(0xe3bd83,{metalness:.45,roughness:.35}),white:mat(0xf6edf8),lav:mat(0x9e83cf),pink:mat(0xddaacb),seat:mat(0xb19acb),green:mat(0x669b79),pot:mat(0xe9d9ed),screen:mat(0x38304b),light:mat(0xffe4bd,{emissive:0xffce91,emissiveIntensity:1.1}),violet:mat(0xdcc4ff,{emissive:0xa77bea,emissiveIntensity:.95})};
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
  box(i===6?'studioWall':'wall',x,3.8,z,L+.13,7.6,.22,ry);if(i!==6){box('dark',x,.34,z,L,.68,.3,ry);box('gold',x,.72,z,L,.055,.33,ry);box('trim',x,5.8,z,L,.23,.30,ry);box('light',x,5.98,z,L,.075,.34,ry);}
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
 // Violet performance floor, brighter than a black-box studio; fixed wash + real nearby lights.
 const danceMat=mat(0x75618e,{roughness:.30,metalness:.08,emissive:0x5930a0,emissiveIntensity:.14});
 const cv=document.createElement('canvas');cv.width=512;cv.height=512;const ctx=cv.getContext('2d');
 if(ctx){
  // Long violet wash fading away from the mirror, painted into material (not a fake reflected image).
  const base=ctx.createLinearGradient(0,0,512,0);base.addColorStop(0,'#9665da');base.addColorStop(.035,'#b18ae9');base.addColorStop(.12,'#8663bd');base.addColorStop(.30,'#76609f');base.addColorStop(.68,'#72628f');base.addColorStop(1,'#8273a2');ctx.fillStyle=base;ctx.fillRect(0,0,512,512);
  for(const flip of [false,true]){const v=ctx.createLinearGradient(0,flip?512:0,0,flip?0:512);v.addColorStop(0,'rgba(197,119,255,.48)');v.addColorStop(.035,'rgba(168,81,255,.22)');v.addColorStop(.18,'rgba(130,60,220,0)');ctx.fillStyle=v;ctx.fillRect(0,0,512,512);}
  const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=compact?1:4;danceMat.map=tex;danceMat.color.set(0xffffff);
 }
 const danceFloor=new T.Mesh(new T.PlaneGeometry(danceDepth,mirrorWidth),danceMat);
 danceFloor.name='Violet satin neon practice floor';danceFloor.rotation.x=-Math.PI/2;danceFloor.position.set(mirrorX+danceDepth/2,.008,0);danceFloor.receiveShadow=true;root.add(danceFloor);
 // Layered soft neon: broad dim halo with a narrow bright core, flat against the floor.
 function floorOutline(inset,width,color,opacity,y){
  const ox=danceDepth/2-inset,oz=mirrorWidth/2-inset,ix=ox-width,iz=oz-width,g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute([-ox,0,-oz,ox,0,-oz,ox,0,oz,-ox,0,oz,-ix,0,-iz,ix,0,-iz,ix,0,iz,-ix,0,iz],3));
  g.setIndex([0,4,1,1,4,5,1,5,2,2,5,6,2,6,3,3,6,7,3,7,0,0,7,4]);g.computeVertexNormals();
  const o=new T.Mesh(g,new T.MeshBasicMaterial({color,opacity,transparent:opacity<1,depthWrite:opacity===1,toneMapped:false,side:T.DoubleSide}));o.position.set(mirrorX+danceDepth/2,y,0);root.add(o);return o;
 }
 floorOutline(.07,.39,0x9c46ff,.16,.011).name='Floor neon soft halo';
 floorOutline(.15,.22,0xb17bff,.24,.012).name='Floor neon inner halo';
 floorOutline(.21,.055,0xe6c4ff,1,.014).name='Floor neon luminous core';
 let mirror;
 if(Reflector){
  try{
   mirror=new Reflector(new T.PlaneGeometry(mirrorWidth,mirrorHeight),{color:0x808080,textureWidth:compact?1024:1536,textureHeight:compact?768:1152,clipBias:.003,multisample:0});
   // Keep the projective reflection matrix and reflected image on the same frame as the main camera.
   // Reflector already renders only when drawn and skips back-facing views; do not time-throttle it.
   // Sharpen reflection silhouettes with a bounded higher-resolution target; keep zero MSAA.
  }catch(error){console.warn('Academy live mirror unavailable',error);mirror=null;}
 }
 if(!mirror){mirror=new T.Mesh(new T.PlaneGeometry(mirrorWidth,mirrorHeight),mat(0xb9b9cf,{roughness:.16,metalness:.55}));}
 mirror.name='Academy full-height dance mirror';mirror.position.set(mirrorX,3.8,0);mirror.rotation.y=Math.PI/2;root.add(mirror);
 // Continuous dark backing + purple neon perimeter around the single mirror; no divisions.
 for(const z of [-mirrorWidth/2-.12,mirrorWidth/2+.12])box('studioFrame',-35.72,3.8,z,.20,7.6,.24);
 for(const y of [.085,7.515])box('studioFrame',-35.72,y,0,.20,.17,mirrorWidth+.45);
 // LED housing and luminous core are individual thin rectangular strips, no postprocessing required.
 const ledHalo=new T.MeshBasicMaterial({color:0x943bff,transparent:true,opacity:.30,depthWrite:false,toneMapped:false});
 const ledCore=new T.MeshBasicMaterial({color:0xe8caff,toneMapped:false});
 const ledGlow=new T.MeshBasicMaterial({color:0xbb75ff,toneMapped:false});
 function neonBar(x,y,z,w,h,d){for(const [material,factor,shift] of [[ledHalo,3.5,0],[ledGlow,1.7,.009],[ledCore,1,.018]]){const o=new T.Mesh(geo,material);o.position.set(x+shift,y,z);o.scale.set(w,h>d?h:h*factor,h>d?d*factor:d);root.add(o);}}
 for(const z of [-mirrorWidth/2-.03,mirrorWidth/2+.03])neonBar(-35.59,3.8,z,.035,7.42,.045);
 for(const y of [.10,7.50])neonBar(-35.59,y,0,.035,.045,mirrorWidth+.10);
 // Dark upper header keeps the studio silhouette distinct while the rest of the ceiling stays unchanged.
 box('studioFrame',-35.65,7.40,0,.13,.34,mirrorWidth+.60);
 // Actual local illumination on floor, avatars, mirror surroundings. No shadow maps, no global dimming.
 const lightZ=compact?[-15,0,15]:[-18,-9,0,9,18];
 for(const z of lightZ){const lamp=new T.PointLight(0x9a52ff,compact?115:95,17,2);lamp.name='Studio violet floor wash';lamp.position.set(-32.5,2.9,z);lamp.castShadow=false;root.add(lamp);}
 const fill=new T.PointLight(0xc7a8ff,compact?95:125,21,2);fill.name='Studio soft character fill';fill.position.set(-20,5.8,0);fill.castShadow=false;root.add(fill);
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
