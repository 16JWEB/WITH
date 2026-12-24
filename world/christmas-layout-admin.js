import {CANAL_HOUSING_LOT} from './starlight-canal.mjs?v=14-house-swap';
import {sledWalkGuards} from './winter-sled-layout.mjs?v=2';
import {ferrisStairRoute} from './ferris-stair-route.mjs?v=1';
// Administrator-only Christmas layout snapshot. Released builders are not modified.
// Christmas-only southwest rink: Three.js +Z is south.
export const ADMIN_MAP_LIMIT=108,ADMIN_DISTRICT_SIZE=72;
export const RINK=Object.freeze({minX:-19,maxX:19,minZ:52.25,maxZ:87.25});
// Keep the outer snow corridor open; lanterns sit toward the map boundary.
export function rinkLanterns(){
 const lamps=[],add=(x,z)=>lamps.push({x,z,festival:false});
 for(const x of [-37,37])for(const z of [48,64,80,96])add(x,z);
 for(const z of [28,44,94])add(0,z);
 return lamps;
}
export function southwestTree(o){return overlapsRink(o,4);}
export function overlapsRink(o,r=0){return o.x+r>RINK.minX&&o.x-r<RINK.maxX&&o.z+r>RINK.minZ&&o.z-r<RINK.maxZ;}
const RINK_FLOOR_Y=.052;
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
 const plane=new T.Mesh(new T.PlaneGeometry(w,d),material);plane.name='Ice surface';plane.rotation.x=-Math.PI/2;plane.position.set(cx,RINK_FLOOR_Y,cz);plane.receiveShadow=true;root.add(plane);
 const edgeMat=new T.MeshStandardMaterial({color:0xe1f2fa,roughness:.58});
 for(const [x,z,ww,dd] of [[cx,RINK.minZ+.09,w,.18],[cx,RINK.maxZ-.09,w,.18],[RINK.minX+.09,cz,.18,d],[RINK.maxX-.09,cz,.18,d]]){const edge=new T.Mesh(new T.PlaneGeometry(ww,dd),edgeMat);edge.rotation.x=-Math.PI/2;edge.position.set(x,.056,z);edge.receiveShadow=true;root.add(edge);}
 return root;
}

// Christmas Village v2: handcrafted ruffled boughs, layered snow and paved winter plaza.
// Navigation remains flat at y=0. Decorative micro-relief is visual only.
export function winterLayout(){
 // Open plaza: remove all peripheral evergreens; keep the separate hero tree.
 const trees=[],lamps=[];
 // One orb above the center of each plaza approach, not two along its sides.
 for(const z of [-20,20])lamps.push({x:0,z,festival:true});
 for(const x of [-20,20])lamps.push({x,z:0,festival:true});
 // Two distinct bypass roads flank the central rink; each gets only one centerline.
 for(const x of [-37,37])for(const z of [48,64,80,94])lamps.push({x,z,festival:false});
 for(const z of [28,44,94])lamps.push({x:0,z,festival:false});
 for(const z of [-30,-50,-70,-85])lamps.push({x:0,z,festival:false});
 for(const x of [-55,55])lamps.push({x,z:0,festival:false});
 const gifts=Array.from({length:14},(_,i)=>{const a=i*Math.PI*2/14+.13,r=14.2+(i%3)*.54,w=(.67+(i%4)*.17)*1.5,d=(.64+((i+2)%3)*.19)*1.5,h=(.57+(i%5)*.17)*1.5;return {x:Math.cos(a)*r,z:Math.sin(a)*r,w,d,h,yaw:a+.35*(i%2?1:-1),color:i%5};});
 return {trees,lamps,gifts,tree:{x:0,z:0,r:4.05*HERO_TREE_SCALE,height:13.48*HERO_TREE_SCALE},spawn:{x:0,z:106,heading:Math.PI},limit:ADMIN_MAP_LIMIT};
}
const TAU=Math.PI*2;
export const HERO_TREE_SCALE=3;
const HERO_PLAZA_SCALE=2;
const PROFILE=[[0,.75],[.055,.97],[.15,1],[.30,.91],[.47,.73],[.68,.48],[.84,.24],[1,.022]];
function profile(y){for(let i=1;i<PROFILE.length;i++)if(y<=PROFILE[i][0]){const [a,r]=PROFILE[i-1],[b,s]=PROFILE[i];return r+(s-r)*((y-a)/(b-a));}return .022;}
function ruffle(a,y){return 1+(.075*Math.cos(a*9)+.035*Math.sin(a*17+.6))*(1-y);}
export function branchRadius(a,y){return profile(y)*ruffle(a,y);}
function boughGeometry(T,snow=false,N=48,M=16){
 const positions=[],colors=[],indices=[];
 for(let j=0;j<=M;j++)for(let i=0;i<=N;i++){
  const a=i/N*TAU,edge=.34+.075*Math.sin(a*9+.4)+.028*Math.sin(a*17),y=snow?edge+(1-edge)*j/M:j/M;
  const r=branchRadius(a,y)+(snow?.018:0),yy=y+(snow?.022:0)+.027*Math.sin(a*9)*(1-y);
  positions.push(Math.cos(a)*r,yy,Math.sin(a)*r);
  const shade=snow?.94+.05*y+.025*Math.sin(a*9):.78+.20*y+.045*Math.cos(a*9);
  colors.push(shade,shade,shade);
 }
 for(let j=0;j<M;j++)for(let i=0;i<N;i++){const a=j*(N+1)+i,b=a+1,c=a+N+1,d=c+1;indices.push(a,c,b,b,c,d);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();
 // Weld the duplicated radial seam normals without affecting the stable UV-free silhouette.
 const n=g.getAttribute('normal');for(let j=0;j<=M;j++){const a=j*(N+1),b=a+N,x=n.getX(a)+n.getX(b),y=n.getY(a)+n.getY(b),z=n.getZ(a)+n.getZ(b),l=Math.hypot(x,y,z)||1;n.setXYZ(a,x/l,y/l,z/l);n.setXYZ(b,x/l,y/l,z/l);}g.computeBoundingSphere();return g;
}
function lampDistanceBrightness(distance){
 const u=Math.max(0,Math.min(1,(60-distance)/54));
 return .22+.78*u*u*(3-2*u);
}
function createLampController(T,root,lamps,count,height,compact){
 const range=40,power=90,slots=Array.from({length:count},()=>{
  const light=new T.PointLight(0xff923c,0,range,2);light.castShadow=false;root.add(light);
  return {light,id:-1,next:-1,level:0};
 });
 const ranked=lamps.map((lamp,id)=>({id,score:0})),desired=new Set();
 let lastTime=-1,lastSelect=-Infinity;
 function distance(id,p){const l=lamps[id];return Math.hypot(l.x-p.x,l.z-p.z);}
 function weight(id,p){const a=Math.max(0,Math.min(1,(range-distance(id,p))/(range-12)));return a*a*(3-2*a);}
 function relocate(slot,id){slot.id=id;const lamp=lamps[id];if(lamp)slot.light.position.set(lamp.x,height,lamp.z);}
 function update(time,p,festival=1){
  if(!p||!Number.isFinite(time))return;
  const first=lastTime<0,dt=first?0:Math.min(.1,Math.max(0,time-lastTime));lastTime=time;
  if(first||time-lastSelect>=(compact?.18:.12)){
   lastSelect=time;
   for(const item of ranked){const held=slots.some(s=>s.id===item.id&&s.next===item.id);item.score=distance(item.id,p)-(held?2:0);}
   ranked.sort((a,b)=>a.score-b.score||a.id-b.id);
   desired.clear();for(let i=0;i<Math.min(count,ranked.length);i++)desired.add(ranked[i].id);
   for(const slot of slots){slot.next=desired.has(slot.id)?slot.id:-1;if(slot.next!==-1)desired.delete(slot.next);}
   for(const slot of slots)if(slot.next===-1&&desired.size){slot.next=desired.values().next().value;desired.delete(slot.next);}
  }
  for(const slot of slots){
   if(first||slot.id<0){if(slot.next>=0){relocate(slot,slot.next);slot.level=first?weight(slot.id,p):0;}}
   if(slot.id!==slot.next){
    // Never move a lit source: dim at the old lantern, then relight at the new one.
    slot.level=Math.max(0,slot.level-dt/.35);
    if(slot.level===0&&slot.next>=0)relocate(slot,slot.next);
   }else if(slot.id>=0){
    const target=weight(slot.id,p);
    slot.level+=(target-slot.level)*(1-Math.exp(-5*dt));
   }
   slot.light.intensity=power*slot.level*festival;
  }
 }
 return {update};
}
// Warm ivory highlands, cool slate maria; preserve luminance detail and a little native color.
export function moonSurfaceColor(l,r=l,g=l,b=l){
 const q=Math.max(0,Math.min(255,l)),t=Math.max(0,Math.min(1,(q-65)/155)),s=t*t*(3-2*t);
 const light=108+.58*q,clamp=v=>Math.round(Math.max(0,Math.min(255,v)));
 return [clamp(light-9+20*s+.20*(r-q)),clamp(light-4+9*s+.20*(g-q)),clamp(light+10-17*s+.20*(b-q))];
}
function moonSurfacePixels(){
 const w=256,h=128,data=new Uint8Array(w*h*4),tau=Math.PI*2;
 // Project the near-side maria and impact craters onto the sphere facing the village.
 const len=Math.hypot(65,-94,180),nx=65/len,ny=-94/len,nz=180/len;
 const el=Math.hypot(nx,nz),ex=nz/el,ez=-nx/el,ux=ny*ez,uy=nz*ex-nx*ez,uz=-ny*ex;
 const maria=[[-.32,.30,.30,.23,37],[.08,.42,.22,.19,30],[.30,.18,.24,.30,39],[-.42,-.10,.24,.32,31],[.06,-.16,.20,.15,23],[.52,-.35,.13,.17,20],[-.16,-.45,.17,.11,17]];
 let seed=7139;function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
 const craters=Array.from({length:42},()=>{const a=rand()*tau,r=Math.sqrt(rand())*.94;return [Math.cos(a)*r,Math.sin(a)*r,.018+rand()*.055,5+rand()*9];});
 craters.push([-.22,-.58,.088,13],[.35,-.12,.053,12],[.12,.61,.06,9]);
 const clamp=(x)=>Math.max(0,Math.min(1,x)),smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const phi=(i+.5)/w*tau,theta=(1-(j+.5)/h)*Math.PI;
  const sx=-Math.cos(phi)*Math.sin(theta),sy=Math.cos(theta),sz=Math.sin(phi)*Math.sin(theta);
  const facing=sx*nx+sy*ny+sz*nz,x=sx*ex+sz*ez,y=sx*ux+sy*uy+sz*uz;
  const n=Math.sin(sx*29+sy*16+sz*11)*Math.sin(sz*31-sy*19)+.45*Math.sin(sy*65+sx*39)*Math.cos(sz*49);
  let v=240+n*4;
  const near=smooth(facing*5);
  for(const [cx,cy,rx,ry,depth] of maria){
   const d=Math.hypot((x-cx)/rx,(y-cy)/ry)+n*.14;
   v-=depth*.42*(1-smooth((d-.35)/.9))*near;
  }
  for(const [cx,cy,r,depth] of craters){
   const d=Math.hypot(x-cx,y-cy)/r;
   if(d>1.35)continue;
   const bowl=1-smooth(d/.85),rim=Math.max(0,1-Math.abs(d-.93)/.27);
   v+=near*(-depth*.45*bowl+depth*.34*rim);
  }
  v-=7*(1-Math.max(0,facing));
  const k=(j*w+i)*4,q=Math.round(Math.max(155,Math.min(245,v)));
  const [r,g,b]=moonSurfaceColor((q-155)*2.7+35);data[k]=r;data[k+1]=g;data[k+2]=b;data[k+3]=255;
 }
 return {w,h,data};
}
function floatingOrbLayout(rink){
 const z=(rink.minZ+rink.maxZ)/2,w=rink.maxX-rink.minX;
 return Array.from({length:5},(_,i)=>({x:rink.minX+w*(i+1)/6,z,y:14.5,phase:i*.82}));
}
// One shared three-layer particle system for the rink and former street lamps.
export const STREET_ORB_HEIGHT=7,STREET_ORB_SCALE=.60;
export function energyOrbLayout(rink,lamps){
 return [...floatingOrbLayout(rink).map(p=>({...p,scale:1,central:true})),...lamps.map((p,i)=>({x:p.x,z:p.z,y:STREET_ORB_HEIGHT,phase:(i+5)*.82,scale:STREET_ORB_SCALE,central:false}))];
}
const ORB_DETAIL={
 mobile:[{counts:[12,8,9],interval:0},{counts:[7,5,6],interval:0},{counts:[4,3,3],interval:.16},{counts:[2,2,2],interval:.65}],
 pc:[{counts:[18,12,14],interval:0},{counts:[11,7,8],interval:0},{counts:[6,4,4],interval:.12},{counts:[2,2,2],interval:.65}]
};
export function energyOrbDetail(p,d,mobile){
 const levels=ORB_DETAIL[mobile?'mobile':'pc'];
 return levels[p.central?0:d<=(mobile?26:35)?1:d<=(mobile?55:70)?2:3];
}
function buildFloatingOrbs(T,root,glowTex,rink,mobile,lamps){
 const group=new T.Group();group.name='Shared golden energy wisps';root.add(group);
 const layout=energyOrbLayout(rink,lamps),n=layout.length,dummy=new T.Object3D();
 const poolMat=new T.MeshBasicMaterial({color:0xffb75a,map:glowTex,transparent:true,opacity:.38,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 const plane=new T.PlaneGeometry(26,26);plane.rotateX(-Math.PI/2);
 // Central rink pools keep the original size and appearance. Street pools are built below.
 const pools=new T.InstancedMesh(plane,poolMat,5);pools.name='Golden ice illumination';pools.renderOrder=2;group.add(pools);
 layout.slice(0,5).forEach((p,i)=>{dummy.position.set(p.x,.067,p.z);dummy.updateMatrix();pools.setMatrixAt(i,dummy.matrix);});pools.instanceMatrix.needsUpdate=true;pools.computeBoundingSphere();
 function cloud(name,layer,size,color,opacity){
  const capacity=layout.reduce((sum,p)=>sum+energyOrbDetail(p,0,mobile).counts[layer],0);
  const geometry=new T.BufferGeometry(),position=new T.BufferAttribute(new Float32Array(capacity*3),3),colors=new T.BufferAttribute(new Float32Array(capacity*3),3),scale=new T.BufferAttribute(new Float32Array(capacity),1);
  for(const a of [position,colors,scale])a.setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position',position);geometry.setAttribute('color',colors);geometry.setAttribute('orbScale',scale);geometry.setDrawRange(0,0);
  const mat=new T.PointsMaterial({color:0xffffff,vertexColors:true,map:glowTex,size,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});
  mat.onBeforeCompile=shader=>{shader.vertexShader='attribute float orbScale;\n'+shader.vertexShader.replace('gl_PointSize = size;','gl_PointSize = size * orbScale;');};
  mat.customProgramCacheKey=()=> 'with-energy-orb-scale-v1';
  const mesh=new T.Points(geometry,mat);mesh.name=name;mesh.frustumCulled=false;group.add(mesh);
  return {geometry,position,colors,scale,mat,tint:new T.Color(color),capacity};
 }
 const clouds=[cloud('Translucent amber energy mist',0,3.7,0xffb647,.34),cloud('Flowing warm inner light',1,1.8,0xffe6a1,.52),cloud('Golden drifting sparks',2,.53,0xffe8ab,.78)];
 const cache=layout.map(p=>({last:-Infinity,counts:[0,0,0],layers:energyOrbDetail(p,0,mobile).counts.map(n=>new Float32Array(n*3))}));
 const cursors=[0,0,0],visibility=new Uint8Array(n).fill(1);let last=-Infinity;
 for(let i=0;i<n;i++){const p=layout[i],state=cache[i];state.wasVisible=true;state.colors=state.layers.map((a,layer)=>{const out=new Float32Array(a.length),c=clouds[layer];for(let j=0;j<a.length/3;j++){const v=.66+.34*(.5+.5*Math.sin((i*(a.length/3)+j)*2.39996));out.set([c.tint.r*v,c.tint.g*v,c.tint.b*v],j*3);}return out;});}
 function update(t,festival=1,player,visible){
  const f=Math.max(0,Math.min(1,festival));poolMat.opacity=.12+.26*f;clouds[0].mat.opacity=.15+.19*f;clouds[1].mat.opacity=.21+.31*f;clouds[2].mat.opacity=.28+.50*f;
  if(!Number.isFinite(t))return;let viewChanged=false,active=0;for(let i=0;i<n;i++){const p=layout[i],on=typeof visible!=='function'||visible(p.x,p.y,p.z,p.scale*5.5);if(Number(on)!==visibility[i])viewChanged=true;visibility[i]=Number(on);if(on)active++;}
  if(!viewChanged&&t-last<(mobile?1/30:1/45))return;last=t;cursors.fill(0);
  for(let i=0;i<n;i++){
   const p=layout[i],state=cache[i];if(!visibility[i]){state.wasVisible=false;continue;}const distance=player?Math.hypot(p.x-player.x,p.z-player.z):0,detail=energyOrbDetail(p,distance,mobile);
   const changed=detail.counts!==state.counts;
   if(changed||!state.wasVisible||t-state.last>=detail.interval){
    state.last=t;state.counts=detail.counts;
    const s=p.scale,bob=(.38*Math.sin(t*1.15+p.phase)+.12*Math.sin(t*2.4+p.phase*1.7))*s,cy=p.y+bob;
    for(let layer=0;layer<3;layer++){
     const count=detail.counts[layer],a=state.layers[layer];
     for(let j=0;j<count;j++){
      const seed=j*2.39996+i*1.73,rise=(j/count+t*(layer===2?.25:.12)+i*.17)%1;
      const y=(rise-.5)*(layer===2?4.2:layer===0?3.5:2.25),envelope=Math.pow(Math.max(0,1-Math.pow(Math.abs(rise-.5)*2,1.7)),.65);
      const angle=seed+t*(layer===1?-.9:.65)+y*1.4,r=(layer===0?1.02:layer===1?.50:1.18)*envelope*(.54+.42*(.5+.5*Math.sin(seed+t*.8))),drift=.16*Math.sin(t*1.7+seed+y);
      a[j*3]=p.x+(Math.cos(angle)*r+drift)*s;a[j*3+1]=cy+y*s;a[j*3+2]=p.z+(Math.sin(angle)*r+.13*Math.cos(t*1.2+seed))*s;
     }
    }
   }
   state.wasVisible=true;
   for(let layer=0;layer<3;layer++){
    const c=clouds[layer],count=state.counts[layer],a=state.layers[layer],k=cursors[layer];cursors[layer]+=count;
    c.position.array.set(a.subarray(0,count*3),k*3);c.colors.array.set(state.colors[layer].subarray(0,count*3),k*3);c.scale.array.fill(p.scale,k,k+count);
   }
  }
  for(let k=0;k<3;k++){const c=clouds[k],count=cursors[k];c.geometry.setDrawRange(0,count);if(count)for(const attr of [c.position,c.colors,c.scale]){attr.clearUpdateRanges();attr.addUpdateRange(0,count*attr.itemSize);attr.needsUpdate=true;}}group.userData.activeOrbs=active;group.userData.totalOrbs=n;
 }
 update(0,1,{x:0,z:70});return {update,count:n};
}
function festiveOrnamentLayout(tiers,branchRadius){
 const out=[],tau=Math.PI*2;
 tiers.forEach((l,j)=>{
  const n=12-j,k=j<4?4:j<6?3:2;
  for(let i=0;i<k;i++){
   // Halfway between existing bauble angles. Match the actual tier's Y rotation.
   const slot=Math.floor((i+.5)*n/k),a=(slot+.93)*tau/n+j*.39,local=a+j*.39;
   const u=.135,r=branchRadius(local,u)*l.r+.09;
   const anchorY=l.y+(u+.027*Math.sin(local*9)*(1-u))*l.h;
   const scale=1.12-j*.045,kind=out.length%4;
   out.push({kind,x:Math.cos(a)*r,z:Math.sin(a)*r,y:anchorY-.36*scale,yaw:Math.PI/2-a,scale,anchorY,tier:j});
  }
 });
 return out;
}
function addFestiveOrnaments(T,root,tiers,std,branchRadius){
 const layout=festiveOrnamentLayout(tiers,branchRadius),dummy=new T.Object3D();
 // Bake colors and pieces into one geometry per ornament type. No extra per-piece draws.
 function combine(parts){
  const p=[],n=[],c=[];
  for(const {geo,color} of parts){
   const g=geo.index?geo.toNonIndexed():geo;
   const pos=g.getAttribute('position'),nor=g.getAttribute('normal'),vc=g.getAttribute('color'),tint=new T.Color(color);
   for(let i=0;i<pos.count;i++){
    p.push(pos.getX(i),pos.getY(i),pos.getZ(i));n.push(nor.getX(i),nor.getY(i),nor.getZ(i));
    c.push(vc?vc.getX(i):tint.r,vc?vc.getY(i):tint.g,vc?vc.getZ(i):tint.b);
   }
   if(g!==geo)g.dispose();geo.dispose();
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.computeBoundingSphere();return g;
 }
 const piece=(geo,color)=>({geo,color});
 const red=0xd82b37,white=0xfff4e7,gold=0xe9b94f;
 const hanger=()=>piece(new T.CylinderGeometry(.012,.012,.16,5).translate(0,.37,0),0xd8ac57);
 // Candy cane: a straight stem and a curved hook with helical red/cream candy stripes.
 const curve=new T.CurvePath(),v=(x,y)=>new T.Vector3(x,y,0);
 curve.add(new T.LineCurve3(v(-.13,-.35),v(-.13,.15)));
 const hook=[];for(let i=0;i<=12;i++){const a=Math.PI-i*Math.PI/12;hook.push(v(.13*Math.cos(a),.15+.13*Math.sin(a)));}
 curve.add(new T.CatmullRomCurve3(hook));
 const candy=new T.TubeGeometry(curve,56,.055,8,false);
 const uv=candy.getAttribute('uv'),colors=new Float32Array(uv.count*3),rcol=new T.Color(red),wcol=new T.Color(white);
 for(let i=0;i<uv.count;i++){const f=(uv.getX(i)*6.5+uv.getY(i))%1,col=f<.48?rcol:wcol;colors.set([col.r,col.g,col.b],i*3);}
 candy.setAttribute('color',new T.BufferAttribute(colors,3));
 const candyGeo=combine([piece(candy,white),hanger()]);
 // Bow: two softly rounded folded loops, center knot, and angled ribbon tails.
 const bowParts=[hanger()];
 for(const side of [-1,1]){
  const shape=new T.Shape();shape.moveTo(0,0);shape.bezierCurveTo(side*.12,.20,side*.38,.24,side*.38,.10);shape.bezierCurveTo(side*.39,-.14,side*.16,-.14,0,0);shape.closePath();
  const g=new T.ExtrudeGeometry(shape,{depth:.065,bevelEnabled:true,bevelThickness:.025,bevelSize:.023,bevelSegments:1,steps:1,curveSegments:6});g.translate(0,.11,-.032);bowParts.push(piece(g,side===1?0xc61e34:0xe44750));
  const tail=new T.Shape();tail.moveTo(-.07,0);tail.lineTo(.07,0);tail.lineTo(.09,-.35);tail.lineTo(0,-.28);tail.lineTo(-.09,-.35);tail.closePath();
  const t=new T.ExtrudeGeometry(tail,{depth:.03,bevelEnabled:false,steps:1});t.rotateZ(side*.35);t.translate(side*.045,.10,-.03);bowParts.push(piece(t,0xc82b3d));
 }
 bowParts.push(piece(new T.SphereGeometry(1,10,7).scale(.085,.10,.075).translate(0,.11,.06),0xf05a55));
 const bowGeo=combine(bowParts);
 // Snowflake: six branches and two tips on each, thin dimensional silver-white crystal.
 const snowParts=[hanger()];
 function stick(x1,y1,x2,y2,width,color){
  const len=Math.hypot(x2-x1,y2-y1),g=new T.BoxGeometry(width,len,.045);
  g.rotateZ(Math.atan2(-(x2-x1),y2-y1));g.translate((x1+x2)/2,(y1+y2)/2,0);return piece(g,color);
 }
 for(let i=0;i<6;i++){
  const a=i*Math.PI/3,dx=Math.sin(a),dy=Math.cos(a);
  snowParts.push(stick(0,0,dx*.30,dy*.30,.045,0xe6f4ff));
  for(const side of [-1,1]){
   const b=a+side*Math.PI/3;
   snowParts.push(stick(dx*.17,dy*.17,dx*.17+Math.sin(b)*.12,dy*.17+Math.cos(b)*.12,.035,0xbad9ee));
  }
 }
 snowParts.push(piece(new T.SphereGeometry(.064,8,6),0xf7fbff));
 const snowGeo=combine(snowParts);
 // Golden bell with a flared lip, clapper, and a small red ribbon at its cap.
 const profile=[[.035,.25],[.09,.24],[.14,.17],[.16,.02],[.20,-.16],[.25,-.22],[.25,-.25],[.19,-.25],[.18,-.20]].map(([x,y])=>new T.Vector2(x,y));
 const bellGeo=combine([piece(new T.LatheGeometry(profile,16),gold),piece(new T.TorusGeometry(.22,.023,6,16).rotateX(Math.PI/2).translate(0,-.22,0),0xffdb75),piece(new T.SphereGeometry(.065,10,7).translate(0,-.28,0),0xc18b31),piece(new T.SphereGeometry(1,8,6).scale(.11,.045,.05).translate(0,.25,.06),red),hanger()]);
 const geos=[candyGeo,bowGeo,snowGeo,bellGeo],names=['Striped candy canes','Velvet Christmas bows','Silver snowflakes','Golden Christmas bells'];
 const mats=[std(0xffffff,{vertexColors:true,roughness:.38}),std(0xffffff,{vertexColors:true,roughness:.64}),std(0xffffff,{vertexColors:true,roughness:.36,emissive:0x203a4b,emissiveIntensity:.12}),std(0xffffff,{vertexColors:true,metalness:.48,roughness:.3})];
 for(let k=0;k<4;k++){
  const ls=layout.filter(o=>o.kind===k),mesh=new T.InstancedMesh(geos[k],mats[k],ls.length);mesh.name=names[k];mesh.castShadow=false;mesh.receiveShadow=true;
  ls.forEach((o,i)=>{dummy.position.set(o.x,o.y,o.z);dummy.rotation.set(0,o.yaw,0);dummy.scale.setScalar(o.scale);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);});
  mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();root.add(mesh);
 }
 return layout.length;
}
export function buildChristmas(T){
 const root=new T.Group();root.name='Christmas Village · winter plaza';
 const {trees,lamps,gifts,tree,spawn,limit}=winterLayout(),obstacles=[],benches=[],benchTargets=[];
 let seed=12537;function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
 const std=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.88,...extra});
 const snowCap=std(0xf3f8ff),path=std(0x9da5b0),plaza=std(0xb1b4bf),border=std(0x858d9d),wood=std(0x795744),pine=std(0xffffff,{vertexColors:true,side:T.DoubleSide}),pineSnow=std(0xe7f3ff,{vertexColors:true,side:T.DoubleSide}),iron=std(0x313b50,{metalness:.35,roughness:.53}),gold=std(0xd5a450,{metalness:.48,roughness:.35}),glass=new T.MeshBasicMaterial({color:0xe99a45,toneMapped:false});
 function add(geo,mat,x,y,z,shadow=true){const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=shadow;m.receiveShadow=true;root.add(m);return m;}
 function flat(geo,mat,x,z,y=.012){const m=add(geo,mat,x,y,z,false);m.rotation.x=-Math.PI/2;return m;}
 // Fine snow grain and large-scale color variation are independent of collision height.
 const grain=new Uint8Array(128*128*4);
 for(let i=0;i<128*128;i++){const v=225+Math.floor(rand()*24);grain.set([v,v,Math.min(255,v+4),255],i*4);}
 const snowMap=new T.DataTexture(grain,128,128,T.RGBAFormat);snowMap.colorSpace=T.SRGBColorSpace;snowMap.wrapS=snowMap.wrapT=T.RepeatWrapping;snowMap.repeat.set(163,163);snowMap.magFilter=T.LinearFilter;snowMap.minFilter=T.LinearMipmapLinearFilter;snowMap.generateMipmaps=true;snowMap.needsUpdate=true;
 const groundGeo=new T.PlaneGeometry(420,420,186,186),gp=groundGeo.getAttribute('position'),gc=[];
 for(let i=0;i<gp.count;i++){const x=gp.getX(i),z=gp.getY(i),v=.91+.045*Math.sin(x*.29+z*.21)+.035*Math.cos(z*.61-x*.16);gc.push(v,v+.015,Math.min(1,v+.045));}
 groundGeo.setAttribute('color',new T.Float32BufferAttribute(gc,3));flat(groundGeo,std(0xf1f6ff,{map:snowMap,vertexColors:true}),0,0,0).name='Snow terrain';
 flat(new T.PlaneGeometry(6.2,49),border,0,0,.006);
 flat(new T.PlaneGeometry(5.6,49),path,0,0,.012);
 flat(new T.PlaneGeometry(49,6.2),border,0,0,.0065);
 flat(new T.PlaneGeometry(49,5.6),path,0,0,.013);
 // Pedestrian spur from the east plaza road to the relocated northeast cottage's south-facing door.
 // Test cottage access is supplied by the district roads.
 flat(new T.CircleGeometry(9.05*HERO_PLAZA_SCALE,112),border,0,0,.019);
 flat(new T.CircleGeometry(8.72*HERO_PLAZA_SCALE,112),plaza,0,0,.024);
 flat(new T.RingGeometry(8.40*HERO_PLAZA_SCALE,8.56*HERO_PLAZA_SCALE,112),std(0xc8c1b7),0,0,.030);
 flat(new T.RingGeometry(5.38*HERO_PLAZA_SCALE,5.54*HERO_PLAZA_SCALE,112),std(0xa3998e),0,0,.030);
 const dummy=new T.Object3D(),box=new T.BoxGeometry(1,1,1),sphere=new T.SphereGeometry(1,16,10);
 function put(batch,i,x,y,z,sx,sy,sz,ry=0){dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.rotation.set(0,ry,0);dummy.updateMatrix();batch.setMatrixAt(i,dummy.matrix);}
 function batch(geo,mat,count,shadow=false){const b=new T.InstancedMesh(geo,mat,count);b.castShadow=shadow;b.receiveShadow=true;root.add(b);return b;}
 const stoneColors=[0xb5b6bd,0xc3c0bf,0xa9afb9,0xd0cbc5,0xb6b2b5].map(c=>new T.Color(c));
 const tiles=[];let originalTileCount=0;
 for(let p=-24;p<=24;p+=.78){
  for(let i=0;i<6;i++)if(Math.hypot((i-2.5)*.77,p)>9.2)originalTileCount+=2;
  for(let i=0;i<7;i++){const q=(i-3)*.77;if(Math.hypot(q,p)>9.2*HERO_PLAZA_SCALE)tiles.push([q,p,.732,.732,0],[p,q,.732,.732,0]);}
 }
 const pavement=batch(box,std(0xffffff),tiles.length);
 const beforeTileSeed=seed;
 tiles.forEach(([x,z,w,d],i)=>{put(pavement,i,x,.025,z,w,.027,d);pavement.setColorAt(i,stoneColors[Math.floor(rand()*stoneColors.length)]);});
 seed=beforeTileSeed;for(let i=0;i<originalTileCount;i++)rand();
 // Concentric cut-stone plaza pavers in a single indexed mesh, with genuine grout gaps.
 const pp=[],pc=[],pi=[];
 for(let r0=.68;r0<8.30;r0+=.70){const r1=Math.min(r0+.65,8.34),n=Math.max(8,Math.round(TAU*(r0+r1)*.5/.82));
  for(let i=0;i<n;i++){const a=TAU*(i+(Math.round(r0/.7)%2)*.5)/n+.013,b=a+TAU/n-.026,k=pp.length/3,c=stoneColors[Math.floor(rand()*stoneColors.length)];for(const [r,t] of [[r0,a],[r1,a],[r1,b],[r0,b]]){pp.push(Math.cos(t)*r*HERO_PLAZA_SCALE,.033+rand()*.002,Math.sin(t)*r*HERO_PLAZA_SCALE);pc.push(c.r,c.g,c.b);}pi.push(k,k+2,k+1,k,k+3,k+2);}
 }
 const pg=new T.BufferGeometry();pg.setAttribute('position',new T.Float32BufferAttribute(pp,3));pg.setAttribute('color',new T.Float32BufferAttribute(pc,3));pg.setIndex(pi);pg.computeVertexNormals();add(pg,std(0xffffff,{vertexColors:true}),0,0,0,false);
 // Wind-shaped banks along paths, outside the walkable path and clear building plots.
 const banks=[];for(let i=0;i<32;i++){const a=i*TAU/32,r=162+2.7*Math.sin(i*1.7);banks.push([Math.cos(a)*r,Math.sin(a)*r,3.7+rand()*2,.55+rand()*.45,2.5+rand()*1.5,a]);}
 for(const side of [-1,1])for(const z of [-23,-19,-10.8,10.8,19,23])banks.push([side*(4.05+rand()*.3),z,.63+rand()*.30,.13+rand()*.11,1.15+rand()*.45,0]);
 const clearBanks=banks.filter(([x,z,sx,sy,sz])=>Math.hypot(x,z)-Math.max(sx,sz)>9.05*HERO_PLAZA_SCALE&&!overlapsRink({x,z},Math.max(sx,sz))&&!(x<0&&Math.abs(z-(RINK.minZ-7))<2.4+sz)&&!lamps.some(l=>Math.hypot(x-l.x,z-l.z)<Math.max(sx,sz)+.4));const bankMesh=batch(sphere,snowCap,clearBanks.length);
 clearBanks.forEach(([x,z,sx,sy,sz,a],i)=>put(bankMesh,i,x,-.04,z,sx,sy,sz,a));
 // Same sculpted tier mesh is reused for every evergreen and the central hero tree.
 const heroTiers=[{y:1.18,r:3.58,h:3.23},{y:2.65,r:3.14,h:3.08},{y:4.12,r:2.70,h:2.92},{y:5.61,r:2.23,h:2.67},{y:7.02,r:1.80,h:2.48},{y:8.35,r:1.35,h:2.32},{y:9.65,r:.90,h:2.15}];
 const layers=[],trunk=batch(new T.CylinderGeometry(.16,.28,1,12),wood,trees.length+1,true);
 trees.forEach(({x,z,h},i)=>{put(trunk,i,x,.72,z,1,1.44,1);const spheres=[];
  for(let j=0;j<4;j++){const y=h*(.15+j*.19),r=h*(.257-j*.047),height=h*.43,a=i*.71+j*.42;layers.push({x,y,z,r,h:height,a,hero:false});spheres.push({x,y:y+height*.43,z,r:Math.hypot(r*1.10,height*.42)});}
  obstacles.push({x,z,r:h*.29,h,cameraSpheres:[{x,y:.65,z,r:.47},...spheres]});
 });
 put(trunk,trees.length,0,1.0*HERO_TREE_SCALE,0,2.3*HERO_TREE_SCALE,2*HERO_TREE_SCALE,2.3*HERO_TREE_SCALE);
 // Ground movement follows the actual trunk, not the elevated canopy.
 // Separate flattened camera volumes preserve the open space under the boughs.
 const trunkRadius=.28*2.3*HERO_TREE_SCALE,trunkHeight=2*HERO_TREE_SCALE,heroSpheres=[],heroEllipsoids=[];
 for(let j=0;j<=6;j++){const y=trunkHeight*j/6,r=(.28-.12*j/6)*2.3*HERO_TREE_SCALE;heroSpheres.push({x:0,y,z:0,r});}
 heroTiers.forEach((l,i)=>{const a=i*.39;layers.push({...l,x:0,z:0,a,hero:true});heroEllipsoids.push({x:0,y:(l.y+l.h*.50)*HERO_TREE_SCALE,z:0,rx:l.r*1.12*HERO_TREE_SCALE,ry:l.h*.53*HERO_TREE_SCALE});});
 obstacles.push({x:0,z:0,r:trunkRadius,h:trunkHeight,cameraRadius:tree.r,cameraSpheres:heroSpheres,cameraEllipsoids:heroEllipsoids});
 const greens=[0x284f49,0x356459,0x417363,0x2d5e52].map(c=>new T.Color(c));
 for(const hero of [false,true]){const ls=layers.filter(l=>l.hero===hero),N=hero?48:24,M=hero?16:10;if(!ls.length)continue;const foliage=batch(boughGeometry(T,false,N,M),pine,ls.length,true),caps=batch(boughGeometry(T,true,N,M),pineSnow,ls.length,true);ls.forEach((l,i)=>{put(foliage,i,l.x,l.y,l.z,l.r,l.h,l.r,l.a);foliage.setColorAt(i,greens[i%4]);put(caps,i,l.x,l.y,l.z,l.r,l.h,l.r,l.a);});if(hero){foliage.scale.setScalar(HERO_TREE_SCALE);caps.scale.setScalar(HERO_TREE_SCALE);}}
 // Lower branches stay full; white pillowed snow clumps add irregular soft edges to the hero tree.
 // Keep the detailed ornaments and tinsel in original local coordinates.
 const heroDecorationStart=root.children.length;
 const clumps=[];
 heroTiers.forEach((l,j)=>{const n=12-j;for(let i=0;i<n;i++){const a=i*TAU/n+j*.39+.18,y=.34+.12*rand(),r=branchRadius(a-j*.39,y)*l.r;clumps.push([Math.cos(a)*r,l.y+y*l.h+.08,Math.sin(a)*r,.33*l.r/3.58+.08,.095+.055*rand(),.24*l.r/3.58+.07,a]);}});
 const snowPuffs=batch(sphere,snowCap,clumps.length,true);clumps.forEach((q,i)=>put(snowPuffs,i,...q));
 // Silver tinsel follows actual ruffled branches with uneven draped turns.
 const ornaments=[],garland=[];
 function garlandRadius(y,a){
  let radius=0;
  heroTiers.forEach((l,j)=>{
   // Invert Three.js Y rotation: world azimuth + tier rotation = local azimuth.
   const local=a+j*.39,w=(y-l.y)/l.h,fold=.027*Math.sin(local*9);
   for(const snow of [false,true]){
    const v=(w-fold-(snow?.022:0))/(1-fold);
    const edge=snow?.34+.075*Math.sin(local*9+.4)+.028*Math.sin(local*17):0;
    if(v>=edge&&v<=1)radius=Math.max(radius,l.r*(branchRadius(local,v)+(snow?.018:0)));
   }
  });
  // Include the visible snow puff ellipsoids, not just the underlying bough.
  const ca=Math.cos(a),sa=Math.sin(a);
  for(const [x,cy,z,sx,sy,sz,angle] of clumps){
   const dy=(y-cy)/sy;if(Math.abs(dy)>=1)continue;
   const c=Math.cos(angle),d=Math.sin(angle);
   const u=(c*ca-d*sa)/sx,v=(d*ca+c*sa)/sz;
   const ox=(c*x-d*z)/sx,oz=(d*x+c*z)/sz;
   const A=u*u+v*v,B=u*ox+v*oz,C=ox*ox+oz*oz+dy*dy-1;
   const disc=B*B-A*C;if(disc>=0)radius=Math.max(radius,(B+Math.sqrt(disc))/A);
  }
  return radius;
 }
 // The visible fibre radius is about .20-.27 world units. Keep the core
 // outside the full nearby foliage/snow envelope, with only inner tips touching.
 function tinselClearance(y,a){
  let surface=0;
  for(const da of [-.035,0,.035])for(const dy of [-.10,0,.10]){
   surface=Math.max(surface,garlandRadius(y+dy,a+da));
  }
  const height=Math.max(0,Math.min(1,(y-1.85)/9.05));
  return surface+.235-.050*height;
 }
 const ropeSamples=880,ropeTurns=5.15,ropeSurface=[];
 for(let i=0;i<=ropeSamples;i++){
  const t=i/ropeSamples,a=TAU*ropeTurns*t+.4+.16*Math.sin(t*TAU*2);
  const y=1.85+9.05*t+.27*Math.sin(a+.7)+.13*Math.sin(a*2.13+1.7)+.13*Math.sin(t*TAU*2.2);
  ropeSurface.push({a,y,r:tinselClearance(y,a)});
 }
 for(let i=0;i<ropeSurface.length;i++){
  const p=ropeSurface[i];let r=p.r;
  // Ease across tier lips; this only lifts the rope, never cuts through the surface.
  for(let j=-8;j<=8;j++){
   const q=ropeSurface[i+j];if(q)r=Math.max(r,q.r-.045*Math.abs(j));
  }
  garland.push(new T.Vector3(Math.cos(p.a)*r,p.y,Math.sin(p.a)*r));
 }
 const drapedPath=new T.CatmullRomCurve3(garland,false,'centripetal');
 // Spline interpolation can dip back into a ruffle between control points.
 // Project all queried points back outside the envelope before generating the
 // body, fibres, continuous glow and lights. No per-frame collision work.
 class SurfaceTinselCurve extends T.Curve{
  getPoint(t,target=new T.Vector3()){
   drapedPath.getPoint(t,target);
   const a=Math.atan2(target.z,target.x),r=Math.hypot(target.x,target.z);
   const safe=Math.max(r,tinselClearance(target.y,a));
   target.x=Math.cos(a)*safe;target.z=Math.sin(a)*safe;
   return target;
  }
 }
 const ropePath=new SurfaceTinselCurve();
 ropePath.arcLengthDivisions=1200;
 heroTiers.forEach((l,j)=>{
  const count=12-j;for(let i=0;i<count;i++){const local=(i+.43)*TAU/count,a=local+j*.39,y=.105+.10*rand(),r=branchRadius(local,y)*l.r+.13,size=.14+.075*rand();ornaments.push({x:Math.cos(a)*r,y:l.y+y*l.h-.04,z:Math.sin(a)*r,size,c:(i+j)%4});}
 });
 const ornamentColors=[0xb93042,0xe7b54f,0x669bd0,0x9c517f].map(c=>new T.Color(c));
 const baubles=batch(new T.SphereGeometry(1,16,12),std(0xffffff,{metalness:.45,roughness:.27}),ornaments.length,true);
 const baubleCaps=batch(new T.CylinderGeometry(.055,.055,.09,10),gold,ornaments.length);
 ornaments.forEach((o,i)=>{put(baubles,i,o.x,o.y,o.z,o.size,o.size,o.size);baubles.setColorAt(i,ornamentColors[o.c]);put(baubleCaps,i,o.x,o.y+o.size+.025,o.z,1,1,1);});
 const festiveOrnamentCount=addFestiveOrnaments(T,root,heroTiers,std,branchRadius);
 // A single textured volume and one batch of silver tinsel fibres.
 const ropeMaterial=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,metalness:.22,roughness:.68,emissive:0x8495aa,emissiveIntensity:.035});
 const segments=440,sides=10,frames=ropePath.computeFrenetFrames(segments,false);
 const rp=[],rc=[],ri=[],fp=[],fc=[];
 const silverDark=new T.Color(0x566473),silverBright=new T.Color(0xc8d1db),silverTint=new T.Color();
 const fibreHash=k=>{const v=Math.sin(k*127.1+311.7)*43758.5453;return v-Math.floor(v);};
 const fibreCount=64;
 for(let i=0;i<=segments;i++){
  const t=i/segments,p=ropePath.getPointAt(t),n=frames.normals[i],b=frames.binormals[i];
  const width=(.070-.016*t)*(1+.10*Math.sin(i*.83)+.05*Math.sin(i*2.71));
  for(let j=0;j<sides;j++){
   const a=j*TAU/sides,ca=Math.cos(a),sa=Math.sin(a),r=width*(1+.12*Math.sin(i*1.71+j*2.39));
   const x=p.x+r*(n.x*ca+b.x*sa),y=p.y+r*(n.y*ca+b.y*sa),z=p.z+r*(n.z*ca+b.z*sa);
   rp.push(x,y,z);silverTint.copy(silverDark).lerp(silverBright,.52+.44*Math.sin(i*2.19+j*2.71));rc.push(silverTint.r,silverTint.g,silverTint.b);
   if(i<segments){const k=i*sides+j,l=i*sides+(j+1)%sides;ri.push(k,l,k+sides,l,l+sides,k+sides);}
  }
  // 64 independently angled thin metallic strands per ring instead of 10 short spikes.
  const tangent=frames.tangents[i],outer=.255-.055*t;
  for(let j=0;j<fibreCount;j++){
   const k=i*fibreCount+j+1,a=TAU*fibreHash(k*3),len=outer*(.52+.54*fibreHash(k*3+1));
   const ca=Math.cos(a),sa=Math.sin(a),drift=(fibreHash(k*3+2)-.5)*.19;
   const shift=(fibreHash(k*3+3)-.5)*.13,base=width*.72;
   const x=p.x+tangent.x*shift,y=p.y+tangent.y*shift,z=p.z+tangent.z*shift;
   const sx=x+base*(n.x*ca+b.x*sa),sy=y+base*(n.y*ca+b.y*sa),sz=z+base*(n.z*ca+b.z*sa);
   const ex=x+len*(n.x*ca+b.x*sa)+tangent.x*drift,ey=y+len*(n.y*ca+b.y*sa)+tangent.y*drift,ez=z+len*(n.z*ca+b.z*sa)+tangent.z*drift;
   fp.push(sx,sy,sz,ex,ey,ez);
   silverTint.copy(silverDark).lerp(silverBright,.10+.50*fibreHash(k*5+4));fc.push(silverTint.r,silverTint.g,silverTint.b);
   silverTint.copy(silverDark).lerp(silverBright,.30+.70*fibreHash(k*5+5));fc.push(silverTint.r,silverTint.g,silverTint.b);
  }
 }
 const ropeGeo=new T.BufferGeometry();ropeGeo.setAttribute('position',new T.Float32BufferAttribute(rp,3));ropeGeo.setAttribute('color',new T.Float32BufferAttribute(rc,3));ropeGeo.setIndex(ri);ropeGeo.computeVertexNormals();ropeGeo.computeBoundingSphere();
 const silverRope=new T.Mesh(ropeGeo,ropeMaterial);silverRope.name='Branch-hugging silver tinsel';root.add(silverRope);
 const fibreGeo=new T.BufferGeometry();fibreGeo.setAttribute('position',new T.Float32BufferAttribute(fp,3));fibreGeo.setAttribute('color',new T.Float32BufferAttribute(fc,3));fibreGeo.computeBoundingSphere();
 const fibreMaterial=new T.LineBasicMaterial({vertexColors:true,toneMapped:false,color:0xffffff});
 const fibres=new T.LineSegments(fibreGeo,fibreMaterial);fibres.name='Fine silver tinsel fibres';root.add(fibres);
 // Volumetric-looking five-point gold star, visible from both approaches.
 const shape=new T.Shape();for(let i=0;i<10;i++){const a=Math.PI/2+i*Math.PI/5,r=i%2?.43:.91,x=Math.cos(a)*r,y=Math.sin(a)*r;i?shape.lineTo(x,y):shape.moveTo(x,y);}shape.closePath();
 const starGeo=new T.ExtrudeGeometry(shape,{depth:.17,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.065,bevelThickness:.06});starGeo.translate(0,0,-.085);
 const starMat=std(0xffd375,{metalness:.30,roughness:.33,emissive:0xffad37,emissiveIntensity:1.65});
 add(starGeo,starMat,0,12.48,0);const starSide=add(starGeo,starMat,0,12.48,0);starSide.rotation.y=Math.PI/2;
 add(new T.CylinderGeometry(.065,.085,.88,12),gold,0,11.88,0);
 const heroDecorations=new T.Group();heroDecorations.name='Giant Christmas tree decorations';
 for(const child of root.children.slice(heroDecorationStart))heroDecorations.add(child);
 heroDecorations.scale.setScalar(HERO_TREE_SCALE);root.add(heroDecorations);
 // Wrapped gifts with two crossing ribbons, lids, and little folded bows.
 const giftColors=[0xb9344b,0x447e68,0x536fae,0xd7b160,0x97658d],ribbonColors=[0xffd786,0xf8e9cc,0xf7d0d4,0xa54348,0xe1e8fa];
 const parcels=batch(box,std(0xffffff),gifts.length,true),lids=batch(box,std(0xffffff),gifts.length,true),ribbons=batch(box,std(0xffffff,{metalness:.12,roughness:.45}),gifts.length*4),bows=batch(sphere,std(0xffffff,{roughness:.42}),gifts.length*2);
 gifts.forEach((o,i)=>{const c=new T.Color(giftColors[o.color]),r=new T.Color(ribbonColors[o.color]);put(parcels,i,o.x,o.h*.5,o.z,o.w,o.h,o.d,o.yaw);parcels.setColorAt(i,c);put(lids,i,o.x,o.h-.055,o.z,o.w+.055,.11,o.d+.055,o.yaw);lids.setColorAt(i,c);
  const specs=[[o.w+.064,.022,.13,o.h+.012],[.13,.024,o.d+.064,o.h+.014],[.13,o.h+.028,o.d+.064,o.h*.5],[o.w+.064,o.h+.028,.13,o.h*.5]];
  specs.forEach(([w,h,d,y],j)=>{put(ribbons,i*4+j,o.x,y,o.z,w,h,d,o.yaw);ribbons.setColorAt(i*4+j,r);});
  for(let j=0;j<2;j++){const side=j?1:-1;put(bows,i*2+j,o.x+Math.cos(o.yaw)*side*.14,o.h+.09,o.z-Math.sin(o.yaw)*side*.14,.18,.085,.075,o.yaw);bows.setColorAt(i*2+j,r);}
  const radius=Math.hypot(o.w,o.d)*.5+.04;obstacles.push({x:o.x,z:o.z,r:radius,h:o.h,cameraSpheres:[{x:o.x,y:o.h*.5,z:o.z,r:Math.hypot(radius,o.h*.5)}]});
 });
 const lightPoints=[];
 // Former street lamps are now floating energy: no posts, bases, or collision.
 const mobile=typeof matchMedia==='function'&&(matchMedia('(any-pointer:coarse)').matches||(typeof navigator!=='undefined'&&(navigator.deviceMemory||8)<=4));
 const lampTop=STREET_ORB_HEIGHT,lampY=STREET_ORB_HEIGHT;
 const wirePositions=[],festivalBulbs=[],festivalColors=[0xffd38a,0xffe5b0,0xffa980,0xc5e8ff].map(c=>new T.Color(c));
 function cablePoint(x,z,t){const top=12.48*HERO_TREE_SCALE,sag=Math.min(1.8,Math.hypot(x,z)*.085);return {x:x*t,y:top+(lampTop-top)*t-4*sag*t*(1-t),z:z*t};}
 lamps.forEach(({x,z,festival},i)=>{
  if(!festival)return;
  const segments=32;for(let j=0;j<segments;j++){const a=cablePoint(x,z,j/segments),b=cablePoint(x,z,(j+1)/segments);wirePositions.push(a.x,a.y,a.z,b.x,b.y,b.z);}
  const n=Math.ceil(Math.hypot(x,z,12.48*HERO_TREE_SCALE-lampTop)/1.1);
  for(let j=1;j<n;j++){const p=cablePoint(x,z,j/n);festivalBulbs.push({...p,y:p.y-.075,c:(j%7===0?3:j%5===0?2:j%3===0?1:0),phase:i*.55+j*.31});}
 });
 const wireGeo=new T.BufferGeometry();wireGeo.setAttribute('position',new T.Float32BufferAttribute(wirePositions,3));root.add(new T.LineSegments(wireGeo,new T.LineBasicMaterial({color:0x746045})));
 const festivalMesh=batch(new T.SphereGeometry(1,8,6),new T.MeshBasicMaterial({color:0xffffff,toneMapped:false}),festivalBulbs.length);
 const festivalBaseColors=festivalBulbs.map(o=>festivalColors[o.c]);
 festivalMesh.instanceMatrix.setUsage(T.StaticDrawUsage);
 festivalBulbs.forEach((o,i)=>{put(festivalMesh,i,o.x,o.y,o.z,.10,.145,.10);festivalMesh.setColorAt(i,festivalBaseColors[i]);});
 festivalMesh.instanceColor.setUsage(T.DynamicDrawUsage);
 const festivalGlowStart=lightPoints.length;festivalBulbs.forEach((o,i)=>lightPoints.push({...o,color:festivalBaseColors[i]}));
 // Every lantern has a ground pool; only a small fixed set of real lights follows the player.
 // Keep a fixed light count to prevent shader recompilation during walking.
 const lampController=createLampController(T,root,lamps,mobile?3:4,lampY-.25,mobile);
 lampController.update(0,spawn);
 const centralPower=38*HERO_TREE_SCALE**2;
 const centralLight=new T.PointLight(0xffc27c,centralPower,11*HERO_TREE_SCALE,2);centralLight.position.set(0,2.1*HERO_TREE_SCALE,0);root.add(centralLight);
 // Soft glow texture for additive point sprites: no post-processing pass.
 const glowData=new Uint8Array(64*64*4);for(let j=0;j<64;j++)for(let i=0;i<64;i++){const r=Math.hypot((i-31.5)/31.5,(j-31.5)/31.5),a=Math.max(0,1-r);glowData.set([255,255,255,Math.round(255*a*a*a)],(j*64+i)*4);}
 const glowTex=new T.DataTexture(glowData,64,64,T.RGBAFormat);glowTex.needsUpdate=true;glowTex.magFilter=T.LinearFilter;
 // Soft ground illumination for every lantern, including ones outside the real-light budget.
 const poolMat=new T.MeshBasicMaterial({map:glowTex,color:0xff8d38,transparent:true,opacity:.36,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 // One stationary, instanced pool per lantern; no lamp selection or timed fade.
 const floatingOrbs=buildFloatingOrbs(T,root,glowTex,RINK,mobile,lamps);
 const poolGeo=new T.PlaneGeometry(26,26);poolGeo.rotateX(-Math.PI/2);
 const pools=batch(poolGeo,poolMat,lamps.length,false);pools.name='Distance graded lantern pools';pools.renderOrder=1;pools.receiveShadow=false;
 const lampTint=new T.Color();
 lamps.forEach(({x,z},i)=>{put(pools,i,x,.060,z,1,1,1);pools.setColorAt(i,lampTint.setRGB(1,1,1));});
 pools.instanceMatrix.needsUpdate=true;pools.instanceColor.setUsage(T.DynamicDrawUsage);pools.computeBoundingSphere();
 let lastLampX=Infinity,lastLampZ=Infinity;
 function updateStationaryLampGlow(p){
  if(Math.abs(p.x-lastLampX)<.035&&Math.abs(p.z-lastLampZ)<.035)return;
  lastLampX=p.x;lastLampZ=p.z;
  for(let i=0;i<lamps.length;i++){
   const {x,z}=lamps[i],level=lampDistanceBrightness(Math.hypot(x-p.x,z-p.z));
   pools.setColorAt(i,lampTint.setRGB(level,level,level));
  }
  pools.instanceColor.needsUpdate=true;
 }
 const lp=[],lc=[];lightPoints.forEach(o=>{lp.push(o.x,o.y,o.z);lc.push(o.color.r,o.color.g,o.color.b);});
 const glowGeo=new T.BufferGeometry();glowGeo.setAttribute('position',new T.Float32BufferAttribute(lp,3));glowGeo.setAttribute('color',new T.Float32BufferAttribute(lc,3));
 const glowColor=glowGeo.getAttribute('color');glowColor.setUsage(T.DynamicDrawUsage);
 // Two soft additive layers: a bright tight halo and a much broader faint aura.
 const tightGlow=new T.Points(glowGeo,new T.PointsMaterial({map:glowTex,size:1.02,vertexColors:true,transparent:true,opacity:.94,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
 root.add(tightGlow);
 // A continuous camera-facing light ribbon with a smooth transverse falloff.
 // No point sprites along the garland: the whole curve emits evenly.
 const ribbonSteps=440,ribbonPos=[],ribbonDir=[],ribbonUV=[],ribbonIndices=[];
 const ribbonCenters=[];
 for(let i=0;i<=ribbonSteps;i++){
  const t=i/ribbonSteps,p=ropePath.getPointAt(t),r=Math.hypot(p.x,p.z)||1;
  const offset=.16-.035*t;
  ribbonCenters.push(new T.Vector3(p.x+p.x/r*offset,p.y+.025,p.z+p.z/r*offset));
 }
 for(let i=0;i<=ribbonSteps;i++){
  const p=ribbonCenters[i],d=ribbonCenters[Math.min(i+1,ribbonSteps)].clone().sub(ribbonCenters[Math.max(i-1,0)]).normalize();
  for(const side of [-1,1]){ribbonPos.push(p.x,p.y,p.z);ribbonDir.push(d.x,d.y,d.z);ribbonUV.push(side,i/ribbonSteps);}
  if(i<ribbonSteps){const k=i*2;ribbonIndices.push(k,k+1,k+2,k+1,k+3,k+2);}
 }
 const ribbonGeo=new T.BufferGeometry();
 ribbonGeo.setAttribute('position',new T.Float32BufferAttribute(ribbonPos,3));
 ribbonGeo.setAttribute('curveTangent',new T.Float32BufferAttribute(ribbonDir,3));
 ribbonGeo.setAttribute('ribbonUV',new T.Float32BufferAttribute(ribbonUV,2));
 ribbonGeo.setIndex(ribbonIndices);ribbonGeo.computeBoundingSphere();ribbonGeo.boundingSphere.radius+=.65;
 const ribbonMaterial=new T.ShaderMaterial({
  uniforms:{strength:{value:.55},tint:{value:new T.Color(0xc2e4ff)}},
  vertexShader:`
   attribute vec3 curveTangent;
   attribute vec2 ribbonUV;
   varying vec2 vRibbon;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    vec3 t=normalize(mat3(modelViewMatrix)*curveTangent);
    vec3 viewDir=normalize(-p.xyz);
    vec3 across=cross(t,viewDir);
    if(dot(across,across)<.00001)across=vec3(1.,0.,0.);
    across=normalize(across);
    p.xyz+=across*ribbonUV.x*mix(.55,.43,ribbonUV.y)*length(modelViewMatrix[0].xyz);
    p.xyz+=viewDir*.025*length(modelViewMatrix[0].xyz);
    vRibbon=ribbonUV;
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`
   uniform float strength;
   uniform vec3 tint;
   varying vec2 vRibbon;
   void main(){
    float x=abs(vRibbon.x);
    float halo=exp(-5.0*x*x)*(1.0-smoothstep(.62,1.,x));
    float core=exp(-55.0*x*x);
    float ends=smoothstep(0.,.009,vRibbon.y)*smoothstep(0.,.009,1.-vRibbon.y);
    float alpha=(.58*halo+.27*core)*strength*ends;
    gl_FragColor=vec4(mix(tint,vec3(1.),core*.38),alpha);
    #include <colorspace_fragment>
   }`,
  transparent:true,depthWrite:false,depthTest:true,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false
 });
 const silverLineGlow=new T.Mesh(ribbonGeo,ribbonMaterial);silverLineGlow.name='Continuous silver tinsel line glow';silverLineGlow.scale.setScalar(HERO_TREE_SCALE);root.add(silverLineGlow);
 // A few representative local lights illuminate physical surfaces; never one light per bulb.
 const treeLights=[];
 const specs=[{t:.12,color:0xd6eaff,power:37,range:7.2},{t:.47,color:0xbadfff,power:31,range:6.4},{t:.82,color:0xe4f4ff,power:22,range:5.3}];
 for(const spec of specs){const p=ropePath.getPointAt(spec.t),r=Math.hypot(p.x,p.z)||1;spec.x=p.x+p.x/r*.40;spec.y=p.y;spec.z=p.z+p.z/r*.40;}
 for(const spec of specs.slice(0,mobile?2:3)){const power=spec.power*HERO_TREE_SCALE**2;const l=new T.PointLight(spec.color,power,spec.range*HERO_TREE_SCALE,2);l.position.set(spec.x*HERO_TREE_SCALE,spec.y*HERO_TREE_SCALE,spec.z*HERO_TREE_SCALE);l.castShadow=false;root.add(l);treeLights.push({light:l,power});}
 const flickerColor=new T.Color();let lastTreeLightTick=-Infinity,festivalLevel=1;
 function updateTreeLights(time,playerPos,visible){
  const p=playerPos||spawn;updateStationaryLampGlow(p);lampController.update(time,p,festivalLevel);floatingOrbs.update(time,festivalLevel,p,visible);
  if(!Number.isFinite(time)||time-lastTreeLightTick<.05)return;
  lastTreeLightTick=time;
  for(let i=0;i<festivalBulbs.length;i++){const o=festivalBulbs[i],c=festivalBaseColors[i],brightness=.78+.24*(.5+.5*Math.sin(time*1.65-o.phase));flickerColor.copy(c).multiplyScalar(brightness);festivalMesh.setColorAt(i,flickerColor);glowColor.setXYZ(festivalGlowStart+i,c.r*brightness,c.g*brightness,c.b*brightness);}
  festivalMesh.instanceColor.needsUpdate=glowColor.needsUpdate=true;
  for(let i=0;i<treeLights.length;i++){const {light,power}=treeLights[i];light.intensity=festivalLevel*power;}
  const starPulse=Math.sin(time*1.55);starMat.emissiveIntensity=festivalLevel*(1.65+.08*starPulse);starGlow.material.opacity=festivalLevel*(.94+.035*starPulse);starAura.material.opacity=festivalLevel*(.36+.025*starPulse);starGlow.visible=starAura.visible=festivalLevel>.001;
 }
 // Warm amber falloff reuses the lamp texture; no new light or bloom pass.
 function addTopperGlow(name,color,size){
  const halo=new T.Sprite(new T.SpriteMaterial({map:glowTex,color,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
  halo.name=name;halo.position.set(0,12.48*HERO_TREE_SCALE,0);halo.scale.set(size*HERO_TREE_SCALE,size*HERO_TREE_SCALE,1);root.add(halo);return halo;
 }
 const starAura=addTopperGlow('Christmas topper warm amber aura',0xff8d2a,8.6);
 const starGlow=addTopperGlow('Christmas topper bright gold halo',0xffc769,5.05);updateTreeLights(0);
 // Layered mountain silhouettes beyond the play boundary; no collision or height changes.
 const mountains=batch(new T.ConeGeometry(1,1,7),std(0x798ba6),18),mountainSnow=batch(new T.ConeGeometry(1,1,7),std(0xbfcfe0),18);
 for(let i=0;i<18;i++){const a=i*TAU/18,r=174+rand()*10,h=12+rand()*16,w=10+rand()*12,x=Math.cos(a)*r,z=Math.sin(a)*r;put(mountains,i,x,h*.5-.5,z,w,h,w*.78,a);put(mountainSnow,i,x,h*.76-.5,z,w*.49,h*.49,w*.38,a);}
 const sky=new T.Mesh(new T.SphereGeometry(260,40,24),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{upper:{value:new T.Color(0x42648f)},middle:{value:new T.Color(0x849fc5)},lower:{value:new T.Color(0xc5d7e8)},auroraClock:{value:0},auroraStrength:{value:0}},vertexShader:'varying vec3 vDir; void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',fragmentShader:'varying vec3 vDir; uniform vec3 upper; uniform vec3 middle; uniform vec3 lower; uniform float auroraClock,auroraStrength; void main(){vec3 d=normalize(vDir);float h=d.y;vec3 c=mix(lower,middle,smoothstep(-0.08,0.33,h));c=mix(c,upper,smoothstep(0.25,0.92,h));float t=auroraClock*.045;float a=atan(d.x,d.z);float q=(h-.512-.055*sin(a*2.0+t))/.24;float belt=exp(-q*q);vec2 az=d.xz/max(length(d.xz),.001);float north=smoothstep(.77,.97,-az.y);float west=smoothstep(.82,.98,-az.x);float east=smoothstep(.84,.98,dot(az,vec2(.71,.704)));float lobes=max(north,max(.62*west,.52*east));float skyFade=smoothstep(.14,.32,h);vec3 glow=mix(vec3(.035,.22,.14),vec3(.12,.035,.20),.5+.5*sin(a*2.0+t*.8));c+=auroraStrength*skyFade*lobes*glow*belt*.31;gl_FragColor=vec4(c,1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'}));sky.renderOrder=-100;root.add(sky);
 const stars=[];for(let i=0;i<220;i++){const a=rand()*TAU,y=.26+rand()*.70,k=Math.sqrt(1-y*y)*243;stars.push(Math.cos(a)*k,y*243,Math.sin(a)*k);}
 const starField=new T.BufferGeometry();starField.setAttribute('position',new T.Float32BufferAttribute(stars,3));const skyStars=new T.Points(starField,new T.PointsMaterial({color:0xeaf0ff,size:.15,sizeAttenuation:true,transparent:true,opacity:.58,depthWrite:false,fog:false}));root.add(skyStars);
 // Single baked moon texture: no runtime lighting, extra geometry, or network asset.
 const moonPixels=moonSurfacePixels(),moonMap=new T.DataTexture(moonPixels.data,moonPixels.w,moonPixels.h,T.RGBAFormat);
 moonMap.colorSpace=T.SRGBColorSpace;moonMap.wrapS=T.RepeatWrapping;moonMap.magFilter=T.LinearFilter;moonMap.minFilter=T.LinearMipmapLinearFilter;moonMap.generateMipmaps=true;moonMap.needsUpdate=true;
 const moon=add(new T.SphereGeometry(6.3,24,16),new T.MeshBasicMaterial({color:0xffffff,map:moonMap,fog:false,toneMapped:false}),-65,94,-180,false);moon.receiveShadow=false;moon.material.transparent=true;moon.material.depthWrite=false;
 // NASA's Scientific Visualization Studio, CGI Moon Kit (2019), LROC WAC natural color mosaic.
 // Source: https://svs.gsfc.nasa.gov/4720/ — bundled locally; no external network dependency.
 // The original is centered at lunar longitude 0; orient that near side toward the village.
 new T.TextureLoader().load(new URL('./moon-lroc.jpg',import.meta.url).href,source=>{
  try{
   const canvas=document.createElement('canvas');canvas.width=512;canvas.height=256;
   const ctx=canvas.getContext('2d',{willReadFrequently:true});
   if(!ctx)throw new Error('moon canvas unavailable');
   ctx.drawImage(source.image,0,0,512,256);
   const pixels=ctx.getImageData(0,0,512,256),data=pixels.data;
   // Lift the albedo for a luminous full moon, retaining actual maria and crater detail.
   for(let i=0;i<data.length;i+=4){
    const l=.2126*data[i]+.7152*data[i+1]+.0722*data[i+2];
    const [r,g,b]=moonSurfaceColor(l,data[i],data[i+1],data[i+2]);data[i]=r;data[i+1]=g;data[i+2]=b;
   }
   ctx.putImageData(pixels,0,0);const tex=new T.CanvasTexture(canvas);
   tex.colorSpace=T.SRGBColorSpace;tex.wrapS=T.RepeatWrapping;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;
   const front=moon.position.clone().negate().normalize(),up=new T.Vector3(0,1,0);
   up.addScaledVector(front,-up.dot(front)).normalize();
   const east=new T.Vector3().crossVectors(front,up).normalize();
   moon.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(front,up,east));
   moon.material.map=tex;moon.material.needsUpdate=true;moonMap.dispose();
  }catch(err){console.warn('Moon image processing failed; keeping pale fallback',err);}
  finally{source.dispose();}
 },undefined,()=>{ /* Keep the existing soft fallback if the local asset cannot load. */ });
 // Subtle silver-blue atmospheric glow, behind the moon. Reuse the existing sprite texture.
 const moonHalo=new T.Sprite(new T.SpriteMaterial({map:glowTex,color:0xdde8ff,transparent:true,opacity:0,depthWrite:false,fog:false,blending:T.AdditiveBlending,toneMapped:false}));
 moonHalo.position.copy(moon.position).multiplyScalar(1.06);moonHalo.scale.set(27,27,1);moonHalo.visible=false;root.add(moonHalo);
 function setStars(a){skyStars.material.opacity=a*.72;skyStars.visible=a>.002;moon.material.opacity=a;moon.visible=a>.002;moonHalo.material.opacity=.24*a;moonHalo.visible=a>.002;}
 function setFestival(a){festivalLevel=a;ropeMaterial.emissiveIntensity=.015+.055*a;fibreMaterial.color.setScalar(.70+.30*a);centralLight.intensity=centralPower*a;poolMat.opacity=.36*a;tightGlow.material.opacity=.94*a;ribbonMaterial.uniforms.strength.value=.68*a;}
 // Three double-sided wooden benches along the north edge of the skating rink.
 // Each physical bench has two approach records sharing one pick/collision ID.
 const benchWood=std(0x9d7151),benchEdge=std(0x76513b),benchMetal=std(0x39434d,{metalness:.25,roughness:.6});
 const pickMat=new T.MeshBasicMaterial({visible:false});
 for(let i=0;i<3;i++){
  const id='rink-bench-'+i,x=-7+i*7,z=RINK.minZ-3,seatY=.87;
  const group=new T.Group();group.name='Backless rink bench '+(i+1);group.position.set(x,0,z);group.scale.x=1.5;root.add(group);
  function part(w,h,d,px,py,pz,mat,shadow=true){const m=new T.Mesh(box,mat);m.scale.set(w,h,d);m.position.set(px,py,pz);m.castShadow=shadow;m.receiveShadow=true;group.add(m);return m;}
  for(const dz of [-.30,-.10,.10,.30])part(3.20,.14,.185,0,seatY-.07,dz,benchWood);
  for(const dx of [-1.16,1.16]){
   part(.16,.69,.16,dx,.345,-.29,benchMetal);part(.16,.69,.16,dx,.345,.29,benchMetal);
   part(.21,.12,.84,dx,.68,0,benchEdge);part(.18,.11,.66,dx,.18,0,benchMetal);
  }
  part(2.50,.13,.14,0,.59,0,benchEdge);
  const pick=part(3.35,1.03,1.04,0,.515,0,pickMat,false);pick.userData.benchId=id;benchTargets.push(pick);
  for(const offset of [-1.9,-.95,0,.95,1.9])obstacles.push({x:x+offset,z,r:.59,h:seatY,benchId:id,cameraSpheres:[{x:x+offset,y:.52,z,r:.62}]});
  for(const yaw of [0,Math.PI])benches.push({id,x,z,yaw,seatY,seatHalf:2.175,seatSlots:[-1.8,-.9,0,.9,1.8],front:{x,z:z+Math.cos(yaw)*1.65}});
 }
 root.add(buildIceRink(T));
 const walkableSurfaces=[
  {x:0,z:0,w:5.6,d:49,y:.012},{x:0,z:0,w:49,d:5.6,y:.013},
  {x:0,z:0,r:9.05*HERO_PLAZA_SCALE,y:.019},{x:0,z:0,r:8.72*HERO_PLAZA_SCALE,y:.024},
  {x:0,z:0,r:8.34*HERO_PLAZA_SCALE,y:.033},
  ...tiles.map(([x,z,w,d])=>({x,z,w,d,y:.0385})),
  {x:(RINK.maxX+RINK.minX)/2,z:(RINK.maxZ+RINK.minZ)/2,w:RINK.maxX-RINK.minX,d:RINK.maxZ-RINK.minZ,y:RINK_FLOOR_Y},
 ];
 return {root,obstacles,walkableSurfaces,spawn,limit,treeCount:trees.length,lampCount:lamps.length,lampHeight:lampTop,festivalBulbCount:festivalBulbs.length,heroHeight:tree.height,bulbCount:0,ornamentCount:ornaments.length+festiveOrnamentCount,giftCount:gifts.length,benches,benchTargets,update: updateTreeLights,atmosphere:{uniforms:sky.material.uniforms,setStars},setFestival};
}

// Admin-only district registry: +X east, +Z south; row-major 3x3 grid.
export const ADMIN_WINTER_DISTRICTS=Object.freeze([
 Object.freeze({number:1,id:'sled',name:'눈썰매장',x:-72,z:-72,half:28.5}),
 Object.freeze({number:2,id:'aurora',name:'오로라 전망대',x:0,z:-95,half:12}),
 Object.freeze({number:3,id:'east-north',name:'학습게임집',x:72,z:-72,half:12}),
 // Retain the legacy room ID for existing interior checkpoints.
 Object.freeze({number:4,id:'east-south',name:'빈집터',...CANAL_HOUSING_LOT,half:15}),
 Object.freeze({number:5,id:'plaza',name:'중앙광장',x:0,z:0,half:19}),
 Object.freeze({number:6,id:'winter-land',name:'겨울 놀이공원',x:72,z:-18,half:15,reserved:true}),
 Object.freeze({number:7,id:'winter-walk',name:'산책로',x:-72,z:72,half:22.5,reserved:true}),
 Object.freeze({number:8,id:'rink',name:'아이스링크',x:0,z:69.75,half:28.5}),
 Object.freeze({number:9,id:'market',name:'위드스퀘어',x:72,z:72,half:22.5,reserved:true})
]);
export function expansionLayout(winter){
 const oldLimit=winter?24:19,limit=winter?ADMIN_MAP_LIMIT:oldLimit*3,loop=oldLimit*1.86,plots=[],trees=[],rocks=[],banks=[],roads=[];
 let seed=winter?98731:48517;function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
 // Only the two existing cottage IDs are used by the shared room builder.
 if(winter)plots.push(...ADMIN_WINTER_DISTRICTS.filter(p=>p.id==='east-north'||p.id==='east-south'||p.reserved).map(p=>({...p})));
 else{
  for(const x of [-1,1])for(const z of [-1,1])plots.push({id:(x<0?'west':'east')+'-'+(z<0?'north':'south'),x:x*(loop-9),z:z*(loop-9),half:9});
  Object.assign(plots.find(p=>p.id==='east-north'),{x:14,z:-14,half:7});
 }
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
 if(winter){
  roads.length=0;
  const H=(x,z,w)=>roads.push({x,z,w,d:4.2,axis:'x'}),V=(x,z,d)=>roads.push({x,z,w:4.2,d,axis:'z'});
  // Keep the 3x3 district topology while extending links to the relocated facilities.
  H(-66,0,84);H(59,0,70); // east promenade reaches the Ferris wheel forecourt
  V(0,-57.5,67); // core to tower entrance at -90.5
  H(0,-36.5,144);H(0,44,74);H(0,94,74);
  V(0,34.25,19.5);V(0,101,14); // south core approach and spawn
  for(const x of [-37,37])V(x,28.75,130.5);
  V(72,-52,31.6);V(-72,-46.25,19.5);H(-60.25,-54.8,23.5); // game house and east sled station
  V(-72,-7,14);V(72,-5.5,11);
  // Bypass the central clock tower on both sides, keeping the south gate and game house connected.
  V(72,-30.75,11.5);H(72,-25,18);H(72,-11,18);V(63,-18,14);V(81,-18,14);H(72,-55,38);
  for(const x of [-72,72])V(x,35,70);
  H(72,44,70);H(-72,44,70);H(72,94,70);H(-72,94,70);
 }
 const originalRoads=roads.map(p=>({...p}));
 function open(x,z,r=2){
  if(Math.max(Math.abs(x),Math.abs(z))<oldLimit+3)return false;
  if(plots.some(p=>Math.abs(x-p.x)<p.half+r&&Math.abs(z-p.z)<p.half+r))return false;
  if(originalRoads.some(p=>Math.abs(x-p.x)<p.w/2+r+.7&&Math.abs(z-p.z)<p.d/2+r+.7))return false;
  return Math.max(Math.abs(x),Math.abs(z))<limit-r;
 }
 // A deterministic loose grove distribution with open paths between districts.
 for(let x=-limit+4;x<=limit-4;x+=winter?10.8:7.2)for(let z=-limit+4;z<=limit-4;z+=winter?10.8:7.2){
  const xx=x+(rand()-.5)*2.1,zz=z+(rand()-.5)*2.1;
  if(rand()<.56&&open(xx,zz,2.5))trees.push({x:xx,z:zz,h:winter?4.5+rand()*1.35:3.4+rand()*1.1});
  else if(rand()<.55&&open(xx,zz,1.4)){const size=.22+rand()*.22;rocks.push({x:xx,z:zz,r:size,h:.16+rand()*.12});}
  if(winter&&rand()<.45&&open(xx+1.8,zz+1.1,1.1))banks.push({x:xx+1.8,z:zz+1.1,r:.55+rand()*.35,h:.10+rand()*.1});
 }
 // Filter after deterministic generation so all retained scenery stays in place.
 const clearWinter=o=>!(o.x>WINTER_LAND.bounds.minX&&o.x<WINTER_LAND.bounds.maxX&&o.z>WINTER_LAND.bounds.minZ&&o.z<WINTER_LAND.bounds.maxZ)&&!(o.z< -40&&((o.x< -40)||(Math.abs(o.x)<33)))&&!overlapsRink(o,o.r+3)&&!roads.some(p=>Math.abs(o.x-p.x)<p.w/2+o.r+.7&&Math.abs(o.z-p.z)<p.d/2+o.r+.7);
 return {oldLimit,limit,loop,plots,trees:winter?[]:trees,rocks:winter?rocks.filter(clearWinter):rocks,banks:winter?banks.filter(clearWinter):banks,roads};
}
export function buildExpansion(T,winter){
 const layout=expansionLayout(winter),root=new T.Group(),obstacles=[],chunks=[];
 root.name=winter?'Winter outer districts':'Meadow outer districts';
 const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.9,...extra});
 const road=mat(winter?0xaeb5bf:0xe5d6b5),border=mat(winter?0x858d9d:0xc3b492),wood=mat(0x795744),foliage=mat(0xffffff),snow=mat(0xf3f8ff),rockMat=mat(winter?0xa4b0bf:0xb6bba6);
 function flat(w,d,m,x,z,y){const a=new T.Mesh(new T.PlaneGeometry(w,d),m);a.rotation.x=-Math.PI/2;a.position.set(x,y,z);a.receiveShadow=true;root.add(a);}
 for(const p of layout.roads){flat(p.w+(winter&&p.axis==='z'?.6:.35),p.d+(winter&&p.axis==='x'?.6:.35),border,p.x,p.z,.005+(p.axis==='x'?.0008:0));flat(p.w,p.d,road,p.x,p.z,.016+(p.axis==='x'?.001:0));}
 // Admin-only visual guide for district 4. Use the 72-unit district, not the smaller legacy cottage plot.
 if(winter){
  const guide=new T.Group();guide.name='Housing district 4 · visual guide only';root.add(guide);
  const h=ADMIN_DISTRICT_SIZE/2-.45,cx=-ADMIN_DISTRICT_SIZE,cz=0;
  const rim=new T.MeshBasicMaterial({color:0xffcf70,side:T.DoubleSide,toneMapped:false});
  const line=(w,d,x,z)=>{const m=new T.Mesh(new T.PlaneGeometry(w,d),rim);m.rotation.x=-Math.PI/2;m.position.set(x,.085,z);m.renderOrder=2;guide.add(m);};
  for(const s of [-1,1]){line(2*h,.38,cx,cz+s*h);line(.38,2*h,cx+s*h,cz);}

 }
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


 // Layout preview only: flat-world movement retained. Slope is a solid visual structure, not a playable ride.
 // Separate open, non-concentric sky ribbons. Coordinates are world metres.
export const AURORA_RIBBONS=Object.freeze([
 Object.freeze({x:-12,z:-151,angle:.10,length:174,b:85.6,h:76,p:0,gain:1.12,w:1.0,tint:.08}),
 Object.freeze({x:112,z:-80,angle:1.10,length:82,b:96,h:65,p:2.2,gain:.76,w:.86,tint:.58}),
 Object.freeze({x:-139,z:-8,angle:1.38,length:101,b:88,h:77,p:4.1,gain:.85,w:.90,tint:.20}),
 Object.freeze({x:108,z:113,angle:-.66,length:109,b:82.4,h:60,p:5.4,gain:.82,w:1.06,tint:.70}),
 Object.freeze({x:-52,z:136,angle:.24,length:72,b:106.4,h:53,p:7.2,gain:.57,w:.70,tint:.38})
]);
export function auroraRibbonPoint(c,u,v,time){
 const t=time*.047+c.p,q=u-.5,s=q*c.length,f=u*Math.PI*2;
 const wave=f*1.25+t+.58*Math.sin(f*.65-t*.43);
 const n=c.w*(17*Math.sin(wave)+6*Math.sin(f*2.2-t*.71)+2.4*Math.sin(f*4.2+t*.42))+v*(7*Math.sin(f*1.8+t*.65)+3*Math.sin(f*3.3-t*.3));
 const edge=c.b+9*Math.sin(f*.83+t)+4*Math.sin(f*2.6-t*.4)+6*q;
 const stretch=.79+.21*Math.sin(f*1.5+t*.51);
 const cs=Math.cos(c.angle),sn=Math.sin(c.angle);
 return {x:c.x+cs*s-sn*n,y:edge+c.h*v*stretch,z:c.z+sn*s+cs*n};
}
// Supplemental large, layered and multicolour aurora. The original five ribbons remain unchanged.
export const AURORA_EXTRA=Object.freeze([
 Object.freeze({name:'Grand flowing veil',x:-10,z:-78,angle:-.16,length:236,b:82.4,h:105,p:1.3,gain:.86,w:1.24,style:0,tint:.12}),
 Object.freeze({name:'Layered emerald curtain',x:-4,z:-99,angle:.10,length:188,b:96,h:89,p:3.1,gain:.68,w:1.08,style:1,tint:.20}),
 Object.freeze({name:'Layered violet curtain',x:8,z:-115,angle:.24,length:152,b:106.4,h:79,p:5.2,gain:.59,w:.93,style:1,tint:.84}),
 Object.freeze({name:'Multicolour southern silk',x:39,z:73,angle:-.42,length:208,b:86.4,h:92,p:7.1,gain:.80,w:1.17,style:2,tint:.66}),
 // Above the central village: slanted, open curtains visible from ground level.
 Object.freeze({name:'Village crown emerald veil',x:-12,z:-18,angle:.33,length:186,b:79.2,h:88,p:9.1,gain:.91,w:1.06,style:3,tint:.15}),
 Object.freeze({name:'Plaza overlapping turquoise silk',x:16,z:9,angle:-.35,length:155,b:91.2,h:75,p:11.3,gain:.71,w:.93,style:3,tint:.42}),
 Object.freeze({name:'Village violet rose cascade',x:39,z:-19,angle:1.05,length:128,b:84.8,h:83,p:13.5,gain:.78,w:1.11,style:4,tint:.88}),
 Object.freeze({name:'Southern village pastel fan',x:-31,z:43,angle:-.83,length:144,b:95.2,h:67,p:15.6,gain:.66,w:.90,style:4,tint:.54})
]);
export function extraAuroraPoint(c,u,v,time){
 const t=time*.038+c.p,f=u*Math.PI*2,q=u-.5;
 const wave=f*(1.06+.16*c.style)+t+.70*Math.sin(f*.72-t*.32);
 const n=c.w*(22*Math.sin(wave)+9*Math.sin(f*2.45-t*.61)+3*Math.sin(f*4.1+t*.32))+v*(10*Math.sin(f*1.72+t*.51)+4*Math.sin(f*3.35-t*.29))+(c.style>2.5?v*(36+8*Math.sin(f+t*.25)):0);
 const edge=c.b+12*Math.sin(f*.78+t)+5*Math.sin(f*2.35-t*.41)+9*q;
 const y=edge+c.h*v*(.79+.21*Math.sin(f*1.24+t*.44));
 const cs=Math.cos(c.angle),sn=Math.sin(c.angle);
 return {x:c.x+cs*q*c.length-sn*n,y,z:c.z+sn*q*c.length+cs*n};
}
export function extraAuroraGeometry(compact=false){
 const positions=[],uv=[],layout=[],shape=[],style=[],indices=[];
 for(const c of AURORA_EXTRA){
  const overhead=c.style>2.5,nx=overhead?(compact?52:88):(compact?64:108),ny=overhead?(compact?8:14):(compact?10:16);
  const start=positions.length/3;
  for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++){
   positions.push(0,0,0);uv.push(x/nx,y/ny);
   layout.push(c.x,c.z,c.angle,c.length);shape.push(c.b,c.h,c.p,c.gain);style.push(c.w,c.style,c.tint);
  }
  for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){const p=start+y*(nx+1)+x,q=p+nx+1;indices.push(p,p+1,q,p+1,q+1,q);}
 }
 return {positions,uv,layout,shape,style,indices};
}
function buildExtraAurora(T,uniforms,compact){
 const data=extraAuroraGeometry(compact),g=new T.BufferGeometry();
 for(const [name,array,size] of [['position',data.positions,3],['uv',data.uv,2],['ribbonLayout',data.layout,4],['ribbonShape',data.shape,4],['ribbonStyle',data.style,3]])g.setAttribute(name,new T.Float32BufferAttribute(array,size));
 g.setIndex(data.indices);
 const material=new T.ShaderMaterial({uniforms:{...uniforms},side:T.DoubleSide,transparent:true,depthWrite:false,depthTest:true,blending:T.AdditiveBlending,toneMapped:false,forceSinglePass:true,
 vertexShader:`
  uniform float clock;
  attribute vec4 ribbonLayout,ribbonShape;
  attribute vec3 ribbonStyle;
  varying vec2 vUv;
  varying vec4 vData;
  varying float vTint,vFold;
  void main(){
   vUv=uv;float u=uv.x,v=uv.y,q=u-.5,f=u*6.28318530718;
   float t=clock*.038+ribbonShape.z,kind=ribbonStyle.y;
   float wave=f*(1.06+.16*kind)+t+.70*sin(f*.72-t*.32);
   float n=ribbonStyle.x*(22.*sin(wave)+9.*sin(f*2.45-t*.61)+3.*sin(f*4.1+t*.32))+v*(10.*sin(f*1.72+t*.51)+4.*sin(f*3.35-t*.29));
   if(kind>2.5)n+=v*(36.+8.*sin(f+t*.25));
   vec2 axis=vec2(cos(ribbonLayout.z),sin(ribbonLayout.z));
   vec2 xz=ribbonLayout.xy+axis*q*ribbonLayout.w+vec2(-axis.y,axis.x)*n;
   float edge=ribbonShape.x+12.*sin(f*.78+t)+5.*sin(f*2.35-t*.41)+9.*q;
   float y=edge+ribbonShape.y*v*(.79+.21*sin(f*1.24+t*.44));
   vData=vec4(ribbonShape.z,ribbonShape.w,kind,t);vTint=ribbonStyle.z;vFold=.74+.26*sin(wave+f*.65);
   gl_Position=projectionMatrix*modelViewMatrix*vec4(xz.x,y,xz.y,1.);
  }`,
 fragmentShader:`
  uniform float clock,strength;
  varying vec2 vUv;
  varying vec4 vData;
  varying float vTint,vFold;
  void main(){
   float u=vUv.x,v=vUv.y,phase=vData.x,gain=vData.y,kind=vData.z,t=vData.w;
   float ends=smoothstep(0.,.15,u)*smoothstep(0.,.19,1.-u);
   float y=v-.014*sin(u*31.+t)-.010*sin(u*55.-t*.7);
   float lower=smoothstep(-.015,.09,y),top=1.-smoothstep(.48,1.,v);
   float rayPhase=u*175.+4.*sin(u*38.+t*.7)+1.3*sin(u*84.-t*.43);
   float rayDetail=1.-smoothstep(.7,2.8,fwidth(rayPhase));
   float rays=.67+.33*sin(rayPhase)*rayDetail;
   float swell=.65+.35*sin(u*17.-clock*.105+phase+.6*sin(u*32.+t));
   float ribbon=lower*top*exp(-max(0.,y)*2.0);
   float core=exp(-pow((y-.10)/.075,2.))*lower;
   float mist=lower*(1.-smoothstep(.57,1.,v))*exp(-max(0.,y)*1.1);
   float blend=.5+.5*sin(u*11.-t*.65+phase);
   vec3 emerald=mix(vec3(.08,.94,.38),vec3(.12,.95,.75),blend);
   vec3 aqua=mix(vec3(.12,.65,.99),vec3(.10,.95,.78),blend);
   vec3 pink=mix(vec3(.50,.26,.99),vec3(.95,.22,.59),blend);
   vec3 col=mix(emerald,aqua,smoothstep(.08,.57,y));
   col=mix(col,pink,smoothstep(.25,.80,y)*(.55+.4*vTint));
   if(kind>1.5){
    float flow=.5+.5*sin(u*12.+t*.68+2.5*y);
    col=mix(col,mix(aqua,pink,flow),.58+.19*sin(u*8.-t));
    col=mix(col,vec3(.82,.96,.29),.34*(1.-smoothstep(.06,.24,y))*(1.-flow));
   }else if(kind>.5){
    col=mix(col,mix(aqua,pink,vTint),.24+.25*vTint);
   }
   col=mix(col,vec3(.68,1.,.86),core*.16);
   float varied=.58+.42*smoothstep(-.6,.7,sin(u*22.+phase)+.38*sin(u*39.-t*.3));
   float opacity=ends*vFold*gain*strength*varied*(ribbon*(.16+.41*rays)*swell+.18*core+.10*mist);
   gl_FragColor=vec4(col,clamp(opacity,0.,.54));
  }`});
 const mesh=new T.Mesh(g,material);mesh.name='Grand layered and multicolour aurora · single batch';mesh.frustumCulled=false;
 return mesh;
}
export function buildNorthPreview(T){
  const root=new T.Group(),obstacles=[];root.name='Admin winter northern districts';
  const snow=new T.MeshStandardMaterial({color:0xe8f4ff,roughness:.82}),wood=new T.MeshStandardMaterial({color:0x946448,roughness:.85}),rail=new T.MeshStandardMaterial({color:0x75503a}),gold=new T.MeshStandardMaterial({color:0xffc06e,emissive:0xa85e16,emissiveIntensity:.4});
  const box=new T.BoxGeometry(1,1,1);
  function block(x,y,z,w,h,d,mat){const m=new T.Mesh(box,mat);m.position.set(x,y,z);m.scale.set(w,h,d);m.castShadow=true;m.receiveShadow=true;root.add(m);return m;}
  function solid(x,z,r,h){obstacles.push({x,z,r,h,cameraSpheres:[{x,y:h*.5,z,r:Math.max(r,h*.4)}]});}
  function label(x,z,title,sub){const c=document.createElement('canvas');c.width=512;c.height=160;const ctx=c.getContext('2d');ctx.fillStyle='#684730';ctx.fillRect(0,0,512,160);ctx.strokeStyle='#e5bb78';ctx.lineWidth=10;ctx.strokeRect(8,8,496,144);ctx.textAlign='center';ctx.fillStyle='#fff3d5';ctx.font='bold 43px sans-serif';ctx.fillText(title,256,68);ctx.font='26px sans-serif';ctx.fillText(sub,256,120);const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;const m=new T.Mesh(new T.PlaneGeometry(5.8,1.8),new T.MeshBasicMaterial({map,side:T.DoubleSide}));m.position.set(x,2.4,z);root.add(m);for(const dx of [-2.3,2.3]){block(x+dx,.9,z,.18,1.8,.18,wood);solid(x+dx,z,.23,1.8);}}
  // Northwest: sculpted slope, descent faces south. Solid hill prevents walking into raised snow.
  const verts=[],idx=[],nx=18,nz=24;
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){const u=i/nx,v=j/nz,x=-72+(u-.5)*34,z=-105+v*48;const y=8.5*Math.pow(1-v,1.35)*Math.pow(Math.sin(Math.PI*u),.45)*Math.min(1,v*9);verts.push(x,y,z);}
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i,b=a+nx+1;idx.push(a,b,a+1,a+1,b,b+1);}
  const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(verts,3));geom.setIndex(idx);geom.computeVertexNormals();const hill=new T.Mesh(geom,snow);hill.receiveShadow=true;hill.castShadow=true;root.add(hill);
  for(let x=-87;x<=-60;x+=3.3)for(let z=-103;z<=-62;z+=3.3)solid(x,z,2.45,8.5);
  for(const x of [-90])for(let z=-104;z<=-59;z+=3){block(x,.62,z,.22,1.24,.22,wood);solid(x,z,.30,1.24);if(z< -59)block(x,.85,z+1.5,.13,.18,3,rail);}
  obstacles.push(...sledWalkGuards());
  const tower=buildCrystalTower(T);root.add(tower.root);obstacles.push(...tower.obstacles);
  const park=buildWinterLandPreview(T);root.add(park.root);obstacles.push(...park.obstacles);
  // Reserved plots remain clear without development signs or temporary markers.
  // Five independent open-ended curtains: no closed or concentric arcs.
  const uniforms={clock:{value:0},strength:{value:0}};
  const aurora=new T.Group();aurora.name='Floating open aurora ribbons';
  const curtains=AURORA_RIBBONS;
  const compact=typeof matchMedia==='function'&&(matchMedia('(any-pointer:coarse)').matches||(navigator.deviceMemory||8)<=4);
  const lightColors=[new T.Color(0x79f5c9),new T.Color(0x87d9ff),new T.Color(0xc68bff)];
  const wash=new T.Color(),accent=new T.Color();let baseLight=null;
  for(const c of curtains){
   const g=new T.PlaneGeometry(1,1,compact?80:128,compact?12:18);
   const mat=new T.ShaderMaterial({uniforms:{...uniforms,center:{value:new T.Vector2(c.x,c.z)},axis:{value:new T.Vector2(Math.cos(c.angle),Math.sin(c.angle))},span:{value:c.length},base:{value:c.b},height:{value:c.h},phase:{value:c.p},layerGain:{value:c.gain},waveScale:{value:c.w},tint:{value:c.tint}},side:T.DoubleSide,transparent:true,depthWrite:false,depthTest:true,blending:T.AdditiveBlending,toneMapped:false,forceSinglePass:true,
    vertexShader:`
     uniform float clock,span,base,height,phase,waveScale;
      uniform vec2 center,axis;
      varying vec2 vUv;varying float fold;
      void main(){
       vUv=uv;
       float u=uv.x,v=uv.y,q=u-.5,t=clock*.047+phase,f=u*6.28318530718;
       float wave=f*1.25+t+.58*sin(f*.65-t*.43);
       float n=waveScale*(17.0*sin(wave)+6.0*sin(f*2.2-t*.71)+2.4*sin(f*4.2+t*.42));
       n+=v*(7.0*sin(f*1.8+t*.65)+3.0*sin(f*3.3-t*.3));
       vec2 p=center+axis*(q*span)+vec2(-axis.y,axis.x)*n;
       float edge=base+9.0*sin(f*.83+t)+4.0*sin(f*2.6-t*.4)+6.0*q;
       float stretch=.79+.21*sin(f*1.5+t*.51);
       fold=.79+.21*sin(wave+f*.8);
       gl_Position=projectionMatrix*modelViewMatrix*vec4(p.x,edge+height*v*stretch,p.y,1.0);
      }`,
     fragmentShader:`
     uniform float clock,strength,phase,layerGain,tint;
     varying vec2 vUv;varying float fold;
     void main(){
      float u=vUv.x,v=vUv.y,t=clock*.065+phase;
      float ends=smoothstep(0.,.14,u)*smoothstep(0.,.18,1.-u);
      float sway=.012*sin(u*28.+t)+.009*sin(u*57.-t*.7);
      float y=v-sway;
      float lower=smoothstep(-.005,.075,y);
      float fade=1.-smoothstep(.39,1.,v);
      float broad=lower*fade*exp(-max(0.,y)*2.5);
      float d=(y-.105)/.077;
      float core=exp(-d*d)*lower;
      float drift=u+.008*sin(u*19.+t*.48);
      float rayPhase=drift*156.+2.8*sin(u*39.+t*.55);
      float finePhase=drift*305.+1.8*sin(u*83.-t*.37);
      // Fade high frequency detail as its projected pixel width shrinks.
      float detail=1.-smoothstep(.65,2.6,fwidth(rayPhase));
      float fineDetail=1.-smoothstep(.65,2.6,fwidth(finePhase));
      float rays=.66+.22*sin(rayPhase)*detail+.12*sin(finePhase)*fineDetail;
      float pulse=.68+.32*sin(u*14.+t*.72+.6*sin(u*31.-t*.36));
      float travelling=.66+.34*sin(u*27.-clock*.13+phase+1.2*sin(u*8.+t));
      float colorFlow=.5+.5*sin(u*13.+t*.72);
      vec3 green=mix(vec3(.09,.92,.37),vec3(.08,.88,.68),colorFlow);
      vec3 teal=mix(vec3(.10,.68,.94),vec3(.20,.92,.73),.5+.5*sin(u*8.-t*.5));
      vec3 violet=mix(vec3(.36,.27,.92),vec3(.72,.32,.90),.5+.5*sin(u*19.-t*.43));
      vec3 col=mix(green,teal,smoothstep(.13,.55,y));
      col=mix(col,violet,smoothstep(.30,.79,y)*(.62+.26*colorFlow));
      col=mix(col,vec3(.88,.26,.73),tint*smoothstep(.12,.64,y)*.55);
      col=mix(col,mix(vec3(.65,1.,.42),vec3(.61,1.,.87),colorFlow),core*.38);
      float wisps=smoothstep(.24,.48,y)*(1.-smoothstep(.68,1.,v))*(.12+.09*rays);
      float veil=lower*exp(-max(0.,y)*1.6)*(1.-smoothstep(.62,1.,v));
      float breaks=mix(.28,1.,smoothstep(-.66,.48,sin(u*19.+phase+.22*sin(t))+.38*sin(u*37.-t*.24)));
       float alpha=ends*fold*pulse*breaks*strength*layerGain*(broad*(.18+.51*rays)*travelling+.24*core+.16*veil+wisps);
      gl_FragColor=vec4(col,clamp(alpha,0.,.82));
     }`});
   const mesh=new T.Mesh(g,mat);mesh.frustumCulled=false;aurora.add(mesh);
  }
  aurora.add(buildExtraAurora(T,uniforms,compact));
  root.add(aurora);aurora.visible=false;
  return {root,obstacles,tower,rides:park.rides,audio:park.audio,walkableSurfaces:park.walkableSurfaces,update(t,night,pos,phase=night?'night':'day',lighting=null){
   park.update(t,night,pos);tower.updateLighting(t,'night',pos,night);aurora.visible=!!night;uniforms.clock.value=t;uniforms.strength.value=night?1:0;
   if(lighting){
    const {hemisphere,sun,sky}=lighting;
    if(sky?.uniforms?.auroraClock){sky.uniforms.auroraClock.value=t;sky.uniforms.auroraStrength.value=night?1:0;}
    if(hemisphere&&sun){
     baseLight??={h:hemisphere.color.clone(),g:hemisphere.groundColor.clone(),s:sun.color.clone(),ambient:hemisphere.intensity,key:sun.intensity};
     const x=pos?.x||0,z=pos?.z||0,flow=t*.075+x*.011-z*.008,blend=.5+.5*Math.sin(flow),violet=.5+.5*Math.sin(flow*.68+1.8);
     const pulse=night?(.76+.24*Math.sin(t*.105+Math.sin(flow*.65))):0;
     wash.copy(lightColors[0]).lerp(lightColors[1],blend*.8).lerp(lightColors[2],violet*.42);
     accent.copy(lightColors[1]).lerp(lightColors[2],violet*.52);
     hemisphere.color.copy(baseLight.h).lerp(wash,.48*pulse);
     hemisphere.groundColor.copy(baseLight.g).lerp(accent,.24*pulse);
     hemisphere.intensity=baseLight.ambient+.23*pulse;
     sun.color.copy(baseLight.s).lerp(wash,.19*pulse);
     sun.intensity=baseLight.key+.10*pulse;
    }
   }
  }};
 }

export const TOWER_SPEC=Object.freeze({x:0,z:-95,height:50,radius:12,walkRadius:10.7,entryZ:-90.5,rideSeconds:8.5});
export function towerRideHeight(progress,descending=false){
 const p=Math.max(0,Math.min(1,progress)),ease=p*p*(3-2*p);return TOWER_SPEC.height*(descending?1-ease:ease);
}
export function constrainTowerWalk(x,z){
 const s=TOWER_SPEC,dx=x-s.x,dz=z-s.z,r=Math.hypot(dx,dz);
 if(r<3.1)return r<.001?{x:s.x,z:s.z+3.1}:{x:s.x+dx*3.1/r,z:s.z+dz*3.1/r};
 if(r>s.walkRadius)return {x:s.x+dx*s.walkRadius/r,z:s.z+dz*s.walkRadius/r};return {x,z};
}
// Stage 4 lighting targets in linear intensity; dusk stays warm and night stays restrained.
export function towerLightingTarget(time){
 return .94; // Christmas map is night-only; no time-of-day control.
}
export function towerLightPulse(height,open,lastHeight,maxHeight=50){
 const y=Math.max(0,Math.min(maxHeight,Number.isFinite(height)?height:0)),d=Number.isFinite(lastHeight)?y-lastHeight:0;
 return {height:y,direction:Math.abs(d)>.00001?Math.sign(d):0,active:Math.abs(d)>.00001&&open<.01};
}
// Stage 5: night-only tower ride timeline, independent of the released world.
export function towerRideFrame(age,down=false,spec=TOWER_SPEC){
 const close=.65,travel=spec.rideSeconds,open=.65,t=Math.max(0,Number.isFinite(age)?age:0);
 const clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>x*x*(3-2*x);
 const p=clamp((t-close)/travel),q=clamp((t-close-travel)/open);
 const phase=t<close?'closing':t<close+travel?'moving':t<close+travel+open?'opening':'arrived';
 return {height:spec.height*(down?1-ease(p):ease(p)),open:t<close?1-ease(clamp(t/close)):ease(q),phase,direction:down?-1:1,speed:spec.height*6*p*(1-p)/travel,done:phase==='arrived'};
}
// Local, opt-in procedural effects. No external downloads, looping audio files,
// or sound outside the active lift. A single context is created on a gesture.
// Keep the orbit outside the opaque cabin roof while allowing glass views.
export function towerCameraLimit(origin,dx,dy,dz,wanted,floorHeight,spec=TOWER_SPEC){
 if(!origin||!Number.isFinite(wanted)||wanted<=0||Math.abs(dy)<1e-7)return wanted;
 const t=(floorHeight+3.36-origin.y)/dy;
 if(t<=0||t>=wanted)return wanted;
 return Math.hypot(origin.x+dx*t-spec.x,origin.z+dz*t-spec.z)<=2.57?Math.max(.12,t-.14):wanted;
}
export function createTowerRideAudio(){
 let ctx=null,bus=null,motor=null,motorGain=null,phase='',generation=0,ready=false,pending=false;
 const voices=new Set();
 function silence(){if(motor){try{motor.stop();}catch{}try{motor.disconnect();motorGain.disconnect();}catch{}motor=null;motorGain=null;}}
 function pause(){generation++;ready=false;pending=false;phase='';silence();for(const v of voices){try{v.stop();}catch{}try{v.disconnect();}catch{}}voices.clear();if(ctx&&bus){try{bus.gain.cancelScheduledValues(ctx.currentTime);bus.gain.setValueAtTime(0,ctx.currentTime);}catch{}}}
 async function begin(enabled){
  pause();if(!enabled)return false;
  const token=generation;pending=true;
  try{
   if(!ctx){const A=globalThis.AudioContext||globalThis.webkitAudioContext;if(!A)return false;ctx=new A();bus=ctx.createGain();bus.gain.value=0;bus.connect(ctx.destination);}
   await ctx.resume();if(token!==generation||ctx.state!=='running')return false;
   bus.gain.setValueAtTime(.30,ctx.currentTime);ready=true;return true;
  }catch{return false;}finally{if(token===generation)pending=false;}
 }
 function tone(hz,delay,length,volume=.09,type='sine'){
  if(!ready||!ctx||ctx.state!=='running')return;
  const start=ctx.currentTime+delay,o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.value=hz;
  g.gain.setValueAtTime(.0001,start);g.gain.exponentialRampToValueAtTime(volume,start+.035);g.gain.exponentialRampToValueAtTime(.0001,start+length);
  o.connect(g);g.connect(bus);voices.add(o);o.onended=()=>{voices.delete(o);try{o.disconnect();g.disconnect();}catch{}};o.start(start);o.stop(start+length+.02);
 }
 function update(frame,enabled){
  if(!enabled){if(ready||pending||voices.size)pause();return;}if(!ready||!ctx||ctx.state!=='running')return;
  if(phase!==frame.phase){
   phase=frame.phase;
   if(phase==='closing'){tone(440,0,.16,.065);tone(660,.12,.23,.07);}
   if(phase==='moving'){
    silence();tone(frame.direction>0?523.25:392,0,.28,.065);
    motor=ctx.createOscillator();motor.type='sine';motor.frequency.value=48;motorGain=ctx.createGain();motorGain.gain.value=.0001;motor.connect(motorGain);motorGain.connect(bus);motor.start();
   }
   if(phase==='opening'||phase==='arrived'){silence();if(phase==='opening'){tone(659.25,0,.52,.12);tone(880,.16,.55,.10);}}
  }
  if(motor&&frame.phase==='moving'){const speed=Math.max(0,Math.min(1,frame.speed/9));motor.frequency.setTargetAtTime(45+speed*22,ctx.currentTime,.12);motorGain.gain.setTargetAtTime(.004+speed*.045,ctx.currentTime,.12);}
 }
 function dispose(){pause();if(ctx){try{void ctx.close().catch(()=>{});}catch{}ctx=null;bus=null;}}
 function finish(){generation++;pending=false;ready=false;phase='';silence();if(ctx&&bus){try{const t=ctx.currentTime;bus.gain.cancelScheduledValues(t);bus.gain.setTargetAtTime(0,t+.12,.025);}catch{}}}
 return {begin,update,finish,pause,dispose};
}
// Open-air terrace above the lift, with a separate curved walkable stair.
export const AURORA_TERRACE=Object.freeze({height:55.6,radius:8.45,walkRadius:7.75,stairRadius:9.5,angle:1.8,steps:32,width:2.10});
export function terraceStairPoint(s,spec=TOWER_SPEC){
 const a=AURORA_TERRACE,arc=a.stairRadius*a.angle,total=arc+a.stairRadius-a.walkRadius;
 s=Math.max(0,Math.min(total,s));
 const theta=Math.min(a.angle,s/a.stairRadius),r=s<=arc?a.stairRadius:a.stairRadius-(s-arc);
 const k=s<=0?0:Math.min(a.steps,Math.floor(s/arc*a.steps)+1);
 return {x:spec.x+Math.sin(theta)*r,y:spec.height+(a.height-spec.height)*k/a.steps,z:spec.z+Math.cos(theta)*r,tx:s<arc?Math.cos(theta):-Math.sin(theta),tz:s<arc?-Math.sin(theta):-Math.cos(theta),s,total};
}
export function terraceDeckMove(state,dx,dz,spec=TOWER_SPEC){
 const a=AURORA_TERRACE,arc=a.stairRadius*a.angle,total=arc+a.stairRadius-a.walkRadius;
 const level=state.level||'lower',x=state.x,z=state.z;
 if(level==='stair'){
  const p=terraceStairPoint(state.progress,spec),delta=dx*p.tx+dz*p.tz;
  let q=p.s+delta;
  // Accept the inward bridge direction at the bend, but never reverse a descent.
  if(p.s>=arc-.25&&p.s<arc){const inward=-dx*Math.sin(a.angle)-dz*Math.cos(a.angle);if(inward>Math.max(.001,Math.abs(delta)*2))q=Math.max(q,p.s+inward);}
  if(q<0)return {level:'lower',x:spec.x-.20,y:spec.height,z:spec.z+a.stairRadius,progress:0};
  if(q>=total){const r=a.walkRadius-.08;return {level:'upper',x:spec.x+Math.sin(a.angle)*r,y:a.height,z:spec.z+Math.cos(a.angle)*r,progress:total};}
  const v=terraceStairPoint(q,spec);return {...v,level:'stair',progress:q};
 }
 const rx=x+dx-spec.x,rz=z+dz-spec.z;
 if(level==='upper'){
  const end=terraceStairPoint(total,spec),out=dx*Math.sin(a.angle)+dz*Math.cos(a.angle);
  if(out>0&&Math.hypot(x-end.x,z-end.z)<.95&&Math.hypot(rx,rz)>=a.walkRadius-.18){
   const q=total-Math.min(.35,out),v=terraceStairPoint(q,spec);return {...v,level:'stair',progress:q};
  }
  const r=Math.hypot(rx,rz),k=r>a.walkRadius?a.walkRadius/r:1;
  return {level:'upper',x:spec.x+rx*k,y:a.height,z:spec.z+rz*k,progress:total};
 }
 const begin=terraceStairPoint(0,spec);
 if(dx>0&&Math.hypot(x-begin.x,z-begin.z)<.95&&Math.abs(z-begin.z)<.85&&x+dx>=begin.x-.12){
  const q=Math.max(0,Math.min(.35,x+dx-begin.x)),v=terraceStairPoint(q,spec);return {...v,level:'stair',progress:q};
 }
 let p=constrainTowerWalk(x+dx,z+dz);
 for(const px of [-2.45,2.45])for(const pz of [-2.45,2.45]){
  const ox=spec.x+px,oz=spec.z+pz,vx=p.x-ox,vz=p.z-oz,d=Math.hypot(vx,vz);
  if(d<.83){const ux=d>1e-6?vx/d:px/Math.hypot(px,pz),uz=d>1e-6?vz/d:pz/Math.hypot(px,pz);p={x:ox+ux*.83,z:oz+uz*.83};}
 }
 p=constrainTowerWalk(p.x,p.z);
 const lx=p.x-spec.x,lz=p.z-spec.z,rad=Math.hypot(lx,lz),theta=Math.atan2(lx,lz);
 if(theta>.065&&theta<.96&&rad>8.05&&rad<10.7){
  const oldRad=Math.hypot(x-spec.x,z-spec.z),safe=oldRad>10.62?10.7:8.05;
  p={x:spec.x+lx*safe/rad,z:spec.z+lz*safe/rad};
 }
 return {...p,level:'lower',y:spec.height,progress:0};
}
// Five-person lift and deck positions, independently testable.
export function planAuroraGroup({mode,level,progress,origin,heading,offsets,spec,terrace,moveTerrace,stairPoint,spacing=1.45}) {
  if(!origin||![origin.x,origin.y,origin.z,heading,spacing].every(Number.isFinite)||spacing<=0||!Array.isArray(offsets)||offsets.length>4)throw new TypeError("Invalid aurora formation");
  if(mode==="ascending"||mode==="descending"){
    const corners=[[-1.1,-1.1],[1.1,-1.1],[-1.1,1.1],[1.1,1.1]];
    return offsets.map((_,i)=>({x:spec.x+corners[i][0],y:origin.y,z:spec.z+corners[i][1],heading}));
  }
  if(mode!=="top"||!terrace||typeof moveTerrace!=="function")return offsets.map(()=>null);
  if(level==="stair"){
    if(typeof stairPoint!=="function")return offsets.map(()=>null);
    const total=stairPoint(0).total,occupied=[progress],result=[];
    // Follow in single file. Near an endpoint use the available side instead.
    for(let i=0;i<offsets.length;i++){
      let best=null;
      for(let k=1;k<=4;k++)for(const sign of [-1,1]){
        const q=progress+sign*k*spacing;
        if(best===null&&q>=0&&q<=total&&occupied.every(v=>Math.abs(q-v)>=spacing-.00001))best=q;
      }
      if(best===null){result.push(null);continue;}
      occupied.push(best);const p=stairPoint(best);
      result.push({x:p.x,y:p.y,z:p.z,heading:Math.atan2(p.tx,p.tz)*(1)+ (Math.cos(heading-Math.atan2(p.tx,p.tz))<0?Math.PI:0)});
    }
    return result;
  }
  const occupied=[origin],result=[];
  const candidates=(offset)=>{
    const list=[offset];
    for(const radius of [spacing,spacing*1.5,spacing*2,spacing*2.5])for(let j=0;j<16;j++){const a=heading+j*Math.PI/8;list.push([Math.sin(a)*radius,Math.cos(a)*radius]);}
    return list;
  };
  for(const offset of offsets){
    let selected=null;
    for(const [dx,dz] of candidates(offset)){
      const d=Math.hypot(dx,dz);if(d<spacing-.00001)continue;
      // Sample the entire short segment through the existing deck constraints.
      let safe=true,p=null;const steps=Math.ceil(d/.25);
      for(let k=1;k<=steps;k++){
        const x=dx*k/steps,z=dz*k/steps;
        p=moveTerrace({level,progress,x:origin.x,z:origin.z},x,z);
        if(!p||p.level!==level||Math.hypot(p.x-origin.x-x,p.z-origin.z-z)>.08){safe=false;break;}
      }
      if(!safe||!p||!Number.isFinite(p.y)||occupied.some(q=>Math.hypot(p.x-q.x,p.z-q.z)<spacing-.00001))continue;
      selected={x:p.x,y:p.y,z:p.z,heading};break;
    }
    result.push(selected);if(selected)occupied.push(selected);
  }
  return result;
}
// Keep existing near lighting; the bounded boost makes a subpixel ribbon
// readable across the canal without increasing world illumination.
export function winterLandmarkGlow(viewer, anchor, night) {
 if(!Number.isFinite(viewer?.x)||!Number.isFinite(viewer?.z)||!Number.isFinite(anchor?.x)||!Number.isFinite(anchor?.z))return 0;
 const d=Math.hypot(viewer.x-anchor.x,viewer.z-anchor.z);
 const smooth=(a,b)=>{const u=Math.max(0,Math.min(1,(d-a)/(b-a)));return u*u*(3-2*u);};
 return smooth(42,106)*(1-smooth(205,295))*(night?1:.48);
}
export function buildCrystalTower(T){
 const spec=TOWER_SPEC,H=spec.height,root=new T.Group(),obstacles=[];root.name='Aurora crystal observation tower · premium stage 6';root.position.set(spec.x,0,spec.z);
 const metal=new T.MeshStandardMaterial({color:0xc8d8e5,metalness:.58,roughness:.32}),gold=new T.MeshStandardMaterial({color:0xd9bd83,metalness:.45,roughness:.32}),wood=new T.MeshStandardMaterial({color:0x9f7352,roughness:.85}),snow=new T.MeshStandardMaterial({color:0xe8f2fc,roughness:.78}),glass=new T.MeshStandardMaterial({color:0xa7d9ee,transparent:true,opacity:.18,depthWrite:false,roughness:.18,metalness:.08,side:T.DoubleSide}),glow=new T.MeshBasicMaterial({color:0xffd98e,toneMapped:false});
 const box=new T.BoxGeometry(1,1,1);
 function mesh(geo,mat,x,y,z,parent=root,shadow=false){const a=new T.Mesh(geo,mat);a.position.set(x,y,z);a.castShadow=shadow;a.receiveShadow=true;parent.add(a);return a;}
 function block(x,y,z,w,h,d,mat,parent=root,shadow=false){const a=mesh(box,mat,x,y,z,parent,shadow);a.scale.set(w,h,d);return a;}
 function ring(r,t,y,mat,parent=root){const a=mesh(new T.TorusGeometry(r,t,8,64),mat,0,y,0,parent);a.rotation.x=Math.PI/2;return a;}
 // Stage 1: premium shaft and flush landing. Preserve cab, deck and collision envelope.
 const compact=(typeof matchMedia==='function'&&matchMedia('(any-pointer:coarse)').matches)||(typeof navigator!=='undefined'&&(navigator.deviceMemory||8)<=4);
 const radial=compact?48:80,tubeSeg=compact?8:14;
 const champagne=new T.MeshStandardMaterial({color:0xe4c99a,metalness:.58,roughness:.29});
 const silver=new T.MeshStandardMaterial({color:0xcddce6,metalness:.52,roughness:.30});
 const dark=new T.MeshStandardMaterial({color:0x62788c,metalness:.42,roughness:.39});
 const pearl=new T.MeshStandardMaterial({color:0xe4ecf3,roughness:.53,metalness:.13});
 const crystal=new T.MeshPhysicalMaterial({color:0xc6e9f8,transparent:true,opacity:.095,depthWrite:false,roughness:.22,metalness:.05,clearcoat:compact?.16:.32,clearcoatRoughness:.21,side:T.DoubleSide,forceSinglePass:true});
 const warm=new T.MeshBasicMaterial({color:0xffdfac,toneMapped:false}),cool=new T.MeshBasicMaterial({color:0xd0f1ff,toneMapped:false});
 // Reuse the four original instanced vertical strips. The glow travels along
 // their true height in the shader; no moving mesh, per-frame texture or light.
 const lineUniforms={brightness:{value:.94},reach:{value:0},liftHeight:{value:0},liftDirection:{value:1},liftActive:{value:0},shaftHeight:{value:H},warmColor:{value:new T.Color(0xffd397)}};
 const shaftLine=new T.ShaderMaterial({uniforms:lineUniforms,toneMapped:false,
  vertexShader:`
   varying float vHeight;
   void main(){
    vec4 p=vec4(position,1.0);
    #ifdef USE_INSTANCING
     p=instanceMatrix*p;
    #endif
    vHeight=p.y;
    gl_Position=projectionMatrix*modelViewMatrix*p;
   }`,
  fragmentShader:`
   uniform float brightness,reach,liftHeight,liftDirection,liftActive,shaftHeight;
   uniform vec3 warmColor;varying float vHeight;
   void main(){
    float d=vHeight-liftHeight;
    float q=d/1.45,tr=(d+liftDirection*2.0)/2.25;
    float core=exp(-q*q);
    float trail=exp(-tr*tr);
    float endFade=smoothstep(0.0,0.8,vHeight)*smoothstep(0.0,0.8,shaftHeight-vHeight);
    float intensity=clamp(brightness*(.79+.11*endFade)+reach*.12*endFade+liftActive*(.36*core+.17*trail),0.0,1.0);
    gl_FragColor=vec4(warmColor*intensity,1.0);
    #include <colorspace_fragment>
   }`});

 function turned(profile,mat,y){return mesh(new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),radial),mat,0,y,0);}
 function band(r,t,y,mat){const a=mesh(new T.TorusGeometry(r,t,tubeSeg,radial),mat,0,y,0);a.rotation.x=Math.PI/2;return a;}
 // Low rounded annular base: the cabin floor remains at y=0.
 turned([[2.57,-.15],[4.60,-.15],[4.84,-.10],[4.95,-.035],[4.95,.006],[4.82,.018],[2.57,.018],[2.57,-.15]],pearl,0);
 band(4.80,.026,.021,champagne);band(3.92,.020,.024,warm);band(2.61,.027,.020,silver);
 const apron=block(0,.021,4.60,3.25,.018,.62,pearl);apron.name='Flush crystal lift approach';
 for(const x of [-1.58,1.58])block(x,.035,4.60,.035,.012,.62,warm);
 const dummy=new T.Object3D(),batches=new Map(),cylinder=new T.CylinderGeometry(1,1,1,compact?12:20),sphere=new T.SphereGeometry(1,compact?10:16,compact?6:10);
 function part(id,geo,mat,x,y,z,sx,sy,sz){if(!batches.has(id))batches.set(id,{geo,mat,items:[]});batches.get(id).items.push([x,y,z,sx,sy,sz]);}
 const railR=Math.hypot(2.45,2.45);
 for(const x of [-2.45,2.45])for(const z of [-2.45,2.45]){
  part('Rounded satin silver columns',cylinder,silver,x,H/2,z,.205,H,.205);
  const nx=x/railR,nz=z/railR;
  part('Champagne vertical inlays',box,champagne,x+nx*.194,H/2,z+nz*.194,.083,H-.55,.083);
  part('Warm vertical accents',box,shaftLine,x+nx*.242,H/2,z+nz*.242,.040,H-.85,.040);
  for(const y of [.22,1.5,H*.25,H*.5,H*.75,H-1,H-.28]){
   part('Rounded gold collars',cylinder,champagne,x,y,z,.276,.19,.276);
   part('Lower collar beads',cylinder,dark,x,y-.115,z,.243,.055,.243);
   part('Upper collar beads',cylinder,silver,x,y+.115,z,.243,.055,.243);
  }
  obstacles.push({x:spec.x+x,z:spec.z+z,r:.32,h:H,cameraSpheres:[]});
 }
 obstacles.push({x:spec.x,z:spec.z,r:2.25,h:H,cameraSpheres:[]});
 // First full ring is above the landing; no ring intersects the fully open ground doors.
 for(const y of [H*.25,H*.5,H*.75,H-1]){
  band(railR,.095,y,silver);band(railR,.040,y+.135,champagne);band(railR,.025,y-.125,warm);band(railR,.014,y+.205,cool);
  for(let i=0;i<8;i++){const a=i*Math.PI/4;part('Ring fasteners',sphere,champagne,Math.cos(a)*railR,y,Math.sin(a)*railR,.095,.095,.095);}
 }
 // Curved crystal bays start above the open-door envelope (height 3.45).
 // Front quarter remains open; glass stays outside the closed cabin sweep.
 const glazingR=3.30,angleGap=.046,levels=[4.48,H*.25,H*.5,H*.75,H-1.23];
 for(let bay=0;bay<3;bay++)for(let i=0;i<levels.length-1;i++){
  const from=Math.PI/4+bay*Math.PI/2+angleGap,length=Math.PI/2-2*angleGap,lo=levels[i]+.13,hi=levels[i+1]-.13;
  const mid=from+length*.5,cx=Math.sin(mid)*glazingR,cz=Math.cos(mid)*glazingR,g=new T.CylinderGeometry(glazingR,glazingR,hi-lo,compact?16:28,1,true,from,length);g.translate(-cx,0,-cz);
  const a=mesh(g,crystal,cx,(lo+hi)/2,cz);a.name='Curved crystal shaft panel';a.receiveShadow=false;
 }
 // The annular landing canopy has a genuine 3.85m inner radius and sits above the door.
 const canopyY=4.25;
 turned([[3.85,-.07],[4.33,-.07],[4.48,.015],[4.46,.10],[4.32,.18],[3.85,.18],[3.85,-.07]],silver,canopyY);
 band(4.35,.046,canopyY+.13,champagne);band(4.25,.037,canopyY-.075,warm);band(3.89,.036,canopyY+.13,champagne);band(3.89,.018,canopyY-.08,cool);
 for(const x of [-2.45,2.45])for(const z of [-2.45,2.45]){
  const a=Math.atan2(x,z),curve=new T.CatmullRomCurve3([new T.Vector3(x,3.58,z),new T.Vector3(Math.sin(a)*3.62,3.95,Math.cos(a)*3.62),new T.Vector3(Math.sin(a)*4.22,canopyY-.065,Math.cos(a)*4.22)]);
  mesh(new T.TubeGeometry(curve,compact?10:20,.075,tubeSeg,false),champagne,0,0,0);
 }
 const header=block(0,4.02,3.86,2.75,.24,.16,dark);header.name='Crystal landing header';
 block(0,4.15,3.87,2.70,.045,.16,champagne);block(0,3.91,3.96,2.52,.035,.035,warm);
 // Eight curved load-bearing ribs merge into the underside of the original glass deck.
 for(let i=0;i<8;i++){
  const a=(i+.5)*Math.PI/4,curve=new T.CatmullRomCurve3([new T.Vector3(Math.sin(a)*3.45,H-5.1,Math.cos(a)*3.45),new T.Vector3(Math.sin(a)*4.35,H-2.6,Math.cos(a)*4.35),new T.Vector3(Math.sin(a)*7.1,H-.28,Math.cos(a)*7.1)]);
  mesh(new T.TubeGeometry(curve,compact?16:28,.105,tubeSeg,false),silver,0,0,0);
 }
 band(3.48,.095,H-5.1,champagne);band(7.10,.070,H-.26,champagne);
 for(const [name,{geo,mat,items}] of batches){
  const o=new T.InstancedMesh(geo,mat,items.length);o.name=name;
  items.forEach(([x,y,z,sx,sy,sz],i)=>{dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.rotation.set(0,0,0);dummy.updateMatrix();o.setMatrixAt(i,dummy.matrix);});
  o.instanceMatrix.needsUpdate=true;o.computeBoundingSphere();root.add(o);
 }
 // Stage 3: premium panoramic deck. All walkable glass remains at y=H.
 // One transparent surface, no transmission target or reflected-scene pass.
 const deckGroup=new T.Group();deckGroup.name='Premium crystal observation deck';root.add(deckGroup);
 const deckGlass=new T.MeshPhysicalMaterial({color:0xd8f1ff,transparent:true,opacity:.115,depthWrite:false,roughness:.19,metalness:.035,clearcoat:compact?.25:.48,clearcoatRoughness:.18,side:T.DoubleSide,forceSinglePass:true});
 const railGlass=new T.MeshPhysicalMaterial({color:0xc9e8f5,transparent:true,opacity:.105,depthWrite:false,roughness:.17,metalness:.025,clearcoat:compact?.16:.32,clearcoatRoughness:.20,side:T.FrontSide});
 const deckWarm=new T.MeshBasicMaterial({color:0xffdfaa,toneMapped:false});
 const deckCool=new T.MeshBasicMaterial({color:0xd1f1ff,toneMapped:false});
 const deckSegments=compact?96:160,panels=16,panelAngle=Math.PI*2/panels;
 function deckMesh(name,g,mat,x,y,z){const a=mesh(g,mat,x,y,z,deckGroup);a.name=name;return a;}
 function deckBand(name,r,t,y,mat){const a=deckMesh(name,new T.TorusGeometry(r,t,compact?6:10,deckSegments),mat,0,y,0);a.rotation.x=Math.PI/2;return a;}
 function deckTurn(name,profile,mat){return deckMesh(name,new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),deckSegments),mat,0,H,0);}
 const deck=deckMesh('Transparent polished crystal floor',new T.RingGeometry(2.55,11.80,deckSegments,1),deckGlass,0,H,0);deck.rotation.x=-Math.PI/2;deck.receiveShadow=false;
 // Low, bevelled structural edges cover the floor perimeter and cabin seam;
 // outer radius is exactly 12m, no opaque backing beneath the glass.
 deckTurn('Rounded silver deck perimeter',[[11.74,-.21],[11.88,-.23],[11.97,-.18],[12,-.11],[12,-.035],[11.96,.006],[11.80,.006],[11.74,-.04],[11.74,-.21]],silver);
 deckTurn('Gold edge cap',[[11.79,-.033],[11.96,-.033],[11.97,-.012],[11.94,.010],[11.81,.010],[11.79,-.033]],champagne);
 deckTurn('Flush cabin threshold ring',[[2.55,-.08],[2.63,-.08],[2.67,-.04],[2.65,.005],[2.55,.005],[2.55,-.08]],champagne);
 // Sixteen radial inlays, aligned to the curved railing panel seams.
 // Their upper surface remains flush with the existing player floor.
 const inset=new T.InstancedMesh(box,champagne,panels);inset.name='Champagne radial floor inlays';
 for(let i=0;i<panels;i++){const a=i*panelAngle,r=(2.65+11.78)/2;dummy.position.set(Math.sin(a)*r,H-.024,Math.cos(a)*r);dummy.scale.set(.062,.048,11.78-2.65);dummy.rotation.set(0,a,0);dummy.updateMatrix();inset.setMatrixAt(i,dummy.matrix);}
 inset.instanceMatrix.needsUpdate=true;inset.computeBoundingSphere();deckGroup.add(inset);
 deckBand('Fine intermediate structural ring',7.2,.023,H-.021,champagne);
 // Twin luminous inlays sit close to the deck edge, not across the viewing area.
 deckBand('Outer warm recessed light ring',11.76,.020,H+.003,deckWarm);
 deckBand('Inner cool recessed light ring',11.48,.016,H+.002,deckCool);
 deckBand('Subtle underside warm accent',11.91,.024,H-.155,deckWarm);
 // Curved laminated panels: real radial thickness and closed ends.
 // Separate strips keep smooth curved normals and crisp bevelled edges.
 const railRim=11.77,railInner=11.732,railOuter=11.78,railBottom=.055,railTop=1.00,gap=.004;
 const arcStart=gap/2,arcLength=panelAngle-gap,steps=compact?12:20;
 const railCenterX=railRim*Math.sin(panelAngle*.5),railCenterZ=railRim*Math.cos(panelAngle*.5);
 function railPanelGeometry(){
  const p=[],idx=[];
  const pos=(r,y,a)=>[r*Math.sin(a)-railCenterX,y,r*Math.cos(a)-railCenterZ];
  // Surface strips share vertices along the curve but not across the sharp corners.
  function strip(r0,y0,r1,y1,reverse=false){
   const k=p.length/3;
   for(let i=0;i<=steps;i++){const a=arcStart+arcLength*i/steps;p.push(...pos(r0,y0,a),...pos(r1,y1,a));}
   for(let i=0;i<steps;i++){const a=k+i*2,b=a+1,c=a+2,d=a+3;if(reverse)idx.push(a,b,c,b,d,c);else idx.push(a,c,b,b,c,d);}
  }
  strip(railOuter,railBottom,railOuter,railTop); // outer face
  strip(railInner,railBottom,railInner,railTop,true); // inner face
  strip(railOuter,railTop,railInner,railTop); // upper glass edge, no metal bar
  strip(railInner,railBottom,railOuter,railBottom); // bottom edge
  for(const [angle,reverse] of [[arcStart,false],[arcStart+arcLength,true]]){
   const k=p.length/3;
   p.push(...pos(railInner,railBottom,angle),...pos(railOuter,railBottom,angle),...pos(railInner,railTop,angle),...pos(railOuter,railTop,angle));
   if(reverse)idx.push(k,k+2,k+1,k+1,k+2,k+3);else idx.push(k,k+1,k+2,k+1,k+3,k+2);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();return g;
 }
 const railGeo=railPanelGeometry();
 const mounts=new T.InstancedMesh(box,champagne,panels),seamPosts=new T.InstancedMesh(cylinder,silver,panels);
 mounts.name='Low champagne glass anchors';seamPosts.name='Slim silver seam supports';
 for(let i=0;i<panels;i++){
  const a=i*panelAngle,cx=railCenterX*Math.cos(a)+railCenterZ*Math.sin(a),cz=railCenterZ*Math.cos(a)-railCenterX*Math.sin(a),glassPanel=deckMesh('Curved laminated glass railing',railGeo,railGlass,cx,H,cz);glassPanel.rotation.y=a;glassPanel.receiveShadow=false;
  dummy.position.set(Math.sin(a)*railRim,H+.105,Math.cos(a)*railRim);dummy.scale.set(.16,.21,.19);dummy.rotation.set(0,a,0);dummy.updateMatrix();mounts.setMatrixAt(i,dummy.matrix);
  dummy.position.set(Math.sin(a)*railRim,H+.36,Math.cos(a)*railRim);dummy.scale.set(.025,.66,.025);dummy.rotation.set(0,0,0);dummy.updateMatrix();seamPosts.setMatrixAt(i,dummy.matrix);
 }
 for(const batch of [mounts,seamPosts]){batch.instanceMatrix.needsUpdate=true;batch.computeBoundingSphere();deckGroup.add(batch);}
 // No top handrail or eye-height lamps. Keep the 10.7m walking limit intact.
 // Open-air upper terrace: no roof, posts or handrail above the walking surface.
 const terrace=AURORA_TERRACE,upper=new T.Group();upper.name='Open-air Aurora viewing terrace';root.add(upper);
 const terraceY=terrace.height,terraceR=terrace.radius,terraceRise=terraceY-H;
 const topStone=new T.MeshStandardMaterial({color:0xdbe4ec,roughness:.64,metalness:.10});
 function upperMesh(name,g,mat,x,y,z){const o=mesh(g,mat,x,y,z,upper);o.name=name;return o;}
 // Single glass surface with separate metal perimeter; no overlapping caps.
 const glassR=terraceR-.23;
 const upperGlass=new T.MeshPhysicalMaterial({color:0xd9f3ff,transparent:true,opacity:.19,depthWrite:false,roughness:.12,metalness:.025,clearcoat:compact?.25:.55,clearcoatRoughness:.16,side:T.DoubleSide,forceSinglePass:true});
 const topFloor=upperMesh('Single crystal glass upper terrace',new T.CircleGeometry(glassR,deckSegments),upperGlass,0,terraceY,0);topFloor.rotation.x=-Math.PI/2;topFloor.receiveShadow=false;
 upperMesh('Non-overlapping champagne terrace perimeter',new T.LatheGeometry([[glassR,-.22],[terraceR-.06,-.22],[terraceR,-.15],[terraceR,-.035],[terraceR-.035,0],[glassR,0],[glassR,-.22]].map(([r,y])=>new T.Vector2(r,y)),deckSegments),champagne,0,terraceY,0);
 const rimGlow=upperMesh('Warm underside terrace edge',new T.TorusGeometry(terraceR-.028,.018,tubeSeg,deckSegments),warm,0,terraceY-.245,0);rimGlow.rotation.x=Math.PI/2;
 const ribs=new T.InstancedMesh(box,champagne,8);ribs.name='Slim champagne glass support ribs';
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4,start=.36,end=glassR-.015,r=(start+end)/2;
  dummy.position.set(Math.sin(a)*r,terraceY-.13,Math.cos(a)*r);dummy.rotation.set(0,a,0);dummy.scale.set(.075,.105,end-start);dummy.updateMatrix();ribs.setMatrixAt(i,dummy.matrix);
 }
 ribs.instanceMatrix.needsUpdate=true;ribs.computeBoundingSphere();upper.add(ribs);
 upperMesh('Under-glass center medallion',new T.CylinderGeometry(.35,.35,.105,compact?24:48),champagne,0,terraceY-.13,0);
 for(const x of [-2.45,2.45])for(const z of [-2.45,2.45]){
  upperMesh('Under-deck silver support',new T.CylinderGeometry(.205,.205,terraceRise-.20,compact?12:20),silver,x,H+(terraceRise-.20)/2,z);
 }
 const stairTreads=new T.InstancedMesh(box,topStone,terrace.steps),stairTrim=new T.InstancedMesh(box,champagne,terrace.steps);
 stairTreads.name='Walkable curved staircase treads';stairTrim.name='Champagne stair nosings';
 const stairDa=terrace.angle/terrace.steps,stairRise=terraceRise/terrace.steps;
 for(let i=0;i<terrace.steps;i++){
  const a=(i+.5)*stairDa,r=terrace.stairRadius,y=H+(i+1)*stairRise;
  dummy.position.set(Math.sin(a)*r,y-.10,Math.cos(a)*r);dummy.rotation.set(0,a,0);
  dummy.scale.set(2*(r+terrace.width/2)*Math.sin(stairDa/2)+.025,.20,terrace.width);dummy.updateMatrix();stairTreads.setMatrixAt(i,dummy.matrix);
  const edgeA=i*stairDa;
  dummy.position.set(Math.sin(edgeA)*r,y-.035,Math.cos(edgeA)*r);dummy.rotation.set(0,edgeA,0);dummy.scale.set(.046,.065,terrace.width);dummy.updateMatrix();stairTrim.setMatrixAt(i,dummy.matrix);
 }
 for(const o of [stairTreads,stairTrim]){o.instanceMatrix.needsUpdate=true;o.computeBoundingSphere();upper.add(o);}
 const stairTheta=terrace.angle,bridgeIn=terraceR-.12,bridgeOut=terrace.stairRadius+.19,bridgeMid=(bridgeIn+bridgeOut)/2;
 const bridge=block(Math.sin(stairTheta)*bridgeMid,terraceY-.145,Math.cos(stairTheta)*bridgeMid,terrace.width,.20,bridgeOut-bridgeIn,topStone,upper);bridge.rotation.y=stairTheta;bridge.name='Upper terrace stair landing';
 for(const side of [-1,1]){
  const r=terrace.stairRadius+side*(terrace.width/2-.055),pts=[];
  for(let i=0;i<=terrace.steps;i++){const a=i*stairDa;pts.push(new T.Vector3(Math.sin(a)*r,H+i*stairRise-.16,Math.cos(a)*r));}
  upperMesh('Curved stair underside stringer',new T.TubeGeometry(new T.CatmullRomCurve3(pts),compact?48:80,.065,tubeSeg,false),silver,0,0,0);
 }
 // Stage 2: circular panoramic cabin. Curved doors park inside the fixed
 // glass radius, so neither door can extend outside the moving cabin envelope.
 const cab=new T.Group();cab.name='Premium panoramic crystal lift cabin';root.add(cab);
 const cabinRadius=2.55,wallRadius=2.46,doorRadius=2.35,doorHalf=.73,doorSlide=.77;
 const floorMat=new T.MeshStandardMaterial({color:0xf2f1ed,roughness:.65,metalness:.04});
 const ceilingMat=new T.MeshStandardMaterial({color:0xe5ecf2,roughness:.31,metalness:.22});
 const cabGlass=new T.MeshPhysicalMaterial({color:0xccecff,transparent:true,opacity:.105,depthWrite:false,roughness:.18,metalness:.04,clearcoat:compact?.18:.35,clearcoatRoughness:.18,side:T.DoubleSide,forceSinglePass:true});
 const doorGlass=new T.MeshPhysicalMaterial({color:0xd6f2ff,transparent:true,opacity:.135,depthWrite:false,roughness:.19,metalness:.04,clearcoat:compact?.18:.35,clearcoatRoughness:.19,side:T.DoubleSide,forceSinglePass:true});
 const cabinWarm=new T.MeshBasicMaterial({color:0xffe6b7,toneMapped:false}),cabinCool=new T.MeshBasicMaterial({color:0xe0f6ff,toneMapped:false});
 function cabinMesh(name,g,mat,x,y,z,parent=cab){const a=mesh(g,mat,x,y,z,parent);a.name=name;return a;}
 function cabBand(name,r,t,y,mat,parent=cab){const a=cabinMesh(name,new T.TorusGeometry(r,t,tubeSeg,radial),mat,0,y,0,parent);a.rotation.x=Math.PI/2;return a;}
 function cabLathe(name,profile,mat,y){return cabinMesh(name,new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),radial),mat,0,y,0);}
 // Single opaque cap with all decoration baked into its texture.
 // Lift the cap clear of the existing snow and road at ground level.
 const cabinFloorY=.032;
 const cabinFloor=cabinMesh('Single-surface pearl stone cabin floor',new T.CylinderGeometry(2.49,2.49,.17,radial),floorMat,0,cabinFloorY-.085,0);
 cabinFloor.receiveShadow=false;
 cabLathe('Bevelled champagne floor rim',[[2.49,-.19],[2.54,-.15],[2.55,-.065],[2.53,.022],[2.49,cabinFloorY],[2.49,-.19]],champagne,0);
 const texN=compact?256:512,texels=new Uint8Array(texN*texN*4);
 const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
 const mix=(a,b,t)=>a+(b-a)*t,aa=4.98/texN*1.15;
 for(let j=0;j<texN;j++)for(let i=0;i<texN;i++){
  const u=(i+.5)/texN,v=(j+.5)/texN,x=(u-.5)*4.98,z=(v-.5)*4.98,r=Math.hypot(x,z),angle=Math.atan2(x,z);
  const warp=u*.72+v*.43+.055*Math.sin(v*12.5)+.025*Math.sin((u-v)*22);
  const vein=Math.pow(.5+.5*Math.sin(warp*35),12),fine=Math.pow(.5+.5*Math.sin(warp*70+Math.sin(v*19)),8);
  const shade=242-5*vein-2*fine+1.5*Math.sin((u+v)*22);
  const inner=1-smooth(.009,.009+aa,Math.abs(r-1.62)),outer=1-smooth(.013,.013+aa,Math.abs(r-2.40));
  const compass=1-smooth(.48,.51,r),spokeDist=Math.abs(Math.sin(angle*4))*r/4;
  const spoke=(1-smooth(.012,.012+aa,spokeDist))*smooth(.19,.23,r)*(1-smooth(.41,.44,r));
  let red=shade+3-compass*5,green=shade-compass*5,blue=shade+1-compass*4;
  const s=inner*.72,g=Math.max(outer*.87,spoke*.75);
  red=mix(mix(red,166,s),196,g);green=mix(mix(green,176,s),165,g);blue=mix(mix(blue,188,s),112,g);
  const k=(j*texN+i)*4;texels[k]=Math.round(red);texels[k+1]=Math.round(green);texels[k+2]=Math.round(blue);texels[k+3]=255;
 }
 const floorTex=new T.DataTexture(texels,texN,texN,T.RGBAFormat);floorTex.colorSpace=T.SRGBColorSpace;floorTex.magFilter=T.LinearFilter;floorTex.minFilter=T.LinearMipmapLinearFilter;floorTex.generateMipmaps=true;floorTex.anisotropy=compact?2:4;floorTex.needsUpdate=true;
 floorMat.map=floorTex;
 // Sculpted circular roof, recessed underside and double warm/cool rings.
 cabinMesh('Circular ceiling',new T.CylinderGeometry(2.48,2.48,.18,radial),ceilingMat,0,3.55,0);
 cabLathe('Rounded crown shell',[[2.31,3.39],[2.46,3.39],[2.51,3.44],[2.52,3.57],[2.46,3.65],[2.31,3.65],[2.31,3.39]],champagne,0);
 cabinMesh('Recessed ceiling diffuser',new T.CylinderGeometry(1.92,1.92,.055,radial),ceilingMat,0,3.425,0);
 cabBand('Outer warm ceiling halo',2.18,.045,3.405,cabinWarm);
 cabBand('Inner cool ceiling halo',1.79,.035,3.388,cabinCool);
 cabBand('Ceiling champagne detail',2.35,.028,3.405,champagne);
 cabBand('Low threshold lighting',2.49,.022,.022,cabinWarm);
 // Arc geometry follows the Three.js cylinder convention: x=sin(theta), z=cos(theta).
 function arc(name,r,y,from,len,mat,parent,t=.023){
  const points=Array.from({length:compact?13:21},(_,i)=>{const a=from+len*i/(compact?12:20);return new T.Vector3(r*Math.sin(a),y,r*Math.cos(a));});
  return cabinMesh(name,new T.TubeGeometry(new T.CatmullRomCurve3(points),compact?24:40,t,tubeSeg,false),mat,0,0,0,parent);
 }
 function glazing(name,r,from,len,parent,mat){
  const mid=from+len*.5,cx=r*Math.sin(mid),cz=r*Math.cos(mid),g=new T.CylinderGeometry(r,r,3.24,compact?24:40,1,true,from,len);g.translate(-cx,0,-cz);
  const a=cabinMesh(name,g,mat,cx,1.73,cz,parent);a.receiveShadow=false;return a;
 }
 function post(name,r,theta,y,height,radius,mat,parent){return cabinMesh(name,new T.CylinderGeometry(radius,radius,height,compact?10:16),mat,r*Math.sin(theta),y,r*Math.cos(theta),parent);}
 // Three contiguous fixed curved bays with narrow gold framing and an open south entrance.
 const span=(Math.PI*2-doorHalf*2)/3;
 for(let i=0;i<3;i++){
  const a=doorHalf+i*span;
  glazing('Fixed panoramic curved glass',wallRadius,a+.008,span-.016,cab,cabGlass);
  post('Slim champagne mullion',wallRadius,a,1.73,3.30,.043,champagne,cab);
 }
 post('Slim champagne mullion',wallRadius,Math.PI*2-doorHalf,1.73,3.30,.043,champagne,cab);
 arc('Fixed glass lower channel',wallRadius,.105,doorHalf,Math.PI*2-doorHalf*2,champagne,cab,.038);
 arc('Fixed glass upper channel',wallRadius,3.35,doorHalf,Math.PI*2-doorHalf*2,champagne,cab,.038);
 // Both doors rotate along the inside of the cylindrical track; the front
 // opening clears when the angular sweep reaches .77rad. No external protrusion.
 const doors=[];
 for(const side of [-1,1]){
  const g=new T.Group();g.name=side<0?'Left curved sliding glass door':'Right curved sliding glass door';cab.add(g);
  const from=side<0?-doorHalf:0;
  glazing('Curved transparent door leaf',doorRadius,from+.006,doorHalf-.012,g,doorGlass);
  for(const a of [from,from+doorHalf])post('Door edge champagne trim',doorRadius,a,1.73,3.29,.025,champagne,g);
  arc('Door lower shoe',doorRadius,.105,from,doorHalf,champagne,g,.028);
  arc('Door upper shoe',doorRadius,3.35,from,doorHalf,champagne,g,.028);
  // Low contrast, short vertical safety stripe; nothing across the character face.
  post('Slim illuminated door edge',doorRadius-.012,side<0?-.016:.016,2.96,.29,.015,cabinWarm,g);
  doors.push({g,side});
 }
 // Physical double-sided height indicator above eye level. Two separate screen
 // faces read correctly from the cabin and the external camera.
 const housing=block(0,3.01,-2.27,1.20,.48,.14,dark,cab);housing.name='Height display housing';
 const screenCanvas=document.createElement('canvas');screenCanvas.width=256;screenCanvas.height=128;
 const ctx=screenCanvas.getContext('2d');
 const screenTex=new T.CanvasTexture(screenCanvas);screenTex.colorSpace=T.SRGBColorSpace;screenTex.minFilter=T.LinearFilter;screenTex.magFilter=T.LinearFilter;screenTex.generateMipmaps=false;
 const screenMat=new T.MeshBasicMaterial({map:screenTex,toneMapped:false});
 for(const side of [-1,1]){const screen=cabinMesh('Live elevation display',new T.PlaneGeometry(1.10,.40),screenMat,0,3.01,-2.27+side*.076);screen.rotation.y=side<0?Math.PI:0;}
 let lastHeight=-1,lastDisplayMode='',displayMode='READY';
 function updateHeight(height){
  const metres=Math.round(height);if(metres===lastHeight&&displayMode===lastDisplayMode)return;lastHeight=metres;lastDisplayMode=displayMode;
  if(!ctx)return;
  ctx.fillStyle='#14283d';ctx.fillRect(0,0,256,128);ctx.strokeStyle='#d8bc83';ctx.lineWidth=3;ctx.strokeRect(3,3,250,122);
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#b9dbe8';ctx.font='bold 18px sans-serif';ctx.fillText('AURORA  ·  '+displayMode,128,22);
  ctx.fillStyle='#fff0cc';ctx.font='bold 54px sans-serif';ctx.fillText(String(metres).padStart(2,'0')+' m',128,72);
  ctx.fillStyle='#385166';ctx.fillRect(23,108,210,5);ctx.fillStyle='#e8c990';ctx.fillRect(23,108,210*metres/H,5);screenTex.needsUpdate=true;
 }
 // Soft static light pools are drawn above the existing snow and path surfaces.
 // No shadow maps, light sources, or extra render passes.
 const poolN=64,poolPixels=new Uint8Array(poolN*poolN*4);
 for(let j=0;j<poolN;j++)for(let i=0;i<poolN;i++){
  const r=Math.hypot((i+.5)/poolN*2-1,(j+.5)/poolN*2-1),a=Math.max(0,1-r),k=(j*poolN+i)*4;
  poolPixels[k]=poolPixels[k+1]=poolPixels[k+2]=255;poolPixels[k+3]=Math.round(255*a*a*(3-2*a));
 }
 const poolTex=new T.DataTexture(poolPixels,poolN,poolN,T.RGBAFormat);poolTex.minFilter=poolTex.magFilter=T.LinearFilter;poolTex.needsUpdate=true;
 const poolMat=new T.MeshBasicMaterial({map:poolTex,color:0xffbe76,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 const poolPositions=[[0,5.45,7.6,7.3],[-3.1,1.4,5.8,5.8],[3.1,1.4,5.8,5.8],[0,-3.1,7.5,5.4]];
 const pools=new T.InstancedMesh(new T.PlaneGeometry(1,1),poolMat,poolPositions.length);pools.name='Aurora landing warm snow spill';
 poolPositions.forEach(([x,z,sx,sz],i)=>{dummy.position.set(x,.043,z);dummy.rotation.set(-Math.PI/2,0,0);dummy.scale.set(sx,sz,1);dummy.updateMatrix();pools.setMatrixAt(i,dummy.matrix);});
 pools.instanceMatrix.needsUpdate=true;pools.computeBoundingSphere();root.add(pools);
 // Smooth time-of-day transitions. Glass optics remain restrained at every time.
 // Continuous soft gold halos, based on the same view-facing ribbon as the tree tinsel.
 const haloMat=new T.ShaderMaterial({uniforms:{strength:{value:1},reach:{value:0},tint:{value:new T.Color(0xffb840)}},
  vertexShader:`
   attribute vec3 tangentDir;attribute vec2 stripUV;varying vec2 vStrip;uniform float reach;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.0);
    vec3 t=normalize(mat3(modelViewMatrix)*tangentDir),viewDir=normalize(-p.xyz);
    vec3 across=cross(t,viewDir);if(dot(across,across)<.00001)across=vec3(1.0,0.0,0.0);
    p.xyz+=normalize(across)*stripUV.x*stripUV.y*(1.0+.95*reach)+viewDir*.018;
    vStrip=stripUV;gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`
   uniform float strength;uniform vec3 tint;varying vec2 vStrip;
   void main(){float x=abs(vStrip.x),halo=exp(-5.0*x*x)*(1.0-smoothstep(.62,1.0,x)),core=exp(-55.0*x*x);
    gl_FragColor=vec4(mix(tint,vec3(1.0,.90,.64),core*.38),strength*(.58*halo+.27*core));
    #include <colorspace_fragment>
   }`,transparent:true,depthWrite:false,depthTest:true,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false});
 function haloBatch(name,parent,curves){
  const pos=[],dirs=[],uv=[],indices=[];
  for(const {points,width,closed} of curves){
   const offset=pos.length/3,n=points.length;
   for(let i=0;i<n;i++){
    const p=points[i],a=points[i===0?(closed?n-2:0):i-1],b=points[i===n-1?(closed?1:n-1):i+1];
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],l=Math.hypot(dx,dy,dz)||1;
    for(const side of [-1,1]){pos.push(...p);dirs.push(dx/l,dy/l,dz/l);uv.push(side,width);}
    if(i<n-1){const k=offset+i*2;indices.push(k,k+1,k+2,k+1,k+3,k+2);}
   }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('tangentDir',new T.Float32BufferAttribute(dirs,3));g.setAttribute('stripUV',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeBoundingSphere();if(g.boundingSphere)g.boundingSphere.radius+=.5;
  const o=mesh(g,haloMat,0,0,0,parent);o.name=name;o.receiveShadow=false;return o;
 }
 function haloRing(r,y,width){const n=compact?48:80;return {closed:true,width,points:Array.from({length:n+1},(_,i)=>{const a=i/n*Math.PI*2;return [r*Math.sin(a),y,r*Math.cos(a)];})};}
 const shaftCurves=[];
 for(const x of [-2.45,2.45])for(const z of [-2.45,2.45]){
  const r=Math.hypot(x,z),xx=x+x/r*.265,zz=z+z/r*.265;
  shaftCurves.push({closed:false,width:.26,points:[[xx,.43,zz],[xx,H-.43,zz]]});
 }
 for(const y of [H*.25,H*.5,H*.75,H-1])shaftCurves.push(haloRing(railR,y-.125,.13));
 shaftCurves.push(haloRing(4.25,4.175,.18),haloRing(3.92,.048,.13));
 haloBatch('Continuous tower shaft gold light haze',root,shaftCurves);
 haloBatch('Continuous deck gold light haze',deckGroup,[haloRing(11.76,H+.033,.23),haloRing(11.91,H-.155,.19)]);
 haloBatch('Gift-style upper terrace golden halo',upper,[haloRing(terraceR-.028,terraceY-.245,.22)]);
 haloBatch('Continuous cabin ring light haze',cab,[haloRing(2.18,3.405,.13),haloRing(1.79,3.388,.10),haloRing(2.49,.045,.10)]);
 function localLight(name,parent,color,power,range,x,y,z){
  const l=new T.PointLight(color,power,range,2);l.name=name;l.position.set(x,y,z);l.castShadow=false;parent.add(l);return l;
 }
 // Fixed budget: two unshadowed lights on mobile, three on desktop.
 const cabinLamp=localLight('Aurora warm cabin ceiling light',cab,0xffdcaa,18,6.5,0,3.14,0);
 const landingLamp=localLight('Aurora gift-gold landing light',root,0xffbd63,38,11,0,3.75,3.5);
 const deckLamp=compact?landingLamp:localLight('Aurora gift-gold deck light',root,0xffbd63,35,12,0,H+2.75,0);
 const lightingMats=[[warm,1],[cool,.54],[deckWarm,.83],[deckCool,.48],[cabinWarm,.95],[cabinCool,.67]].map(([mat,gain])=>({mat,gain,base:mat.color.clone()}));
 const lightLevel=towerLightingTarget('night');let lastLightTime=null,previousLiftHeight=0,pulseTarget=0,pulseLevel=0,pulseDirection=1,pulseClock=null,arrivalAge=10,previousAccent=-1;
 const rideAudio=createTowerRideAudio();
 const kiosk=buildBoardingKiosk(T,{label:'올라가기',rideId:'aurora',x:2.25,z:spec.entryZ-spec.z+.10,yaw:0});root.add(kiosk.root);
 const queue=buildBoardingCord(T,{x:0,z:spec.entryZ-spec.z-1.15,yaw:Math.PI/2});root.add(queue.root);
 for(const o of [...kiosk.obstacles,...queue.obstacles])obstacles.push({...o,x:o.x+spec.x,z:o.z+spec.z,cameraSpheres:o.cameraSpheres.map(p=>({...p,x:p.x+spec.x,z:p.z+spec.z}))});
 let queueOpen=false;
 function updateLighting(time,phase='night',viewer=null,landmarkNight=(phase==='night')){
  const t=Number.isFinite(time)?time:0,dt=lastLightTime===null?1:Math.max(0,Math.min(.1,t-lastLightTime));lastLightTime=t;queue.update(t,queueOpen);
  arrivalAge=Math.min(3,arrivalAge+dt);
  // setCab is only called during rides; extinguish the trailing highlight if
  // motion has stopped even when no further setCab call arrives.
  if(pulseClock===null||t-pulseClock>.15)pulseTarget=0;
  pulseLevel+=(pulseTarget-pulseLevel)*(1-Math.exp(-dt*10));if(Math.abs(pulseTarget-pulseLevel)<.0005)pulseLevel=pulseTarget;
  lineUniforms.brightness.value=lightLevel;lineUniforms.liftActive.value=pulseLevel;lineUniforms.liftDirection.value=pulseDirection;
  const accent=arrivalAge>=3?0:.12*Math.sin(Math.PI*arrivalAge/3);
  if(accent!==previousAccent){for(const {mat,gain,base} of lightingMats){if(previousAccent>=0&&mat!==deckWarm&&mat!==deckCool)continue;mat.color.copy(base).multiplyScalar(Math.min(1,(.13+.87*lightLevel)*gain+((mat===deckWarm||mat===deckCool)?accent:0)));}previousAccent=accent;}
  // Gift chest's soft pulse and continuous gold edge glow; no additional point lights or shadow maps.
  const shimmer=.5+.5*Math.sin(t*2.1),near=viewer&&Number.isFinite(viewer.x)&&Number.isFinite(viewer.z)?Math.hypot(viewer.x-spec.x,viewer.z-spec.z):0,fade=Math.max(0,Math.min(1,(44-near)/18));
  const reach=winterLandmarkGlow(viewer,spec,landmarkNight);
  lineUniforms.reach.value=haloMat.uniforms.reach.value=reach;
  haloMat.uniforms.strength.value=(.85+.12*shimmer+.30*accent)*(.55+.45*fade+.44*reach);
  poolMat.opacity=(.28+.07*shimmer)*lightLevel*lightLevel*fade;
  const y=Number.isFinite(viewer?.y)?viewer.y:0,atTop=y>H-4,upperFloor=y>H+2.8;
  cabinLamp.intensity=18+1.4*shimmer;
  if(!compact||!atTop){landingLamp.position.set(0,3.75,3.5);landingLamp.distance=11;landingLamp.intensity=(38+3*shimmer)*fade;}
  if(!compact||atTop){deckLamp.position.set(0,(upperFloor?terraceY:H)+2.75,0);deckLamp.distance=12;deckLamp.intensity=(35+3*shimmer+10*accent)*fade;}
 }
 function setCab(height,open){
  const y=Math.max(0,Math.min(H,Number.isFinite(height)?height:0)),p=Math.max(0,Math.min(1,Number.isFinite(open)?open:0));
  cab.position.y=y;for(const {g,side} of doors)g.rotation.y=side*doorSlide*p;updateHeight(y);
  const pulse=towerLightPulse(y,p,previousLiftHeight,H);previousLiftHeight=y;
  lineUniforms.liftHeight.value=y;
  if(pulse.direction)pulseDirection=pulse.direction;
  pulseTarget=pulse.active?1:0;if(pulse.active)pulseClock=lastLightTime;
 }
 function setRideFrame(frame){
  queueOpen=frame.height<.05&&(frame.phase==='closing'||frame.phase==='opening');
  displayMode=frame.phase==='closing'?'DOORS CLOSING':frame.phase==='moving'?(frame.direction>0?'ASCENDING':'DESCENDING'):frame.phase==='opening'?'DOORS OPENING':frame.height>0?'OBSERVATORY':'GROUND';
  setCab(frame.height,frame.open);
 }
 function celebrateArrival(){arrivalAge=0;}
 setCab(0,1);updateLighting(0,'night');return {root,obstacles,spec,boardingTargets:kiosk.targets,setCab,updateLighting,rideFrame:towerRideFrame,setRideFrame,celebrateArrival,rideAudio,rideHeight:towerRideHeight,constrain:constrainTowerWalk,cameraLimit:towerCameraLimit,cabinFloorY,terrace:AURORA_TERRACE,moveTerrace:terraceDeckMove,groupPositions:options=>planAuroraGroup({...options,spec,terrace:AURORA_TERRACE,moveTerrace:terraceDeckMove,stairPoint:q=>terraceStairPoint(q,spec)})};
}


/** Admin-only layout preview; rides not yet boardable. +X east, +Z south. */
export const WINTER_LAND=Object.freeze({clock:{x:72,z:-18},wheel:{x:100,z:0,r:18,hub:26,seconds:80,cabinOffset:3.15,cabinRadius:2.05,cabinWidthScale:1.65,cabinSeatOffsets:[0,-.95,.95,-1.9,1.9],cabinBottom:5.8,seatY:-4.55,eyeY:-2.80},carousel:{x:50,z:-23,r:6,scale:1.65},bounds:{minX:43,maxX:108,minZ:-88,maxZ:19}});
export function winterLandLightPlan(w=WINTER_LAND.wheel,ca=WINTER_LAND.carousel,cl=WINTER_LAND.clock,decor=WINTER_LAND_DECOR){
 return [
 {x:decor.gate.x,y:3.9,z:decor.gate.z,color:0xffbc70,power:105,range:17},
 {x:ca.x,y:5.5,z:ca.z+5*ca.scale,color:0xffc080,power:145,range:24},
 {x:ca.x+4.1*ca.scale,y:5.4,z:ca.z-3*ca.scale,color:0xffba70,power:145,range:24},
 {x:cl.x,y:5.6,z:cl.z+4.2,color:0xffc17c,power:135,range:23},
 {x:cl.x-3.7,y:12.4,z:cl.z,color:0xffd39b,power:105,range:20},
 {x:w.x-8.8,y:4.4,z:w.z,color:0xffbc70,power:160,range:25},
 {x:w.x-4.4,y:w.hub*.68,z:w.z-10.5,color:0xffc88d,power:150,range:24},
 {x:w.x-4.4,y:w.hub*.68,z:w.z+10.5,color:0xffc88d,power:150,range:24},
 {x:w.x-3.8,y:w.hub+7,z:w.z,color:0xffd49a,power:120,range:22},
 {x:decor.photo.x,y:3.1,z:decor.photo.z-1.3,color:0xffc780,power:90,range:15},
 {x:72,y:3.0,z:-49,color:0xffa85b,power:86,range:17},
 {x:72,y:3.0,z:-65,color:0xffb66f,power:86,range:17}
 ];
}
export function buildWinterLandLights(T,{compact=false,sites=winterLandLightPlan()}={}){
 const root=new T.Group();root.name='WITH LAND · nearby warm physical lights';
 const count=compact?2:4,slots=Array.from({length:count},()=>{const light=new T.PointLight(0xffc080,0,24,2);light.castShadow=false;root.add(light);return {light,id:-1,next:-1,level:0};});
 let last=null,lastSelect=-Infinity;
 const dist=(s,p)=>Math.hypot(s.x-p.x,s.y-(Number.isFinite(p.y)?p.y+1.2:1.2),s.z-p.z);
 const weight=(s,p)=>{const d=dist(s,p),q=Math.max(0,Math.min(1,(s.range+12-d)/(s.range+12-7)));return q*q*(3-2*q);};
 function relocate(slot,id){slot.id=id;const s=sites[id];if(s){slot.light.position.set(s.x,s.y,s.z);slot.light.color.setHex(s.color);slot.light.distance=s.range;}}
 function update(t,night,pos){if(!Number.isFinite(t))return;const dt=last===null?.016:Math.max(0,Math.min(.12,t-last));last=t;
  if(!night||!pos){for(const slot of slots){slot.level=slot.light.intensity=0;slot.id=slot.next=-1;}lastSelect=-Infinity;return;}
  if(t-lastSelect>=.2||t<lastSelect){lastSelect=t;const ranked=sites.map((s,id)=>({id,score:dist(s,pos)-(slots.some(a=>a.id===id&&a.next===id)?2.5:0)})).filter(a=>weight(sites[a.id],pos)>.002).sort((a,b)=>a.score-b.score||a.id-b.id);
   const desired=new Set(ranked.slice(0,count).map(a=>a.id));for(const slot of slots){slot.next=desired.has(slot.id)?slot.id:-1;if(slot.next>=0)desired.delete(slot.next);}for(const slot of slots)if(slot.next<0&&desired.size){slot.next=desired.values().next().value;desired.delete(slot.next);}
  }
  for(const slot of slots){if(slot.id!==slot.next){slot.level*=Math.exp(-dt*13);if(slot.level<.012){slot.level=0;relocate(slot,slot.next);}}if(slot.id===slot.next&&slot.id>=0){const target=weight(sites[slot.id],pos);slot.level+=(target-slot.level)*(1-Math.exp(-dt*6));}slot.light.intensity=slot.id>=0?sites[slot.id].power*slot.level:0;}
 }
 return {root,update,stats:{realLights:count,sites:sites.length}};
}
function festivalLightPlan(roads,w,ca,cl,fences,compact=false){
 const points=[],seen=new Set(),strips=[];
 const add=(x,y,z,silver=false,size=1)=>{if(![x,y,z,size].every(Number.isFinite)||Math.abs(x)>107||Math.abs(z)>107)return;const key=[x,y,z].map(v=>Math.round(v*2)).join(':');if(seen.has(key))return;seen.add(key);points.push({x,y,z,silver,size});};
 const ring=(x,z,rx,rz,y,n,offset=0)=>{for(let i=0;i<n;i++){const a=offset+i*Math.PI*2/n;add(x+rx*Math.cos(a),y,z+rz*Math.sin(a),i%3===1,1.35);}};
 for(const [k,r] of roads.entries()){
  const vertical=r.axis==='z',length=vertical?r.d:r.w,step=compact?5:3.8,n=Math.max(1,Math.floor(length/step));
  for(const side of [-1,1])for(let i=0;i<n;i++){
   const d=(i+.5)*length/n-length/2;
   const x=r.x+(vertical?side*(r.w/2-.30):d),z=r.z+(vertical?d:side*(r.d/2-.30));
   if(roads.some((q,j)=>j!==k&&Math.abs(x-q.x)<q.w/2-.28&&Math.abs(z-q.z)<q.d/2-.28))continue;
   add(x,.115,z,(i+k+(side>0?1:0))%3===1,1);
   const half=Math.min(1.1,length/n*.30);
   strips.push({x,z,vertical,half,silver:(i+k+(side>0?1:0))%3===1});
  }
 }
 ring(ca.x,ca.z,ca.r*ca.scale+1.1,ca.r*ca.scale+1.1,.13,compact?24:40);
 ring(w.x-1.8,w.z,7.8,21.5,.13,compact?24:40);
 ring(cl.x,cl.z,4.5,4.5,.13,compact?12:20);
 ring(0,0,22,22,.14,compact?28:48);
 for(const [x1,z1,x2,z2] of fences){const n=Math.max(1,Math.ceil(Math.hypot(x2-x1,z2-z1)/(compact?2.8:1.9)));for(let i=0;i<=n;i++)add(x1+(x2-x1)*i/n,1.12,z1+(z2-z1)*i/n,i%2===1,1.15);}
 return {points,strips};
}
export function buildFestivalLightNetwork(T,{compact=false}={}){
 const root=new T.Group();root.name='Christmas gold and silver festival lights';
 const plan=festivalLightPlan(expansionLayout(true).roads,WINTER_LAND.wheel,WINTER_LAND.carousel,WINTER_LAND.clock,WINTER_LAND_DECOR.fences,compact);
 const uniforms={clock:{value:0},night:{value:0}};
 // Two low-cost draw batches; no point lights, collisions or extra render passes.
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(plan.points.flatMap(p=>[p.x,p.y,p.z]),3));
 geo.setAttribute('spark',new T.Float32BufferAttribute(plan.points.flatMap((p,i)=>[p.silver?1:0,p.size,i*.618]),3));geo.computeBoundingSphere();
 const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,toneMapped:false,
 vertexShader:`attribute vec3 spark;uniform float clock,night;varying vec3 vColor;varying float vA;void main(){vec4 p=modelViewMatrix*vec4(position,1.);float d=max(1.,-p.z);vColor=mix(vec3(1.,.72,.24),vec3(.77,.91,1.),spark.x);vA=(.84+.16*sin(clock*1.4+spark.z))*mix(.77,1.,night);gl_PointSize=clamp(440.*spark.y/d,4.2,${compact?'15.':'23.'});gl_Position=projectionMatrix*p;}`,
 fragmentShader:`varying vec3 vColor;varying float vA;void main(){vec2 p=gl_PointCoord*2.-1.;float r=length(p);float core=exp(-r*r*12.);float halo=exp(-r*r*3.);float alpha=(.88*core+.46*halo)*(1.-smoothstep(.7,1.,r))*vA;gl_FragColor=vec4(mix(vColor,vec3(1.,.99,.92),core*.72),alpha);}`});
 const lights=new T.Points(geo,mat);lights.name='Gold and silver distant-visible bulbs';root.add(lights);
 const p=[],uv=[],colors=[];
 for(const s of plan.strips){const c=s.silver?[.62,.83,1]:[1,.65,.20];for(const [a,b] of [[-1,-1],[-1,1],[1,-1],[1,-1],[-1,1],[1,1]]){p.push(s.x+(s.vertical?a*.27:b*s.half),.077,s.z+(s.vertical?b*s.half:a*.27));uv.push(a,b);colors.push(...c);}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('lightUV',new T.Float32BufferAttribute(uv,2));g.setAttribute('tint',new T.Float32BufferAttribute(colors,3));g.computeBoundingSphere();
 const m=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false,
 vertexShader:`attribute vec2 lightUV;attribute vec3 tint;varying vec2 vUV;varying vec3 vTint;void main(){vUV=lightUV;vTint=tint;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform float night;varying vec2 vUV;varying vec3 vTint;void main(){float a=(1.-smoothstep(.28,1.,abs(vUV.x)))*(1.-smoothstep(.65,1.,abs(vUV.y)));gl_FragColor=vec4(vTint,a*mix(.76,1.,night));}`});
 const strips=new T.Mesh(g,m);strips.renderOrder=3;strips.name='Golden and silver promenade inlays';root.add(strips);
 return {root,update(t,night){uniforms.clock.value=t;uniforms.night.value=night?1:0;},stats:{bulbs:plan.points.length,inlays:plan.strips.length,batches:2,realLights:0}};
}

export function buildWinterLandPreview(T){
 const root=new T.Group(),obstacles=[];root.name='WITH LAND';
 const std=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.66,...extra});
 const gold=std(0xc99c55,{metalness:.42,roughness:.34}),cream=std(0xffe1b2),red=std(0x9e303e),blue=std(0x304c76),wood=std(0x8e5a3c),snow=std(0xf2f7ff),stone=std(0xb3a08a),glass=std(0xffca77,{emissive:0xffab43,emissiveIntensity:1.3}),lamp=new T.MeshBasicMaterial({color:0xffd88d,toneMapped:false});
 const box=new T.BoxGeometry(1,1,1),unitCylinder=new T.CylinderGeometry(1,1,1,16),ball=new T.SphereGeometry(1,12,8);
 function mesh(g,m,p,x,y,z,sx=1,sy=1,sz=1){const o=new T.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.receiveShadow=true;p.add(o);return o;}
 const block=(p,m,x,y,z,w,h,d)=>mesh(box,m,p,x,y,z,w,h,d);
 const cyl=(p,m,x,y,z,r,h)=>mesh(unitCylinder,m,p,x,y,z,r,h,r);
 function group(x,z,name){const g=new T.Group();g.position.set(x,0,z);g.name=name;root.add(g);return g;}
 function beam(p,m,a,b,r){const va=new T.Vector3(...a),vb=new T.Vector3(...b),v=vb.clone().sub(va),o=mesh(unitCylinder,m,p,0,0,0,r,v.length(),r);o.position.copy(va.add(vb).multiplyScalar(.5));o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());return o;}
 function solid(x,z,r,h){const cameraSpheres=[];for(let y=r*.65;y<h;y+=Math.max(1,r))cameraSpheres.push({x,y,z,r:Math.min(r,Math.max(.6,h-y+r*.35))});obstacles.push({x,z,r,h,cameraSpheres});}
 function floor(p,w,d,m,y=.039){const o=mesh(new T.PlaneGeometry(w,d),m,p,0,y,0);o.rotation.x=-Math.PI/2;return o;}
 function ring(p,m,r,t,y=0,z=0){return mesh(new T.TorusGeometry(r,t,8,96),m,p,0,y,z);}
 function lights(p,positions,size=.09){const o=new T.InstancedMesh(ball,lamp,positions.length),dummy=new T.Object3D();positions.forEach(([x,y,z],i)=>{dummy.position.set(x,y,z);dummy.scale.setScalar(size);dummy.updateMatrix();o.setMatrixAt(i,dummy.matrix);});o.instanceMatrix.needsUpdate=true;o.computeBoundingSphere();p.add(o);}
 function sign(p,title,x,y,z,w=7){const c=document.createElement('canvas');c.width=512;c.height=128;const ctx=c.getContext('2d');ctx.fillStyle='#67422f';ctx.fillRect(0,0,512,128);ctx.strokeStyle='#e9bf72';ctx.lineWidth=8;ctx.strokeRect(8,8,496,112);ctx.fillStyle='#fff1cd';ctx.font='bold 42px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(title,256,64);const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;return mesh(new T.PlaneGeometry(w,w/4),new T.MeshBasicMaterial({map,side:T.DoubleSide}),p,x,y,z);}
 // Clock tower on the west-facing forecourt of the Ferris wheel.
 const cl=WINTER_LAND.clock,ct=group(cl.x,cl.z,'Snowy European clock tower');
 const clockCompact=(typeof matchMedia==='function'&&matchMedia('(any-pointer:coarse)').matches)||(typeof navigator!=='undefined'&&(navigator.deviceMemory||8)<=4);
 const clock=buildEuropeanClockTower(T,ct,{compact:clockCompact});
 solid(cl.x,cl.z,3.1,19.2);
 // Stage 2: retain the original position, west-facing axis and collision envelope.
 const w=WINTER_LAND.wheel,wg=group(w.x,w.z,'Golden Ferris wheel · west facing');wg.rotation.y=-Math.PI/2;
 const wheelFloor=floor(wg,42,17,stone);
 const wheelCompact=(typeof matchMedia==='function'&&matchMedia('(any-pointer:coarse)').matches)||(typeof navigator!=='undefined'&&(navigator.deviceMemory||8)<=4);
 const wheel=buildGoldenFerrisWheel(T,wg,w,{compact:wheelCompact});
 const wheelObstacleStart=obstacles.length;
 for(let z=-18;z<=18;z+=3)solid(w.x-1.8,w.z+z,4.4,7);
 for(const x of [-.8,3.2])for(const z of [-10.7,10.7])solid(w.x+x,w.z+z,1.05,w.hub);
 for(let i=wheelObstacleStart;i<obstacles.length;i++)obstacles[i].parkRideId='wheel';
 const ca=WINTER_LAND.carousel,cg=group(ca.x,ca.z,'Winter carousel');
 cg.scale.setScalar(ca.scale);
 const carousel=buildGoldenCarousel(T,cg,ca,{compact:wheelCompact});
 solid(ca.x,ca.z,6.46*ca.scale,6.8*ca.scale);obstacles[obstacles.length-1].parkRideId='carousel';
 // Redundant word-game booth and winter shop removed; the main game house is retained.
 const decor=buildWinterLandDecor(T,{compact:wheelCompact});root.add(decor.root);obstacles.push(...decor.obstacles);
 const rides=createWinterRideController();
 const boardingTargets=[];rides.boardingTargets=boardingTargets;
 // Visible boarding stations, derived from the same coordinates used by routing.
 for(const id of ['carousel','wheel']){
  const s=rides.specs[id],e=s.entry;
  const station=group(e.x,e.z,s.name+' 탑승 위치');
  const pad=new T.Mesh(new T.CircleGeometry(1.25,48),new T.MeshBasicMaterial({color:0x654b29,transparent:true,opacity:.35,depthWrite:false,side:T.DoubleSide}));
  pad.rotation.x=-Math.PI/2;pad.position.y=.075;station.add(pad);
  const rim=new T.Mesh(new T.RingGeometry(1.12,1.25,48),lamp);rim.rotation.x=-Math.PI/2;rim.position.y=.082;station.add(rim);
  // Arrow faces the ride: north for carousel, east for wheel.
  const arrow=new T.Shape();arrow.moveTo(-.13,-.63);arrow.lineTo(.13,-.63);arrow.lineTo(.13,.18);arrow.lineTo(.42,.18);arrow.lineTo(0,.68);arrow.lineTo(-.42,.18);arrow.lineTo(-.13,.18);arrow.closePath();
  const pointer=new T.Mesh(new T.ShapeGeometry(arrow),lamp);pointer.rotation.x=-Math.PI/2;pointer.position.y=.089;station.add(pointer);
  if(id==='wheel')station.rotation.y=-Math.PI/2;
  // Offset the sign to the side, leaving the approach and boarding pad clear.
  const side=id==='carousel'?{x:e.x+2.25,z:e.z}:{x:e.x,z:e.z+2.25};
  const kiosk=buildBoardingKiosk(T,{label:'탑승하기',rideId:id,x:side.x,z:side.z,yaw:id==='wheel'?-Math.PI/2:0});root.add(kiosk.root);boardingTargets.push(...kiosk.targets);obstacles.push(...kiosk.obstacles);
 }
 const queueGates=['wheel','carousel'].map(id=>{
  const e=rides.specs[id].entry;
  const g=buildBoardingCord(T,{x:e.x+(id==='wheel'?1.45:0),z:e.z-(id==='carousel'?1.45:0),yaw:id==='wheel'?0:Math.PI/2});
  root.add(g.root);obstacles.push(...g.obstacles);return {id,g};
 });
 function updateCord(t){for(const {id,g} of queueGates)g.update(t,rides.occupied(id)&&rides.docked(id));}

 const ambiance=buildWinterLandNight(T,{compact:wheelCompact});root.add(ambiance.root);const parkLights=buildWinterLandLights(T,{compact:wheelCompact});root.add(parkLights.root);
 const festivalNetwork=buildFestivalLightNetwork(T,{compact:wheelCompact});root.add(festivalNetwork.root);
 const audio=createWinterLandAudio();
 // Normal movement must stop at these stairs; the authored boarding
 // animation moves across this footprint directly, not through navigation.
 const wheelStairs=rides.specs.wheel.stairs;
 obstacles.push(wheelStairs.obstacle);
 for(const {x,h,w:width} of [...wheelStairs.treads,wheelStairs.deck]){
  block(root,wood,x,h*.5,w.z,width,h,wheelStairs.width);
  block(root,gold,x,h+.012,w.z,width,.024,wheelStairs.width);
 }
 function update(t,night,pos){
  clock.update(t,night);
  rides.advance(t);updateCord(t);
  wheel.update(rides.time('wheel'),night,rides.docked('wheel')||rides.occupied('wheel'),pos);
  carousel.update(rides.time('carousel'),night,rides.docked('carousel')||rides.occupied('carousel'),pos);
  decor.update(t,night);ambiance.update(t,night,pos);parkLights.update(t,night,pos);festivalNetwork.update(t,night);audio.update(t,pos);
  glass.emissiveIntensity=night?1.8:.65;lamp.color.setHex(night?0xffd88d:0xe8b675);
 }
 update(0,false);return {root,obstacles,update,rides,audio,walkableSurfaces:[{x:w.x,z:w.z,w:wheelFloor.geometry.parameters.height,d:wheelFloor.geometry.parameters.width,y:wheelFloor.position.y},...decor.walkableSurfaces]};
}


/** Rotation sign is relative to the west-facing wheel face, not world Y. */
export function ferrisWheelPose(spec,t,i=0){
 const angle=-t*Math.PI*2/spec.seconds,phase=i*Math.PI/6+angle;
 return {angle,x:spec.r*Math.cos(phase),y:spec.hub+spec.r*Math.sin(phase),z:0};
}
/** Golden winter wheel: batched static geometry, twelve upright instanced cabins,
 * continuous physical light strips, additive joint-star shader, zero real-time lights. */
export function buildGoldenFerrisWheel(T,root,w,{compact=false}={}){
 const seg=compact?64:112,radial=compact?8:12,detail=compact?16:28;
 const std=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.42,...extra});
 const mats={
  frame:std(0xc49345,{metalness:.56,roughness:.30}),
  trim:std(0xf7cc79,{metalness:.36,roughness:.27}),
  enamel:std(0x87333c,{metalness:.15,roughness:.44}),
  ivory:std(0xffe3ac,{roughness:.46}),
  snow:std(0xeaf3fc,{roughness:.88}),
  glass:std(0xdcefff,{roughness:.15,metalness:.02,transparent:true,opacity:.13,depthWrite:false,side:T.DoubleSide}),
  light:new T.MeshBasicMaterial({color:0xffe5a8,toneMapped:false})
 };
 const dummy=new T.Object3D(),up=new T.Vector3(0,1,0);
 // Merge geometry once per material. All pieces are authored in their parent's local coordinates.
 function batch(){
  const bins={};
  function add(key,g,x=0,y=0,z=0,sx=1,sy=1,sz=1,q=null){
   dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.quaternion.identity();if(q)dummy.quaternion.copy(q);dummy.updateMatrix();
   g.applyMatrix4(dummy.matrix);const h=g.index?g.toNonIndexed():g;
   const p=h.getAttribute('position'),n=h.getAttribute('normal'),b=bins[key]||(bins[key]={p:[],n:[]});
   for(let i=0;i<p.count;i++){b.p.push(p.getX(i),p.getY(i),p.getZ(i));b.n.push(n.getX(i),n.getY(i),n.getZ(i));}
   if(h!==g)h.dispose();g.dispose();
  }
  function box(k,x,y,z,a,b,d){add(k,new T.BoxGeometry(1,1,1),x,y,z,a,b,d);}
  function sphere(k,x,y,z,a,b,d){add(k,new T.SphereGeometry(1,detail,compact?8:14),x,y,z,a,b,d);}
  function lathe(k,profile,x=0,y=0,z=0){add(k,new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),detail),x,y,z);}
  function rod(k,a,b,r){const A=new T.Vector3(...a),B=new T.Vector3(...b),v=B.clone().sub(A),len=v.length();if(len<1e-5)return;const q=new T.Quaternion().setFromUnitVectors(up,v.normalize());A.add(B).multiplyScalar(.5);add(k,new T.CylinderGeometry(r,r,len,radial),A.x,A.y,A.z,1,1,1,q);}
  function ring(k,r,t,x=0,y=0,z=0,horizontal=false,segments=seg){const q=horizontal?new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.PI/2):null;add(k,new T.TorusGeometry(r,t,radial,segments),x,y,z,1,1,1,q);}
  function finish(parent,instances=0){return Object.entries(bins).map(([k,b])=>{
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(b.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));g.computeBoundingSphere();
   const m=instances?new T.InstancedMesh(g,mats[k],instances):new T.Mesh(g,mats[k]);m.name='Ferris · '+k;m.castShadow=false;m.receiveShadow=k!=='light';parent.add(m);
   if(instances){m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.frustumCulled=false;}return m;
  });}
  return {add,box,sphere,lathe,rod,ring,finish};
 }
 // Shared welcome-chest light ribbon profile: three batches, including instanced cabins.
 const wheelRibbon=new T.ShaderMaterial({
  uniforms:{strength:{value:.55},reach:{value:0},tint:{value:new T.Color(0xffb840)}},
  vertexShader:`
   attribute vec3 tangentDir;attribute vec2 stripUV;varying vec2 vStrip;uniform float reach;
   void main(){
    vec4 local=vec4(position,1.0);
    #ifdef USE_INSTANCING
     local=instanceMatrix*local;
    #endif
    vec4 p=modelViewMatrix*local;
    vec3 t=normalize(mat3(modelViewMatrix)*tangentDir),viewDir=normalize(-p.xyz);
    vec3 across=cross(t,viewDir);if(dot(across,across)<.00001)across=vec3(1.0,0.0,0.0);
    float s=length(modelViewMatrix[0].xyz);
    p.xyz+=normalize(across)*stripUV.x*stripUV.y*s*(1.0+.85*reach)+viewDir*.025*s;
    vStrip=stripUV;gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`
   uniform float strength;uniform vec3 tint;varying vec2 vStrip;
   void main(){float x=abs(vStrip.x),halo=exp(-5.0*x*x)*(1.0-smoothstep(.62,1.0,x)),core=exp(-55.0*x*x);
    gl_FragColor=vec4(mix(tint,vec3(1.0,.90,.64),core*.38),strength*(.58*halo+.27*core));
    #include <colorspace_fragment>
   }`,transparent:true,depthWrite:false,depthTest:true,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false
 });
 function wheelGlowBatch(parent,curves,name,instances=0){
  const pos=[],dir=[],uv=[],indices=[];
  for(const {points,width,closed=false} of curves){
   const offset=pos.length/3,n=points.length;
   for(let i=0;i<n;i++){
    const p=points[i],a=points[i===0?(closed?n-2:0):i-1],b=points[i===n-1?(closed?1:n-1):i+1];
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],l=Math.hypot(dx,dy,dz)||1;
    for(const side of [-1,1]){pos.push(...p);dir.push(dx/l,dy/l,dz/l);uv.push(side,width);}
    if(i<n-1){const k=offset+i*2;indices.push(k,k+1,k+2,k+1,k+3,k+2);}
   }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('tangentDir',new T.Float32BufferAttribute(dir,3));g.setAttribute('stripUV',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeBoundingSphere();if(g.boundingSphere)g.boundingSphere.radius+=.6;
  const mesh=instances?new T.InstancedMesh(g,wheelRibbon,instances):new T.Mesh(g,wheelRibbon);if(instances){mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;}mesh.name=name;mesh.receiveShadow=false;mesh.castShadow=false;parent.add(mesh);return mesh;
 }


 function wheelGlowRing(r,y,z,width,horizontal=false,n=seg){return {closed:true,width,points:Array.from({length:n+1},(_,i)=>{const a=i/n*Math.PI*2;return horizontal?[r*Math.cos(a),y,z+r*Math.sin(a)]:[r*Math.cos(a),y+r*Math.sin(a),z];})};}
 const standCurves=[],rotorCurves=[],cabCurves=[];
 const R=w.r,H=w.hub,stand=batch();
 // Sculpted double A-frame with layered plinths, gold edges and luminous front ribs.
 for(const side of [-1,1])for(const foot of [-1,1]){
  const x=foot*10.7,z=side===1?.65:-3.2,top=[0,H,side===1?.75:-1.05],base=[x,.65,z];
  stand.box('frame',x,.31,z,1.75,.62,1.65);stand.box('trim',x,.66,z,1.46,.13,1.38);
  stand.rod('enamel',base,top,.46);stand.rod('frame',[x-.27,.7,z],[ -.18,H-.12,top[2]],.12);
  stand.rod('trim',[x+.27,.7,z],[.18,H-.12,top[2]],.12);
  for(const offset of [-.24,.24]){const a=[x+offset,.83,z+side*.39],b=[offset*.45,H-.3,top[2]+side*.39];stand.rod('light',a,b,.055);standCurves.push({points:[a,b],width:.24});}
 }
 stand.rod('frame',[0,H,-3.6],[0,H,1.0],.53);
 for(const side of [-1,1]){
  const z=side===1?.95:-3.35;
  stand.sphere('trim',0,H,z,.85,.85,.32);
  stand.ring('light',.61,.045,0,H,z+side*.25);
  standCurves.push(wheelGlowRing(.61,H,z+side*.25,.19,false,detail));
  stand.rod('frame',[-8.3,5,z],[8.3,5,z],.16);
 }
 const standMeshes=stand.finish(root);wheelGlowBatch(root,standCurves,'Ferris · fixed support golden ribbons');
 const rotor=new T.Group();rotor.name='Golden truss rotor';rotor.position.y=H;root.add(rotor);
 const frame=batch(),stars=[];
 const point=(r,a,z)=>[r*Math.cos(a),r*Math.sin(a),z];
 // Two full circular frames and two inner decorative rings, linked by a structural truss.
 for(const side of [-1,1]){
  const z=side*.88,face=side*1.11;
  for(const [r,t] of [[R,.165],[R-.72,.10],[R*.64,.105],[R*.31,.075]]){
   frame.ring('frame',r,t,0,0,z);
   frame.ring('light',r,.095,0,0,face);
   rotorCurves.push(wheelGlowRing(r,0,face,r===R?.33:.21));
  }
  frame.ring('trim',R-.36,.065,0,0,z);
  frame.ring('trim',1.16,.16,0,0,z);
  frame.ring('light',.96,.06,0,0,side*1.19);rotorCurves.push(wheelGlowRing(.96,0,side*1.19,.20,false,detail));
  for(let i=0;i<12;i++){
   const a=i*Math.PI/6,b=a+Math.PI/12;
   frame.rod('frame',point(1.05,a,z),point(R,a,z),.115);
   frame.rod('light',point(1.15,a,face),point(R-.12,a,face),.080);
   rotorCurves.push({points:[point(1.15,a,face),point(R-.12,a,face)],width:.22});
   frame.rod('trim',point(R*.31,b,z),point(R*.64,a,z),.055);
   frame.rod('trim',point(R*.64,b,z),point(R-.72,a,z),.055);
   for(const rr of [R,R*.64,R*.31]){
    const [x,y]=point(rr,a,z);frame.sphere('trim',x,y,z,.22,.22,.15);
    stars.push([x,y,face+side*.09,rr===R?1.15:rr===R*.64?.83:.60,i*.73+rr+side]);
   }
   if(side===1){
    frame.rod('frame',point(R,a,-.88),point(R,a,.88),.13);
    frame.rod('frame',point(R-.72,a,-.88),point(R,a+Math.PI/12,.88),.065);
   }
  }
 }
 frame.sphere('trim',0,0,0,.89,.89,1.25);
 for(const side of [-1,1]){stars.push([0,0,side*1.34,2.05,0]);frame.ring('light',.53,.062,0,0,side*1.25);}
 const rotorMeshes=frame.finish(rotor);wheelGlowBatch(rotor,rotorCurves,'Ferris · rotating golden rings and spokes');
 // Rounded enclosed gondola: domed cap, sculpted lower shell, amber panoramic windows,
 // fine mullions, beaded bands and continuous luminous rims. Shared geometry for all 12.
 const cab=batch();
 // Full-size cabin: widened floor, tall panoramic windows, curved canopy and open doorway.
 cab.rod('frame',[0,0,-w.cabinOffset],[0,0,0],.18);
 cab.rod('frame',[0,0,0],[0,-.48,0],.18);
 cab.rod('trim',[-.64,-.23,0],[.64,-.23,0],.11);
 cab.lathe('trim',[[2.04,-1.15],[1.98,-.93],[1.75,-.66],[1.27,-.46],[.65,-.37],[0,-.35]]);
 cab.lathe('snow',[[1.81,-.66],[1.55,-.54],[1.04,-.38],[.58,-.29],[0,-.27]]);
 cab.lathe('enamel',[[0,-5.8],[.8,-5.77],[1.5,-5.56],[1.87,-5.35],[2.01,-5.15]]);
 cab.lathe('ivory',[[0,-5.24],[1.82,-5.24],[1.82,-5.15],[0,-5.15]]);
 // Panoramic lounge: four sculpted corner posts instead of a cage of vertical bars.
 // Cylinder angles are measured from local +Z, the west-facing boarding door.
 const door=Math.PI/4,arc=Math.PI*2-door*2;
 cab.add('glass',new T.CylinderGeometry(1.94,1.98,2.82,compact?24:48,1,true,door,arc),0,-2.62,0);
 cab.add('ivory',new T.CylinderGeometry(1.98,2.01,1.12,compact?24:48,1,true,door,arc),0,-4.59,0);
 cab.add('enamel',new T.CylinderGeometry(2.005,2.025,.36,compact?24:48,1,true,door,arc),0,-4.87,0);
 for(const [y,r] of [[-1.15,2.04],[-5.15,2.01],[-5.46,1.78]]){
  cab.ring('trim',r,.075,0,y,0,true,detail);
  cab.ring('light',r,.075,0,y-.065,0,true,detail);
 }
 for(const theta of [door,Math.PI*.75,Math.PI*1.25,Math.PI*1.75]){
  const x=Math.sin(theta),z=Math.cos(theta);
  cab.rod('trim',[1.96*x,-5.13,1.96*z],[1.98*x,-1.18,1.98*z],.085);
  cab.sphere('trim',1.98*x,-1.20,1.98*z,.16,.20,.16);
  cab.sphere('trim',1.96*x,-4.05,1.96*z,.13,.14,.13);
 }
 // Warm upholstered bench with rounded edges and gold details.
 cab.box('enamel',0,-4.47,-.93,2.65,.22,1.2);
 cab.sphere('enamel',0,-4.42,-.90,1.32,.16,.57);
 cab.box('trim',0,-4.64,-.93,2.65,.12,1.2);
 cab.box('enamel',0,-3.89,-1.46,2.65,.94,.18);
 cab.sphere('enamel',0,-3.89,-1.37,1.31,.49,.17);
 for(const x of [-1.24,1.24]){cab.box('trim',x,-4.17,-.93,.12,.49,.98);cab.sphere('ivory',x,-3.93,-.93,.12,.10,.49);}
 cab.sphere('trim',0,-5.76,0,.45,.07,.45);
 for(const [y,r] of [[-1.215,2.04],[-5.215,2.01],[-5.525,1.78]])cabCurves.push(wheelGlowRing(r,y,0,.19,true,detail));
 const cabinMeshes=cab.finish(root,12),matrix=new T.Matrix4();
 cabinMeshes.push(wheelGlowBatch(root,cabCurves,'Ferris · instanced cabin golden rims',12));
 // Procedural golden star flares. Single draw, no texture assets or bloom render pass.
 // The dynamic cabin matrices have a known analytic swept volume. Give every
 // batch a conservative fixed local-space bound instead of submitting all
 // cabins when the entire wheel is outside the camera. Geometry and time stay exact.
 for(const m of cabinMeshes){
  const g=m.geometry.boundingSphere,scale=w.cabinWidthScale??1;
  m.boundingSphere=new T.Sphere(new T.Vector3(g.center.x*scale,w.hub+g.center.y,w.cabinOffset+g.center.z),w.r+g.radius*Math.max(1,scale)+1.0);
  m.frustumCulled=true;
 }
 const selected=compact?stars.filter((p,i)=>i%2===0||p[3]>1.5):stars;
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(selected.flatMap(p=>p.slice(0,3)),3));
 geometry.setAttribute('spark',new T.Float32BufferAttribute(selected.flatMap(p=>p.slice(3)),2));geometry.computeBoundingSphere();
 const uniforms={clock:{value:0},night:{value:0},pixelScale:{value:compact?230:360}};
 const glow=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,depthTest:true,blending:T.AdditiveBlending,toneMapped:false,
 vertexShader:`
  attribute vec2 spark;uniform float clock,night,pixelScale;varying float vGlow;
  void main(){vec4 p=modelViewMatrix*vec4(position,1.);float d=max(1.,-p.z);
   float tw=.78+.22*sin(clock*1.9+spark.y);vGlow=tw*mix(.76,1.22,night)*(1.-.70*smoothstep(195.,310.,d));
   gl_PointSize=clamp(pixelScale*spark.x/d,4.5,${compact?'22.':'34.'});gl_Position=projectionMatrix*p;}
 `,
 fragmentShader:`
  varying float vGlow;
  void main(){vec2 p=gl_PointCoord*2.-1.;float r=length(p);
   float halo=exp(-r*r*9.)*.55;float core=exp(-r*r*65.);
   float rays=(exp(-abs(p.x)*30.)*exp(-abs(p.y)*4.)+exp(-abs(p.y)*30.)*exp(-abs(p.x)*4.))*.62;
   float a=(halo+core+rays)*(1.-smoothstep(.76,1.,r))*vGlow;
   if(a<.008)discard;gl_FragColor=vec4(mix(vec3(1.,.55,.12),vec3(1.,.96,.76),clamp(core+rays,0.,1.)),a);}
 `});
 const flares=new T.Points(geometry,glow);flares.name='Golden star joints';rotor.add(flares);
 // Per-frame: one rotor angle, 12 translation matrices reused across instanced materials.
 let last=-Infinity,lastNight=null;
 function update(t,night,force=false,viewer=null){
  if(!Number.isFinite(t))return;
  const pose=ferrisWheelPose(w,t);rotor.rotation.z=pose.angle;
  if(t!==last&&(force||t<last||t-last>=(compact?1/30:1/60)||last===-Infinity)){
   last=t;for(let i=0;i<12;i++){const p=ferrisWheelPose(w,t,i);matrix.makeScale(w.cabinWidthScale??1,1,1);matrix.setPosition(p.x,p.y,w.cabinOffset);for(const mesh of cabinMeshes)mesh.setMatrixAt(i,matrix);}
   for(const mesh of cabinMeshes)mesh.instanceMatrix.needsUpdate=true;
  }
  uniforms.clock.value=t;
  const reach=winterLandmarkGlow(viewer,w,night);
  wheelRibbon.uniforms.reach.value=reach;
  wheelRibbon.uniforms.strength.value=(night?.94:.55)+.39*reach;
  if(night!==lastNight){lastNight=night;uniforms.night.value=night?1:0;mats.light.color.setHex(night?0xfff2ce:0xffe2a1);mats.glass.opacity=night?.17:.13;}
 }
 update(0,false);
 return {update,rotor,cabinMeshes,stats:{staticBatches:standMeshes.length+rotorMeshes.length+2,cabinBatches:cabinMeshes.length,stars:selected.length,cabins:12,lights:0,compact}};
}


/** Winter Land stage 3: smooth canopy and sculpted moving horses. Visual ride only. */
export const CAROUSEL_MOTION=Object.freeze({count:8,seatRadius:4.2,angularSpeed:-.16,baseY:1.72,amplitude:.24,frequency:1.4});
export function carouselHorsePose(t,i){
 const s=CAROUSEL_MOTION,a=i*Math.PI*2/s.count;
 return {x:s.seatRadius*Math.cos(a),z:s.seatRadius*Math.sin(a),y:s.baseY+s.amplitude*Math.sin(t*s.frequency+a),yaw:-a-Math.PI/2,rotation:t*s.angularSpeed};
}
export function carouselCanopyHeight(r,R=6){
 const u=Math.max(0,Math.min(1,r/R));
 return 4.48+2.03*Math.pow(1-u,1.58);
}
// Five physical light strips distributed around the center pole, not five
// changes to the pole itself. Heights remain between the existing ornaments.
export function carouselMastGoldStrips(roofRise=.76){
 return Array.from({length:5},(_,i)=>{
  const a=(i+.13)*TAU/5,x=.622*Math.cos(a),z=.622*Math.sin(a);
  return {points:[[x,1.34,z],[x,3.94+roofRise,z]],width:.079};
 });
}
export function buildGoldenCarousel(T,root,spec,{compact=false}={}){
 const R=spec.r,seg=compact?64:112,radial=compact?6:10,detail=compact?12:20;
 const std=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.52,...extra});
 const mats={
  stone:std(0xb8a187),gold:std(0xd4a451,{metalness:.5,roughness:.31}),trim:std(0xffd58e,{metalness:.3,roughness:.32}),
  blue:std(0x294a83),ivory:std(0xffedcf),red:std(0xa03940),wood:std(0x91613d),dark:std(0x44312d),snow:std(0xf1f7ff),
  light:new T.MeshBasicMaterial({color:0xffe0a0,toneMapped:false}),
  horse:std(0xffffff,{roughness:.49}),mane:std(0x8a593a),saddle:std(0x304d83),eye:std(0x291e20,{roughness:.27})
 };
 const dummy=new T.Object3D(),up=new T.Vector3(0,1,0);
 function batch(){
  const bins={};
  function add(k,g,x=0,y=0,z=0,sx=1,sy=1,sz=1,q=null){
   dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.quaternion.identity();if(q)dummy.quaternion.copy(q);dummy.updateMatrix();
   g.applyMatrix4(dummy.matrix);const h=g.index?g.toNonIndexed():g,p=h.getAttribute('position'),n=h.getAttribute('normal'),b=bins[k]||(bins[k]={p:[],n:[]});
   for(let i=0;i<p.count;i++){b.p.push(p.getX(i),p.getY(i),p.getZ(i));b.n.push(n.getX(i),n.getY(i),n.getZ(i));}
   if(h!==g)h.dispose();g.dispose();
  }
  function ell(k,x,y,z,sx,sy,sz,tilt=0){const q=tilt?new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),tilt):null;add(k,new T.SphereGeometry(1,detail,compact?8:12),x,y,z,sx,sy,sz,q);}
  function cyl(k,x,y,z,r,h,rTop=r){add(k,new T.CylinderGeometry(rTop,r,h,seg),x,y,z);}
  function rod(k,a,b,r,rt=r){const A=new T.Vector3(...a),B=new T.Vector3(...b),v=B.clone().sub(A),len=v.length();if(len<1e-6)return;const q=new T.Quaternion().setFromUnitVectors(up,v.normalize());A.add(B).multiplyScalar(.5);add(k,new T.CylinderGeometry(rt,r,len,radial),A.x,A.y,A.z,1,1,1,q);}
  function ring(k,r,t,y,x=0,z=0){const q=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.PI/2);add(k,new T.TorusGeometry(r,t,radial,seg),x,y,z,1,1,1,q);}
  function tube(k,points,r,closed=false){const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)),closed);add(k,new T.TubeGeometry(curve,Math.max(8,points.length*(compact?3:5)),r,radial,closed));}
  function box(k,x,y,z,a,b,d,q=null){add(k,new T.BoxGeometry(1,1,1),x,y,z,a,b,d,q);}
  function finish(parent,instances=0){return Object.entries(bins).map(([k,b])=>{
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(b.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));g.computeBoundingSphere();
   const m=instances?new T.InstancedMesh(g,mats[k],instances):new T.Mesh(g,mats[k]);m.name='Carousel · '+k;m.castShadow=false;m.receiveShadow=k!=='light';parent.add(m);
   if(instances){m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.frustumCulled=false;}return {key:k,mesh:m};
  });}
  return {add,ell,cyl,rod,ring,tube,box,finish};
 }
 const base=batch();
 base.cyl('stone',0,.18,0,R+.46,.36,R+.34);
 base.ring('gold',R+.30,.055,.34);base.ring('light',R+.29,.025,.31);
 // Three wide low steps stay within the original collision boundary.
 for(let i=0;i<3;i++)base.ring('trim',R+.20-i*.09,.032,.085+i*.075);
 const baseMeshes=base.finish(root);
 const ride=new T.Group();ride.name='Golden carousel rotating assembly';root.add(ride);
 // Keep deck and horse motion in the original coordinate frame.
 const roof=new T.Group();roof.name='Carousel · raised canopy assembly';roof.position.y=.76;ride.add(roof);
 const roofTrim=batch();
 const columnCaps=[[.78,.99,.24],[1.0,.76,.20],[1.21,.69,.12],[4.0+roof.position.y,.70,.18],[4.23+roof.position.y,.98,.28]];
 const frame=batch();frame.cyl('red',0,.43,0,R,.18);frame.cyl('wood',0,.57,0,R-.08,.12);
 frame.ring('gold',R-.035,.09,.53);frame.ring('light',R-.025,.034,.57);
 frame.ring('trim',R-.38,.026,.635);frame.ring('trim',R*.47,.025,.635);
 // Central ornate column, mirror-like blue panels and molded gold capitals.
 frame.cyl('blue',0,2.48+roof.position.y/2,0,.61,3.70+roof.position.y);
 for(const [y,r,h] of columnCaps){
  frame.cyl('gold',0,y,0,r,h);frame.ring('light',r*.98,.032,y+h*.45);
 }
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4,cs=Math.cos(a),sn=Math.sin(a);
  frame.rod('trim',[.64*cs,1.25,.64*sn],[.64*cs,3.94+roof.position.y,.64*sn],.047);
  const b=a+Math.PI/8;
  frame.ell('ivory',.61*Math.cos(b),2.6,.61*Math.sin(b),.095,.88,.095);
 }
 const mastGoldStrips=carouselMastGoldStrips(roof.position.y);
 for(const {points:[a,b]} of mastGoldStrips)frame.rod('light',a,b,.016);
 // Roof fabric: eight alternating blue/ivory curved panels with analytic normals.
 const pos=[],nor=[],col=[],idx=[],rows=compact?12:20,per=compact?8:14;
 const blue=new T.Color(0x315b9b),cream=new T.Color(0xffebc8);
 for(let sector=0;sector<8;sector++){
  const baseIndex=pos.length/3,color=sector%2?cream:blue;
  for(let j=0;j<=rows;j++)for(let k=0;k<=per;k++){
   const u=j/rows,r=.22+(R-.22)*u,a=(sector+k/per)*Math.PI/4,cs=Math.cos(a),sn=Math.sin(a);
   const y=carouselCanopyHeight(r,R),dy=-2.03*1.58/R*Math.pow(Math.max(0,1-r/R),.58),len=Math.hypot(dy,1);
   pos.push(r*cs,y,r*sn);nor.push(-dy*cs/len,1/len,-dy*sn/len);
   const shade=.91+.09*Math.sin(Math.PI*k/per);col.push(color.r*shade,color.g*shade,color.b*shade);
  }
  for(let j=0;j<rows;j++)for(let k=0;k<per;k++){const a=baseIndex+j*(per+1)+k,b=a+1,c=a+per+1,d=c+1;idx.push(a,b,c,b,d,c);}
 }
 const canopy=new T.BufferGeometry();canopy.setAttribute('position',new T.Float32BufferAttribute(pos,3));canopy.setAttribute('normal',new T.Float32BufferAttribute(nor,3));canopy.setAttribute('color',new T.Float32BufferAttribute(col,3));canopy.setIndex(idx);canopy.computeBoundingSphere();
 const canopyMesh=new T.Mesh(canopy,std(0xffffff,{vertexColors:true,side:T.DoubleSide,roughness:.74}));canopyMesh.name='Eight curved royal blue and ivory canopy panels';canopyMesh.receiveShadow=true;roof.add(canopyMesh);
 // Curved ribs trace the panel seams, with continuous light along each seam.
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4,pts=[],lit=[];
  for(let j=0;j<=12;j++){const r=.28+(R-.28)*j/12,y=carouselCanopyHeight(r,R);pts.push([r*Math.cos(a),y+.035,r*Math.sin(a)]);lit.push([r*Math.cos(a),y+.085,r*Math.sin(a)]);}
  roofTrim.tube('gold',pts,.047);roofTrim.tube('light',lit,.062);
 }
 roofTrim.cyl('gold',0,4.31,0,R,.30);roofTrim.ring('gold',R,.115,4.48);roofTrim.ring('trim',R,.072,4.14);
 roofTrim.ring('light',R+.06,.085,4.46);roofTrim.ring('light',R+.06,.065,4.18);
 // Raised medallions, scalloped floral swags and tiny pearl bulbs on the perimeter.
 for(let i=0;i<16;i++){
  const a=i*Math.PI/8,cs=Math.cos(a),sn=Math.sin(a),q=new T.Quaternion().setFromAxisAngle(up,-a);
  roofTrim.add('blue',new T.SphereGeometry(1,detail,8),R*cs,4.29,R*sn,.105,.205,.32,q);
  roofTrim.add('gold',new T.SphereGeometry(1,detail,8),(R+.075)*cs,4.29,(R+.075)*sn,.075,.145,.22,q);
  roofTrim.ell('light',(R+.16)*cs,4.29,(R+.16)*sn,.11,.11,.11);
  const pts=[];for(let j=0;j<=8;j++){const u=j/8,b=a+u*Math.PI/8;pts.push([(R+.032)*Math.cos(b),4.37-.17*Math.sin(Math.PI*u),(R+.032)*Math.sin(b)]);}
  roofTrim.tube('trim',pts,.028);
 }
 roofTrim.ell('gold',0,6.45,0,.38,.22,.38);roofTrim.ell('light',0,6.66,0,.12,.12,.12);
 const roofMeshes=roofTrim.finish(roof);
 // Golden telescoping supports below each horse, never above its belly.
 // Static sleeve is fixed to the deck; the inner rod is part of the bobbing horse batch.
 for(let i=0;i<CAROUSEL_MOTION.count;i++){
  const p=carouselHorsePose(0,i);
  frame.cyl('gold',p.x,.89,p.z,.107,.54);
  frame.cyl('gold',p.x,.68,p.z,.18,.10,.15);
  frame.ring('trim',.15,.024,.74,p.x,p.z);
  frame.ring('trim',.108,.018,1.14,p.x,p.z);
 }
 const frameMeshes=frame.finish(ride);
 // Sculpted horse: overlapping organic forms, swept neck, muzzle, ears, mane, tail,
 // posed tapered legs and hooves, saddle blanket and bridle. Local +X points forward.
 const h=batch();
 h.ell('horse',-.05,.04,0,.73,.40,.32);
 h.ell('horse',-.46,.01,0,.39,.41,.34);
 h.ell('horse',.46,.08,0,.38,.43,.31);
 h.ell('horse',.48,.42,0,.25,.55,.23,-.40);
 h.ell('horse',.76,.73,0,.25,.30,.22,-.38);
 h.ell('horse',.93,.79,0,.33,.21,.20,-.35);
 h.ell('horse',1.13,.65,0,.22,.16,.18,-.38);
 h.ell('horse',1.25,.62,0,.115,.105,.15);
 for(const side of [-1,1]){
  h.ell('horse',.81,1.02,side*.105,.077,.18,.072,-.16);
  h.ell('mane',.81,1.045,side*.119,.038,.12,.04,-.16);
  h.ell('eye',.92,.85,side*.175,.052,.045,.022);
  h.ell('light',.935,.864,side*.192,.014,.014,.008);
  h.ell('dark',1.255,.655,side*.111,.032,.021,.024);
  // Raised mane locks along the back of the arched neck.
  for(let j=0;j<5;j++)h.ell('mane',.31+j*.095,.32+j*.14,side*.075,.16,.19,.12,-.4);
  // Decorative bridle traces the cheek and nose.
  h.tube('red',[[.83,.94,side*.165],[.84,.71,side*.207],[1.16,.66,side*.177]],.025);
  h.tube('gold',[[.87,.78,side*.205],[1.02,.72,side*.207],[1.2,.69,side*.16]],.017);
  h.ell('gold',.85,.74,side*.22,.046,.046,.024);
 }
 h.tube('mane',[[.78,1.0,0],[.9,.96,.02],[1.04,.87,.01]],.085);
 h.tube('mane',[[-.65,.18,0],[-.92,.07,0],[-1.03,-.13,.035],[-.91,-.37,.12],[-.76,-.49,.14]],.105);
 h.tube('trim',[[-.72,.16,0],[-.92,.04,0]],.026);
 function leg(a,b,c,d){
  h.rod('horse',a,b,.145,.105);h.ell('horse',b[0],b[1],b[2],.106,.12,.105);
  h.rod('horse',b,c,.101,.071);h.ell('horse',c[0],c[1],c[2],.080,.084,.079);
  h.rod('horse',c,d,.072,.071);h.ell('dark',d[0]+.027,d[1]-.025,d[2],.11,.083,.092);
 }
 leg([.43,-.14,.22],[.60,-.40,.23],[.80,-.46,.23],[.88,-.61,.23]);
 leg([.43,-.14,-.22],[.38,-.43,-.23],[.52,-.55,-.23],[.68,-.66,-.23]);
 leg([-.47,-.13,.22],[-.64,-.38,.23],[-.52,-.56,.23],[-.62,-.70,.23]);
 leg([-.47,-.13,-.22],[-.70,-.32,-.23],[-.80,-.48,-.23],[-.93,-.60,-.23]);
 // Padded saddle, hanging cloth, stirrup outlines and reins.
 h.ell('red',-.11,.29,0,.48,.16,.36);h.ell('saddle',-.14,.42,0,.39,.12,.28);
 for(const side of [-1,1]){
  h.ell('saddle',-.15,.10,side*.30,.40,.23,.035);
  h.tube('gold',[[-.51,.18,side*.32],[-.36,-.07,side*.33],[.11,-.08,side*.33],[.25,.16,side*.32]],.025);
  h.rod('trim',[-.10,.27,side*.34],[-.10,-.11,side*.39],.025);
  h.tube('gold',[[-.19,-.13,side*.39],[-.20,-.25,side*.39],[.02,-.25,side*.39],[.03,-.13,side*.39]],.021,true);
  h.tube('red',[[.22,.39,side*.21],[.55,.50,side*.25],[.91,.70,side*.20]],.018);
 }
 h.ell('gold',-.50,.47,0,.12,.16,.25);
 // Local rod travels with the existing horse transform, hidden inside the belly at its top.
 // At the highest bob the rod still overlaps the sleeve; at the lowest it stops at the deck.
 h.rod('gold',[0,-.85,0],[0,-.25,0],.072,.072);
 h.ell('trim',0,-.34,0,.13,.055,.13);
 const horseMeshes=h.finish(ride,CAROUSEL_MOTION.count);
 // Full horse orbit and vertical bob are included in each immutable bound.
 // This safely restores native frustum culling without recalculating it each frame.
 for(const {mesh:m} of horseMeshes){
  const g=m.geometry.boundingSphere,s=CAROUSEL_MOTION;
  m.boundingSphere=new T.Sphere(new T.Vector3(0,s.baseY,0),s.seatRadius+g.center.length()+g.radius+s.amplitude+.25);
  m.frustumCulled=true;
 }
 const colors=[0xffe1bb,0xe6b07f,0xfff0da,0xb98465];
 for(const {key,mesh} of horseMeshes)if(key==='horse'){
  for(let i=0;i<CAROUSEL_MOTION.count;i++)mesh.setColorAt(i,new T.Color(colors[i%colors.length]));mesh.instanceColor.needsUpdate=true;
 }

 // Continuous golden edge halos, using the same additive ribbon profile as the welcome chest.
 const trimGlow=new T.ShaderMaterial({
  uniforms:{strength:{value:.82},tint:{value:new T.Color(0xffb840)}},
  vertexShader:`
   attribute vec3 tangentDir;attribute vec2 stripUV;varying vec2 vStrip;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.0);
    vec3 t=normalize(mat3(modelViewMatrix)*tangentDir),viewDir=normalize(-p.xyz);
    vec3 across=cross(t,viewDir);if(dot(across,across)<.00001)across=vec3(1.0,0.0,0.0);
    float s=length(modelViewMatrix[0].xyz);
    p.xyz+=normalize(across)*stripUV.x*stripUV.y*s+viewDir*.025*s;
    vStrip=stripUV;gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`
   uniform float strength;uniform vec3 tint;varying vec2 vStrip;
   void main(){float x=abs(vStrip.x),halo=exp(-5.0*x*x)*(1.0-smoothstep(.62,1.0,x)),core=exp(-55.0*x*x);
    gl_FragColor=vec4(mix(tint,vec3(1.0,.90,.64),core*.38),strength*(.58*halo+.27*core));
    #include <colorspace_fragment>
   }`,transparent:true,depthWrite:false,depthTest:true,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false
 });
 function glowRing(r,y,width){const n=compact?64:112;return {closed:true,width,points:Array.from({length:n+1},(_,i)=>{const a=i/n*Math.PI*2;return [r*Math.cos(a),y,r*Math.sin(a)];})};}
 function glowBatch(parent,curves,name){
  const pos=[],dir=[],uv=[],indices=[];
  for(const {points,width,closed=false} of curves){
   const offset=pos.length/3,n=points.length;
   for(let i=0;i<n;i++){
    const p=points[i],a=points[i===0?(closed?n-2:0):i-1],b=points[i===n-1?(closed?1:n-1):i+1];
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],l=Math.hypot(dx,dy,dz)||1;
    for(const side of [-1,1]){pos.push(...p);dir.push(dx/l,dy/l,dz/l);uv.push(side,width);}
    if(i<n-1){const k=offset+i*2;indices.push(k,k+1,k+2,k+1,k+3,k+2);}
   }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('tangentDir',new T.Float32BufferAttribute(dir,3));g.setAttribute('stripUV',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeBoundingSphere();if(g.boundingSphere)g.boundingSphere.radius+=.6;
  const mesh=new T.Mesh(g,trimGlow);mesh.name=name;mesh.receiveShadow=false;mesh.castShadow=false;parent.add(mesh);return mesh;
 }
 glowBatch(root,[glowRing(R+.36,.33,.28)],'Carousel · fixed base golden halo');
 const roofGlows=[glowRing(R+.15,4.46,.43),glowRing(R+.15,4.18,.34)];
 const glowCurves=[glowRing(R+.065,.57,.33),...mastGoldStrips];
 for(const [y,r,h] of columnCaps)glowCurves.push(glowRing(r+.025,y+h*.45,.12));
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4,points=[];
  for(let j=0;j<=16;j++){const r=.28+(R-.28)*j/16;points.push([r*Math.cos(a),carouselCanopyHeight(r,R)+.145,r*Math.sin(a)]);}
  roofGlows.push({points,width:.23});
 }
 glowBatch(ride,glowCurves,'Carousel · rotating deck and mast golden halos');
 glowBatch(roof,roofGlows,'Carousel · raised canopy golden halos');
 // One unshadowed light near the center, scaled with the ride and attenuated by distance.
 const lightScale=spec.scale||1,carouselLight=new T.PointLight(0xffc47b,0,9.8*lightScale,2);
 carouselLight.name='Carousel · warm interior illumination';carouselLight.position.set(0,3.05,0);carouselLight.castShadow=false;root.add(carouselLight);
 // Existing soft glints complement continuous gold trim.
 const sparks=[];for(let i=0;i<(compact?16:32);i++){const a=i*Math.PI*2/(compact?16:32);sparks.push((R+.15)*Math.cos(a),4.32,(R+.15)*Math.sin(a));}
 const sparkGeo=new T.BufferGeometry();sparkGeo.setAttribute('position',new T.Float32BufferAttribute(sparks,3));sparkGeo.computeBoundingSphere();
 const uniforms={night:{value:0},clock:{value:0}};
 const sparkMat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,
  vertexShader:`uniform float night,clock;varying float a;void main(){vec4 p=modelViewMatrix*vec4(position,1.);a=mix(.68,1.0,night)*(.86+.14*sin(clock*1.6+position.x*2.));gl_PointSize=clamp(260./max(1.,-p.z),4.,${compact?'16.':'24.'});gl_Position=projectionMatrix*p;}`,
  fragmentShader:`varying float a;void main(){vec2 p=gl_PointCoord*2.-1.;float r=length(p);float v=exp(-r*r*7.)*(1.-smoothstep(.75,1.,r));gl_FragColor=vec4(1.,.76,.33,v*a);}`});
 const sparkMesh=new T.Points(sparkGeo,sparkMat);sparkMesh.name='Carousel gold glints';roof.add(sparkMesh);
 let last=-Infinity,lastNight=null;
 function update(t,night,force=false,viewer=null){
  if(!Number.isFinite(t))return;
  ride.rotation.y=t*CAROUSEL_MOTION.angularSpeed;
  if(t!==last&&(force||t<last||t-last>=(compact?1/30:1/60)||last===-Infinity)){
   last=t;
   for(let i=0;i<CAROUSEL_MOTION.count;i++){
    const p=carouselHorsePose(t,i);dummy.position.set(p.x,p.y,p.z);dummy.scale.set(1,1,1);dummy.rotation.set(0,p.yaw,0);dummy.updateMatrix();
    for(const {mesh} of horseMeshes)mesh.setMatrixAt(i,dummy.matrix);
   }
   for(const {mesh} of horseMeshes)mesh.instanceMatrix.needsUpdate=true;
  }
  uniforms.clock.value=t;
  const distance=viewer&&Number.isFinite(viewer.x)&&Number.isFinite(viewer.z)?Math.hypot(viewer.x-spec.x,viewer.z-spec.z):0;
  const fade=Math.max(0,Math.min(1,(38*lightScale-distance)/(14*lightScale)));
  trimGlow.uniforms.strength.value=night?1.12:.76;
  carouselLight.intensity=(night?49:15)*lightScale*lightScale*fade;
  if(night!==lastNight){lastNight=night;uniforms.night.value=night?1:0;mats.light.color.setHex(night?0xfff2cb:0xffe3a8);}
 }
 update(0,false);
 return {update,ride,horseMeshes,stats:{staticBatches:baseMeshes.length+frameMeshes.length+roofMeshes.length+5,horseBatches:horseMeshes.length,horses:CAROUSEL_MOTION.count,glints:sparks.length/3,mastGoldStrips:mastGoldStrips.length,lights:1,compact}};
}


/** Stage 4: European stone clock tower. Local device time, all four faces. */
export function europeanClockAngles(date){
 const minutes=date.getMinutes()+date.getSeconds()/60;
 return {hour:-(date.getHours()%12+minutes/60)*Math.PI/6,minute:-minutes*Math.PI/30};
}
export function europeanClockRoofRadius(u){
 u=Math.max(0,Math.min(1,u));
 return .10+2.58*Math.pow(1-u,1.36)+.24*Math.exp(-u*17);
}
export function buildEuropeanClockTower(T,root,{compact=false}={}){
 const seg=compact?32:64,rows=compact?18:32,radial=compact?6:10;
 const std=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.73,...extra});
 const mats={
  stone:std(0xc5b49e),limestone:std(0xe4d3b7),shadow:std(0x877a70),mortar:std(0x9d8b78),
  gold:std(0xd6a14e,{metalness:.45,roughness:.31}),trim:std(0xf3ce87,{metalness:.28,roughness:.35}),
  roof:std(0x34547a,{roughness:.57}),snow:std(0xf1f7ff,{roughness:.9}),
  glass:std(0xffd99a,{emissive:0xffac50,emissiveIntensity:.85,roughness:.43}),
  light:new T.MeshBasicMaterial({color:0xffe4b1,toneMapped:false}),
  dial:std(0xffe6a8,{emissive:0xe6a64a,emissiveIntensity:.4,roughness:.44}),ink:std(0x533722,{roughness:.5})
 };
 const dummy=new T.Object3D(),up=new T.Vector3(0,1,0),bins={};
 function add(k,g,x=0,y=0,z=0,sx=1,sy=1,sz=1,q=null){
  dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.quaternion.identity();if(q)dummy.quaternion.copy(q);dummy.updateMatrix();
  g.applyMatrix4(dummy.matrix);const h=g.index?g.toNonIndexed():g,p=h.getAttribute('position'),n=h.getAttribute('normal'),b=bins[k]||(bins[k]={p:[],n:[]});
  for(let i=0;i<p.count;i++){b.p.push(p.getX(i),p.getY(i),p.getZ(i));b.n.push(n.getX(i),n.getY(i),n.getZ(i));}
  if(h!==g)h.dispose();g.dispose();
 }
 const box=(k,x,y,z,w,h,d,q=null)=>add(k,new T.BoxGeometry(w,h,d),x,y,z,1,1,1,q);
 function cyl(k,x,y,z,r,h,rt=r,n=seg){add(k,new T.CylinderGeometry(rt,r,h,n),x,y,z);}
 function ell(k,x,y,z,a,b,d){add(k,new T.SphereGeometry(1,compact?10:16,compact?6:10),x,y,z,a,b,d);}
 function rod(k,a,b,r,rt=r){const A=new T.Vector3(...a),B=new T.Vector3(...b),v=B.clone().sub(A),len=v.length();if(len<1e-6)return;const q=new T.Quaternion().setFromUnitVectors(up,v.normalize());A.add(B).multiplyScalar(.5);add(k,new T.CylinderGeometry(rt,r,len,radial),A.x,A.y,A.z,1,1,1,q);}
 function torus(k,r,t,x,y,z,q=null){add(k,new T.TorusGeometry(r,t,radial,seg),x,y,z,1,1,1,q);}
 function tube(k,points,r){const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));add(k,new T.TubeGeometry(curve,Math.max(8,points.length*(compact?2:4)),r,radial,false));}
 // Four-sided facade coordinates: each face is authored in local XY, facing +Z.
 function facePoint(i,x,y,z){const a=i*Math.PI/2;return [x*Math.cos(a)+z*Math.sin(a),y,-x*Math.sin(a)+z*Math.cos(a)];}
 function fbox(k,i,x,y,z,w,h,d,roll=0){const p=facePoint(i,x,y,z),q=new T.Quaternion().setFromAxisAngle(up,i*Math.PI/2);if(roll)q.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),roll));box(k,...p,w,h,d,q);}
 function fmesh(k,i,g,x,y,z){add(k,g,...facePoint(i,x,y,z),1,1,1,new T.Quaternion().setFromAxisAngle(up,i*Math.PI/2));}
 function fline(k,i,pts,r){tube(k,pts.map(p=>facePoint(i,...p)),r);}
 // Chamfered base keeps the original 3.1m movement collision footprint.
 cyl('shadow',0,.13,0,3.02,.26,3.02,8);cyl('stone',0,.35,0,2.87,.22,2.70,8);
 box('stone',0,5.28,0,4.02,9.72,4.02);
 for(const [y,w,h] of [[.64,4.35,.24],[.91,4.26,.19],[3.37,4.25,.22],[6.68,4.28,.24],[9.86,4.35,.28]]){
  box('limestone',0,y,0,w,h,w);box('gold',0,y+h*.49,0,w+.04,.05,w+.04);
 }
 // Raised alternating stone courses and continuous slender corner pilasters.
 for(const x of [-1.82,1.82])for(const z of [-1.82,1.82]){
  box('limestone',x,5.31,z,.32,8.5,.32);box('shadow',x,5.29,z,.20,8.38,.20);
  for(const y of [1.10,3.48,6.79,9.68]){box('stone',x,y,z,.46,.20,.46);box('trim',x,y+.13,z,.49,.075,.49);}
 }
 for(let i=0;i<4;i++){
  for(let j=0;j<12;j++){
   const y=1.31+j*.69;
   for(const x of [-1.42,1.42])fbox(j%2?'stone':'limestone',i,x,y,2.045,j%2?.40:.52,.42,.10);
  }
  for(const x of [-1.11,1.11]){fbox('shadow',i,x,5.34,2.09,.10,7.94,.09);fbox('trim',i,x,5.34,2.15,.035,7.94,.035);}
 }
 function archShape(w,h){const r=w/2,s=new T.Shape();s.moveTo(-r,0);s.lineTo(r,0);s.lineTo(r,h-r);s.absarc(0,h-r,r,0,Math.PI,false);s.lineTo(-r,0);s.closePath();return s;}
 function arch(i,y,w,h,z){
  const r=w/2;
  fmesh('shadow',i,new T.ExtrudeGeometry(archShape(w+.27,h+.15),{depth:.10,bevelEnabled:false,curveSegments:compact?8:16}),0,y-.08,z);
  fmesh('glass',i,new T.ExtrudeGeometry(archShape(w,h),{depth:.035,bevelEnabled:false,curveSegments:compact?8:16}),0,y,z+.115);
  const pts=[[-r,y,z+.17],[-r,y+h-r,z+.17]];
  for(let j=1;j<=12;j++){const a=Math.PI*(1-j/12);pts.push([r*Math.cos(a),y+h-r+r*Math.sin(a),z+.17]);}
  pts.push([r,y,z+.17]);fline('trim',i,pts,.055);
  fbox('gold',i,0,y+(h-r)*.5,z+.19,.065,h-r,.055);
  fbox('gold',i,0,y+(h-r)*.63,z+.19,w,.055,.055);
  fbox('limestone',i,0,y-.09,z+.13,w+.28,.14,.26);
  fbox('light',i,0,y-.035,z+.28,w+.10,.022,.028);
 }
 for(let i=0;i<4;i++){arch(i,1.38,.89,1.62,2.025);arch(i,4.02,1.23,2.23,2.025);arch(i,7.10,.94,1.82,2.025);}
 // Projecting clock chamber and upper lantern storey, both with carved cornices.
 box('limestone',0,11.06,0,4.36,2.58,4.36);
 box('stone',0,9.98,0,4.52,.20,4.52);box('trim',0,10.11,0,4.51,.075,4.51);
 box('stone',0,12.40,0,4.63,.24,4.63);box('gold',0,12.53,0,4.68,.09,4.68);
 box('stone',0,13.14,0,3.55,1.28,3.55);
 for(const x of [-1.65,1.65])for(const z of [-1.65,1.65]){box('limestone',x,13.15,z,.27,1.30,.27);box('gold',x,13.75,z,.39,.13,.39);}
 for(let i=0;i<4;i++){
  arch(i,12.62,.72,1.00,1.79);
  for(const x of [-1.88,1.88]){fbox('shadow',i,x,11.22,2.22,.14,2.11,.10);fbox('trim',i,x,11.22,2.30,.045,2.11,.045);}
 }
 // Clock face geometry, twelve engraved Roman labels, fine tick marks and filigree.
 const clockY=11.23,clockZ=2.26,clockR=.93;
 const roman=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'];
 const canvas=document.createElement('canvas');canvas.width=canvas.height=compact?256:512;
 const ctx=canvas.getContext('2d'),S=canvas.width,C=S/2;
 const gr=ctx.createRadialGradient(C,C,S*.06,C,C,S*.49);gr.addColorStop(0,'#fff6db');gr.addColorStop(.75,'#ffe1a0');gr.addColorStop(1,'#d29c52');ctx.fillStyle=gr;ctx.fillRect(0,0,S,S);
 ctx.strokeStyle='#b8833d';ctx.lineWidth=S*.006;ctx.beginPath();ctx.arc(C,C,S*.455,0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.arc(C,C,S*.327,0,Math.PI*2);ctx.stroke();
 ctx.fillStyle='#694526';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold '+Math.round(S*.069)+'px Georgia,serif';
 for(let i=0;i<12;i++){const a=i*Math.PI/6;ctx.fillText(roman[i],C+S*.384*Math.sin(a),C-S*.384*Math.cos(a));}
 ctx.strokeStyle='#805629';for(let i=0;i<60;i++){const a=i*Math.PI/30,r=S*.302,r2=S*(i%5===0?.275:.289);ctx.lineWidth=S*(i%5===0?.004:.002);ctx.beginPath();ctx.moveTo(C+r*Math.sin(a),C-r*Math.cos(a));ctx.lineTo(C+r2*Math.sin(a),C-r2*Math.cos(a));ctx.stroke();}
 const dialTexture=new T.CanvasTexture(canvas);dialTexture.colorSpace=T.SRGBColorSpace;dialTexture.anisotropy=compact?1:4;
 const dialMat=new T.MeshStandardMaterial({map:dialTexture,emissive:0xffc879,emissiveMap:dialTexture,emissiveIntensity:.50,roughness:.46});
 const faceGeo=new T.CircleGeometry(clockR,seg),hands=[],handMat=mats.ink,pinGeo=new T.SphereGeometry(.074,12,8);
 function handGeometry(len,width){const s=new T.Shape();s.moveTo(-width*.45,-.15);s.lineTo(width*.45,-.15);s.lineTo(width*.60,len*.43);s.lineTo(width*.32,len*.79);s.lineTo(0,len);s.lineTo(-width*.32,len*.79);s.lineTo(-width*.60,len*.43);s.closePath();return new T.ExtrudeGeometry(s,{depth:.024,bevelEnabled:false});}
 const hourGeo=handGeometry(.49,.095),minuteGeo=handGeometry(.68,.063);
 for(let i=0;i<4;i++){
  const q=new T.Quaternion().setFromAxisAngle(up,i*Math.PI/2),p=facePoint(i,0,clockY,clockZ);
  fmesh('shadow',i,new T.CircleGeometry(1.11,seg),0,clockY,clockZ-.055);
  torus('gold',1.01,.105,...facePoint(i,0,clockY,clockZ+.03),q);
  torus('light',1.035,.026,...facePoint(i,0,clockY,clockZ+.13),q);
  torus('trim',.95,.035,...facePoint(i,0,clockY,clockZ+.14),q);
  const f=new T.Group();f.position.set(...p);f.rotation.y=i*Math.PI/2;root.add(f);
  const face=new T.Mesh(faceGeo,dialMat);face.position.z=.13;f.add(face);
  const h=new T.Mesh(hourGeo,handMat),m=new T.Mesh(minuteGeo,handMat);h.position.z=.178;m.position.z=.212;f.add(h,m);
  const pin=new T.Mesh(pinGeo,mats.gold);pin.position.z=.25;f.add(pin);hands.push({h,m});
  for(let j=0;j<4;j++){const a=j*Math.PI/2+Math.PI/4,x=1.15*Math.cos(a),y=clockY+1.15*Math.sin(a);fmesh('gold',i,new T.SphereGeometry(.077,10,6),x,y,clockZ+.07);}
 }
 // Swept, rounded-square spire; roof and drifting snow follow the same radial profile.
 const eave=13.84,H=4.73;
 function outline(a){const co=Math.cos(a),si=Math.sin(a);return Math.pow(Math.pow(Math.abs(co),5)+Math.pow(Math.abs(si),5),-1/5);}
 function shell(snow=false){
  const p=[],ix=[];
  for(let j=0;j<=rows;j++)for(let i=0;i<=seg;i++){
   const a=i/seg*Math.PI*2,u=j/rows,edge=.10+.055*Math.sin(a*5+.8)+.035*Math.cos(a*9);
   const v=snow?edge+(1-edge)*u:u;
   const base=europeanClockRoofRadius(v),shape=outline(a);
   const thickness=snow?(.072+.13*Math.exp(-v*8)+.024*Math.sin(a*7+v*6)):0;
   p.push((base+thickness)*shape*Math.cos(a),eave+H*v+(snow?.065+.035*Math.sin(a*8)*(1-v):0),(base+thickness)*shape*Math.sin(a));
  }
  for(let j=0;j<rows;j++)for(let i=0;i<seg;i++){const a=j*(seg+1)+i,b=a+1,d=a+seg+2,k=a+seg+1;ix.push(a,k,b,b,k,d);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();g.computeBoundingSphere();return g;
 }
 add('roof',shell(false));add('snow',shell(true));
 // Thick scalloped eave snow over the cornice, attached to the spire at its lower rim.
 const corniceY=13.82;
 box('stone',0,corniceY-.13,0,4.55,.28,4.55);box('trim',0,corniceY,0,4.67,.09,4.67);
 for(let i=0;i<4;i++){
  const edge=[];for(let j=0;j<=12;j++){const x=-2.31+4.62*j/12;edge.push([x,corniceY+.07+.035*Math.sin(j*1.8+i),2.30]);}
  fline('snow',i,edge,.17);
  fline('light',i,[[-2.19,corniceY-.09,2.36],[0,corniceY-.09,2.36],[2.19,corniceY-.09,2.36]],.023);
 }
 cyl('gold',0,18.58,0,.15,.23,.09,12);ell('trim',0,18.78,0,.16,.18,.16);
 rod('gold',[0,18.88,0],[0,19.12,0],.055,.012);
 const meshes=[];
 for(const [k,b] of Object.entries(bins)){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(b.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));g.computeBoundingSphere();const mesh=new T.Mesh(g,mats[k]);mesh.name='Clock tower · '+k;mesh.receiveShadow=k!=='light';root.add(mesh);meshes.push(mesh);
 }
 let lastSecond=-1,lastNight=null;
 function update(t,night,date=new Date()){
  const second=Math.floor(date.getTime()/1000);
  if(second!==lastSecond){lastSecond=second;const a=europeanClockAngles(date);for(const {h,m} of hands){h.rotation.z=a.hour;m.rotation.z=a.minute;}}
  if(night!==lastNight){lastNight=night;mats.glass.emissiveIntensity=night?1.45:.52;dialMat.emissiveIntensity=night?.78:.25;mats.light.color.setHex(night?0xffe8bb:0xffca87);}
 }
 update(0,false);
 return {update,hands,stats:{faces:4,staticBatches:meshes.length,roofTriangles:seg*rows*4,realLights:0,compact}};
}


/** Stage 5: open winter promenade, festive timber details and a walk-in photo spot. */
export const WINTER_LAND_DECOR=Object.freeze({
 gate:{x:72,z:17,half:3.6},photo:{x:88,z:-44},
 fences:[[46,17,68,17],[76,17,91,17],[45,-83,61,-83],[83,-83,102,-83],[44,-64,44,-43],[104,-67,104,-23]],
 trees:[[57,-58],[86,-64],[95,-31],[47,8],[85,11],[59,-80]],
 gifts:[[67,15.1],[77,15.1],[86,-47],[90,-47]]
});
export function winterLandDecorPlan(){
 const roads=expansionLayout(true).roads;
 const blocks=[{x:72,z:-72,r:10},{...WINTER_LAND.clock,r:4.8},{...WINTER_LAND.carousel,r:7.2*WINTER_LAND.carousel.scale}];
 function clear(x,z,r){
  if(blocks.some(p=>Math.hypot(x-p.x,z-p.z)<r+p.r))return false;
  const w=WINTER_LAND.wheel;if(Math.abs(x-(w.x-1.8))<9+r&&Math.abs(z-w.z)<21+r)return false;
  return !roads.some(p=>Math.abs(x-p.x)<p.w/2+r+.25&&Math.abs(z-p.z)<p.d/2+r+.25);
 }
 const posts=[],rails=[];
 for(const [x1,z1,x2,z2] of WINTER_LAND_DECOR.fences){
  const n=Math.ceil(Math.hypot(x2-x1,z2-z1)/2.2);let previous=null;
  for(let i=0;i<=n;i++){
   const p={x:x1+(x2-x1)*i/n,z:z1+(z2-z1)*i/n};
   if(!clear(p.x,p.z,.48)){previous=null;continue;}
   posts.push(p);
   if(previous&&clear((previous.x+p.x)/2,(previous.z+p.z)/2,1.2))rails.push([previous,p]);
   previous=p;
  }
 }
 return {posts,rails,trees:WINTER_LAND_DECOR.trees.filter(([x,z])=>clear(x,z,1.45)),gifts:WINTER_LAND_DECOR.gifts.filter(([x,z])=>clear(x,z,.55)),clear};
}
export function buildWinterLandDecor(T,{compact=false}={}){
 const root=new T.Group();root.name='Winter Land · festive promenade';const obstacles=[],plan=winterLandDecorPlan();
 const std=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.75,...extra});
 const mats={wood:std(0x986440),dark:std(0x63422d),trim:std(0xddaa67),gold:std(0xd6a04d,{metalness:.35,roughness:.35}),snow:std(0xf2f7ff),red:std(0xb82c3d),pine:std(0x24543d),pine2:std(0x3d7551),stone:std(0xc4b8a8),stone2:std(0xd3c5b3),stone3:std(0xb7b2ad),light:new T.MeshBasicMaterial({color:0xffe0a0,toneMapped:false})};
 const d=new T.Object3D(),up=new T.Vector3(0,1,0),bins={},seg=compact?8:12;
 function add(k,g,x,y,z,sx=1,sy=1,sz=1,q=null){
  d.position.set(x,y,z);d.scale.set(sx,sy,sz);d.quaternion.identity();if(q)d.quaternion.copy(q);d.updateMatrix();
  g.applyMatrix4(d.matrix);const h=g.index?g.toNonIndexed():g,p=h.getAttribute('position'),n=h.getAttribute('normal'),b=bins[k]||(bins[k]={p:[],n:[]});
  for(let i=0;i<p.count;i++){b.p.push(p.getX(i),p.getY(i),p.getZ(i));b.n.push(n.getX(i),n.getY(i),n.getZ(i));}
  if(h!==g)h.dispose();g.dispose();
 }
 const box=(k,x,y,z,w,h,dd,q=null)=>add(k,new T.BoxGeometry(1,1,1),x,y,z,w,h,dd,q);
 const ell=(k,x,y,z,a,b,dd)=>add(k,new T.SphereGeometry(1,seg,compact?6:8),x,y,z,a,b,dd);
 function rod(k,a,b,r){const A=new T.Vector3(...a),B=new T.Vector3(...b),v=B.clone().sub(A),len=v.length();if(len<1e-6)return;const q=new T.Quaternion().setFromUnitVectors(up,v.normalize());A.add(B).multiplyScalar(.5);add(k,new T.CylinderGeometry(r,r,len,seg),A.x,A.y,A.z,1,1,1,q);}
 function tube(k,pts,r){const curve=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)));add(k,new T.TubeGeometry(curve,Math.max(8,pts.length*(compact?2:4)),r,seg,false),0,0,0);}
 function solid(x,z,r,h){obstacles.push({x,z,r,h,cameraSpheres:Array.from({length:Math.max(1,Math.ceil(h/(r*1.5)))},(_,i)=>({x,y:Math.min(h-r*.3,r+i*r*1.5),z,r}))});}
 function bow(x,y,z,s=1){
  // Folded ribbon loops, center knot and two tapered tails.
  for(const sign of [-1,1]){
   const shape=new T.Shape();shape.moveTo(0,0);shape.bezierCurveTo(sign*.20*s,.24*s,sign*.52*s,.34*s,sign*.53*s,.10*s);shape.bezierCurveTo(sign*.49*s,-.16*s,sign*.21*s,-.13*s,0,0);shape.closePath();
   add('red',new T.ExtrudeGeometry(shape,{depth:.065*s,bevelEnabled:true,bevelThickness:.02*s,bevelSize:.02*s,bevelSegments:1,curveSegments:compact?5:9}),x,y,z);
   const tail=new T.Shape();tail.moveTo(sign*.04*s,-.03*s);tail.lineTo(sign*.26*s,-.47*s);tail.lineTo(sign*.14*s,-.40*s);tail.lineTo(sign*.09*s,-.53*s);tail.lineTo(-sign*.065*s,-.055*s);tail.closePath();
   add('red',new T.ExtrudeGeometry(tail,{depth:.035*s,bevelEnabled:false}),x,y,z);
  }
  ell('gold',x,y,z+.055*s,.095*s,.102*s,.065*s);
 }
 function garland(pts,r=.105){tube('pine',pts,r);tube('light',pts.map(([x,y,z])=>[x,y,z+.09]),.022);}
 // Arched entrance: generous clear opening, carved timber posts, raised lettering,
 // continuous golden lights, evergreen garland and soft snow on the crown.
 const {x:gx,z:gz,half}=WINTER_LAND_DECOR.gate;
 for(const s of [-1,1]){
  const x=gx+s*half;box('dark',x,.16,gz,.76,.32,.76);box('wood',x,1.99,gz,.54,3.55,.54);
  for(const y of [.43,3.54]){box('trim',x,y,gz,.69,.17,.69);box('gold',x,y+.10,gz,.71,.04,.71);}
  for(const dx of [-.17,.17])box('trim',x+dx,1.96,gz+.29,.035,3.0,.05);
  ell('snow',x,3.74,gz,.40,.14,.40);bow(x,3.04,gz+.37,.82);
  rod('light',[x-.20,.54,gz+.32],[x-.20,3.45,gz+.32],.025);
  rod('light',[x+.20,.54,gz+.32],[x+.20,3.45,gz+.32],.025);
  solid(x,gz,.43,3.8);
 }
 const arch=[],snowArch=[],litArch=[],gar=[];
 for(let i=0;i<=24;i++){const u=i/24,x=gx+(u*2-1)*half,y=3.70+1.13*Math.sin(Math.PI*u);arch.push([x,y,gz]);snowArch.push([x,y+.19,gz]);litArch.push([x,y,gz+.19]);gar.push([x,y-.12-.065*Math.sin(i*.7),gz+.26]);}
 tube('wood',arch,.20);tube('snow',snowArch,.12);tube('gold',arch.map(([x,y,z])=>[x,y-.13,z+.11]),.045);tube('light',litArch,.037);garland(gar,.083);bow(gx,4.84,gz+.38,1.05);
 // Small sign sits above the arch, leaving the passage unobstructed.
 box('dark',gx,5.26,gz,4.7,.60,.19);box('gold',gx,5.26,gz+.11,4.58,.54,.035);
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=96;const ctx=canvas.getContext('2d');
 ctx.fillStyle='#68432c';ctx.fillRect(0,0,512,96);ctx.strokeStyle='#f5ce83';ctx.lineWidth=5;ctx.strokeRect(6,6,500,84);ctx.font='bold 42px Georgia,serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#ffedbc';ctx.fillText('WITH LAND',256,50);
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;const sign=new T.Mesh(new T.PlaneGeometry(4.5,.53),new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}));sign.position.set(gx,5.26,gz+.14);root.add(sign);

 // Reuse the welcome-chest additive ribbon shader already used by carousel trim.
 const gateGlow=new T.ShaderMaterial({
  uniforms:{strength:{value:.65},tint:{value:new T.Color(0xffb840)}},
  vertexShader:`
   attribute vec3 tangentDir;attribute vec2 stripUV;varying vec2 vStrip;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.0);
    vec3 t=normalize(mat3(modelViewMatrix)*tangentDir),viewDir=normalize(-p.xyz);
    vec3 across=cross(t,viewDir);if(dot(across,across)<.00001)across=vec3(1.0,0.0,0.0);
    float s=length(modelViewMatrix[0].xyz);
    p.xyz+=normalize(across)*stripUV.x*stripUV.y*s+viewDir*.025*s;
    vStrip=stripUV;gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`
   uniform float strength;uniform vec3 tint;varying vec2 vStrip;
   void main(){float x=abs(vStrip.x),halo=exp(-5.0*x*x)*(1.0-smoothstep(.62,1.0,x)),core=exp(-55.0*x*x);
    gl_FragColor=vec4(mix(tint,vec3(1.0,.90,.64),core*.38),strength*(.58*halo+.27*core));
    #include <colorspace_fragment>
   }`,transparent:true,depthWrite:false,depthTest:true,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false
 });
 function gateGlowBatch(parent,curves,name){
  const pos=[],dir=[],uv=[],indices=[];
  for(const {points,width,closed=false} of curves){
   const offset=pos.length/3,n=points.length;
   for(let i=0;i<n;i++){
    const p=points[i],a=points[i===0?(closed?n-2:0):i-1],b=points[i===n-1?(closed?1:n-1):i+1];
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],l=Math.hypot(dx,dy,dz)||1;
    for(const side of [-1,1]){pos.push(...p);dir.push(dx/l,dy/l,dz/l);uv.push(side,width);}
    if(i<n-1){const k=offset+i*2;indices.push(k,k+1,k+2,k+1,k+3,k+2);}
   }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('tangentDir',new T.Float32BufferAttribute(dir,3));g.setAttribute('stripUV',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeBoundingSphere();if(g.boundingSphere)g.boundingSphere.radius+=.6;
  const mesh=new T.Mesh(g,gateGlow);mesh.name=name;mesh.receiveShadow=false;mesh.castShadow=false;parent.add(mesh);return mesh;
 }

 const gateCurves=[];
 for(const side of [-1,1]){
  for(const dx of [-.20,.20])gateCurves.push({points:[[gx+side*half+dx,.54,gz+.32],[gx+side*half+dx,3.45,gz+.32]],width:.15});
 }
 gateCurves.push({points:litArch,width:.23},{points:gar.map(([x,y,z])=>[x,y,z+.09]),width:.16});
 for(const y of [5.015,5.505])gateCurves.push({points:[[gx-2.22,y,gz+.17],[gx+2.22,y,gz+.17]],width:.14});
 for(const x of [gx-2.22,gx+2.22])gateCurves.push({points:[[x,5.015,gz+.17],[x,5.505,gz+.17]],width:.14});
 gateGlowBatch(root,gateCurves,'WITH LAND · golden entrance light ribbons');
 // Decorative paving laid only inside the existing roads, with a flat photo spur.
 // Grid-cell union prevents overlapping meshes at intersections and leaves all paths unchanged.
 const roads=expansionLayout(true).roads.filter(p=>p.x+p.w/2>43&&p.z-p.d/2<19&&p.z+p.d/2>-88);
 const cells=new Set(),step=.95;
 function paveRect(x,z,w,h){for(let i=Math.ceil((x-w/2+.48)/step);i<=Math.floor((x+w/2-.48)/step);i++)for(let j=Math.ceil((z-h/2+.48)/step);j<=Math.floor((z+h/2-.48)/step);j++){const xx=i*step,zz=j*step;if(xx<43||xx>93||zz< -67||zz>18)continue;if(Math.hypot(xx-WINTER_LAND.clock.x,zz-WINTER_LAND.clock.z)<4.1||Math.hypot(xx-WINTER_LAND.carousel.x,zz-WINTER_LAND.carousel.z)<6.6)continue;cells.add(i+','+j);}}
 for(const p of roads)paveRect(p.x,p.z,p.w,p.d);
 paveRect(80,-44,17,3.8);paveRect(88,-44,6,6);
 const walkableSurfaces=[];
 for(const s of cells){const [i,j]=s.split(',').map(Number),h=((i*17+j*31)%3+3)%3,x=i*step,z=j*step,w=.914,mid=.029,thickness=.020;box(['stone','stone2','stone3'][h],x,mid,z,w,thickness,w);walkableSurfaces.push({x,z,w,d:w,y:mid+thickness/2});}
 // Open stretches of low timber fencing. Collision samples cover rails, not roads.
 for(const p of plan.posts){box('wood',p.x,.61,p.z,.26,1.22,.26);box('trim',p.x,1.19,p.z,.35,.15,.35);ell('snow',p.x,1.31,p.z,.22,.095,.22);solid(p.x,p.z,.22,1.4);}
 for(const [a,b] of plan.rails){
  for(const y of [.38,.83])rod('wood',[a.x,y,a.z],[b.x,y,b.z],.075);
  rod('snow',[a.x,.92,a.z],[b.x,.92,b.z],.047);
  rod('light',[a.x,.77,a.z],[b.x,.77,b.z],.020);
  const n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.38);for(let i=1;i<n;i++)solid(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n,.19,1.0);
 }
 // Small decorated snow-covered conifers placed away from the paths.
 for(const [x,z] of plan.trees){
  box('wood',x,.4,z,.24,.8,.24);
  for(let j=0;j<4;j++){
   const rr=1.05-j*.22,y=.8+j*.59,h=1.10;
   add(j%2?'pine2':'pine',new T.ConeGeometry(rr,h,compact?10:16),x,y,z);
   add('snow',new T.ConeGeometry(rr*.79,h*.80,compact?10:16),x,y+.18,z);
   const pts=[];for(let k=0;k<=16;k++){const a=k*Math.PI/8;pts.push([x+rr*.76*Math.cos(a),y-.24+.045*Math.sin(a*3),z+rr*.76*Math.sin(a)]);}tube('light',pts,.018);
  }
  ell('gold',x,3.10,z,.12,.19,.12);solid(x,z,.88,3.3);
 }
 for(const [x,z] of plan.gifts){box('red',x,.28,z,.57,.56,.52);box('gold',x,.29,z,.10,.59,.55);box('gold',x,.29,z,.60,.59,.09);bow(x,.57,z+.06,.42);solid(x,z,.38,.65);}
 // Walk-in photo zone: a gold star frame with open middle, no new building.
 const {x:px,z:pz}=WINTER_LAND_DECOR.photo;
 const plinth=new T.Mesh(new T.CircleGeometry(2.8,compact?32:64),mats.stone2);plinth.rotation.x=-Math.PI/2;plinth.position.set(px,.048,pz);root.add(plinth);walkableSurfaces.push({x:px,z:pz,r:plinth.geometry.parameters.radius,y:plinth.position.y});
 const star=[];for(let i=0;i<=10;i++){const a=Math.PI/2-i*Math.PI/5,r=i%2?1.25:2.25;star.push([px+r*Math.cos(a),2.58+r*Math.sin(a),pz-1.75]);}
 tube('gold',star,.10);tube('light',star.map(([x,y,z])=>[x,y,z+.12]),.036);
 for(const s of [-1,1]){const x=px+s*1.95;box('wood',x,.18,pz-1.75,.55,.36,.55);rod('gold',[x,.28,pz-1.75],[px+s*2.25*Math.sin(Math.PI/5),2.58-2.25*Math.cos(Math.PI/5),pz-1.75],.09);solid(x,pz-1.75,.34,1.4);}
 bow(px,4.78,pz-1.57,.63);
 // Low boundary ring on the snow, with an open walkable photo surface.
 const ring=[];for(let i=0;i<=48;i++){const a=i*Math.PI/24;ring.push([px+2.67*Math.cos(a),.065,pz+2.67*Math.sin(a)]);}tube('light',ring,.023);
 // The frame itself is a thin decoration, block its back plane with a row of
 // small collision samples while keeping the front of the photo spot fully open.
 for(let x=px-1.6;x<=px+1.61;x+=.4)solid(x,pz-1.75,.19,4.8);
 const meshes=[];for(const [k,b] of Object.entries(bins)){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(b.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));g.computeBoundingSphere();
  const m=new T.Mesh(g,mats[k]);m.name='Winter decor · '+k;m.receiveShadow=k!=='light';root.add(m);meshes.push(m);
 }
 let prev=null;function update(t,night){if(night!==prev){prev=night;mats.light.color.setHex(night?0xffe7ae:0xe5b777);gateGlow.uniforms.strength.value=night?1.0:.65;}}
 update(0,false);return {root,obstacles,walkableSurfaces,update,stats:{batches:meshes.length+3,pavers:cells.size,posts:plan.posts.length,rails:plan.rails.length,trees:plan.trees.length,gifts:plan.gifts.length,lights:0,compact}};
}

/** Ride clocks are shared by models and riders. Docking never reverses a ride. */
export function createWinterRideController(){
 const TAU=Math.PI*2,mod=(x,n)=>((x%n)+n)%n;
 const stairs=ferrisStairRoute(WINTER_LAND.wheel);
 const specs={
  wheel:{id:'wheel',name:'대관람차',entry:stairs.entry,exit:stairs.exit,stairs,count:12,seatOffsets:WINTER_LAND.wheel.cabinSeatOffsets,period:WINTER_LAND.wheel.seconds},
  carousel:{id:'carousel',name:'회전목마',entry:{x:WINTER_LAND.carousel.x,z:WINTER_LAND.carousel.z+8*WINTER_LAND.carousel.scale},count:CAROUSEL_MOTION.count,period:TAU/Math.abs(CAROUSEL_MOTION.angularSpeed)}
 };
 const state={wheel:{time:0,target:null,index:null,occupied:false},carousel:{time:0,target:null,index:null,occupied:false}};
 let last=null;
 function dockTime(id,index){
  const s=specs[id],p=state[id],phase=id==='wheel'?mod(index/s.count+.25,1):mod(.25-index/s.count,1);
  return p.time+mod(phase*s.period-p.time,s.period);
 }
 function requestDock(id,index=null){
  const s=specs[id],p=state[id];if(!s)return false;
  if(index!==null&&(!Number.isInteger(index)||index<0||index>=s.count))return false;
  let best=Infinity,selected=index;
  for(let i=0;i<s.count;i++){if(index!==null&&i!==index)continue;let next=dockTime(id,i);if(next-p.time>s.period-1e-7)next=p.time;if(next<best){best=next;selected=i;}}
  if(best-p.time<1e-7)best=p.time;
  p.target=best;p.index=selected;return true;
 }
 function advance(t){if(!Number.isFinite(t))return;const dt=last===null?0:Math.max(0,Math.min(.1,t-last));last=t;
  for(const p of Object.values(state))p.time=p.target===null?p.time+dt:p.target-p.time<=dt+1e-7?p.target:p.time+dt;
 }
 function sample(id,index){
  const p=state[id];if(id==='wheel'){
   const w=WINTER_LAND.wheel,q=ferrisWheelPose(w,p.time,index);
   return {x:w.x-w.cabinOffset+.53,y:q.y+w.seatY,z:w.z+q.x,heading:-Math.PI/2,scale:1,eye:{x:w.x-w.cabinOffset+.12,y:q.y+w.eyeY,z:w.z+q.x}};
  }
  const ca=WINTER_LAND.carousel,q=carouselHorsePose(p.time,index),a=q.rotation;
  const s=ca.scale;return {x:ca.x+s*(q.x*Math.cos(a)+q.z*Math.sin(a)),y:s*(q.y+.36),z:ca.z+s*(-q.x*Math.sin(a)+q.z*Math.cos(a)),heading:q.yaw+a+Math.PI/2,scale:1};
 }
 function groupSeat(id,index,member){
  if(id!=='carousel'||!Number.isInteger(index)||index<0||index>=specs.carousel.count||!Number.isInteger(member)||member<0||member>4)return null;
  const offsets=[0,1,-1,2,-2],seatIndex=mod(index+offsets[member],specs.carousel.count);
  return {...sample(id,seatIndex),seatIndex};
 }
 return {specs,advance,time:id=>state[id].time,index:id=>state[id].index,requestDock,groupSeat,
  docked:id=>state[id].target!==null&&Math.abs(state[id].time-state[id].target)<1e-7,
  cabinView(index,yaw,pitch,distance){return winterCabinView(sample('wheel',index),yaw,pitch,distance);},
  release(id){state[id].target=null;},setOccupied(id,v){if(state[id])state[id].occupied=!!v;},occupied:id=>!!state[id]?.occupied,sample};
}

/** Single batched ground glow and one star sprite batch. No additional scene lights. */
export function buildWinterLandNight(T,{compact=false}={}){
 const root=new T.Group();root.name='Winter Land golden night ambience';
 const w=WINTER_LAND.wheel,cl=WINTER_LAND.clock,ca=WINTER_LAND.carousel;
 const spots=[[cl.x,cl.z,5.5,.72],[ca.x,ca.z,7.3*ca.scale,.65],[w.x,w.z,7,.65],
  [w.x-3,w.z-10,5,.55],[w.x-3,w.z+10,5,.55],[WINTER_LAND_DECOR.gate.x,WINTER_LAND_DECOR.gate.z,4.2,.66],[88,-44,4.4,.65],[72,-65,4.2,.5],
  [72,-36,3.8,.4],[72,-49,3.8,.42],[63,-18,3.4,.42],[81,-18,3.4,.42],[54,0,4.2,.36],[86,0,4.5,.5]];
 const p=[],uv=[],power=[];
 for(const [x,z,r,v] of spots){
  for(const [a,b] of [[-1,-1],[-1,1],[1,-1],[1,-1],[-1,1],[1,1]]){
   p.push(x+a*r,.061,z+b*r);uv.push(a,b);power.push(v);
  }
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('glowUV',new T.Float32BufferAttribute(uv,2));geo.setAttribute('power',new T.Float32BufferAttribute(power,1));geo.computeBoundingSphere();
 const uniforms={night:{value:0}};
 const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,depthTest:true,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false,
 vertexShader:`attribute vec2 glowUV;attribute float power;varying vec2 vUV;varying float vPower;void main(){vUV=glowUV;vPower=power;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform float night;varying vec2 vUV;varying float vPower;void main(){float r=length(vUV);float a=exp(-r*r*3.5)*(1.-smoothstep(.68,1.,r))*night*vPower*.24;gl_FragColor=vec4(1.,.64,.24,a);}`});
 const ground=new T.Mesh(geo,mat);ground.name='Soft golden snow illumination';ground.renderOrder=2;root.add(ground);
 const stars=[],sizes=[],phases=[];
 for(let i=0;i<(compact?12:24);i++){
  const a=i*2.399963,r=5+(i%5)*4;
  stars.push(72+Math.cos(a)*r,6+(i%7)*1.65,-21+Math.sin(a)*r);sizes.push(.65+(i%4)*.24);phases.push(i*.83);
 }
 const sg=new T.BufferGeometry();sg.setAttribute('position',new T.Float32BufferAttribute(stars,3));sg.setAttribute('sparkSize',new T.Float32BufferAttribute(sizes,1));sg.setAttribute('phase',new T.Float32BufferAttribute(phases,1));sg.computeBoundingSphere();
 const su={night:uniforms.night,clock:{value:0}};
 const sm=new T.ShaderMaterial({uniforms:su,transparent:true,depthWrite:false,depthTest:true,blending:T.AdditiveBlending,toneMapped:false,
 vertexShader:`attribute float sparkSize,phase;uniform float night,clock;varying float v;void main(){vec3 p=position;p.y+=.14*sin(clock*.6+phase);vec4 mv=modelViewMatrix*vec4(p,1.);float d=max(1.,-mv.z);v=night*(.58+.42*sin(clock*1.7+phase))*(1.-smoothstep(75.,135.,d));gl_PointSize=clamp(260.*sparkSize/d,2.,${compact?'18.':'28.'});gl_Position=projectionMatrix*mv;}`,
 fragmentShader:`varying float v;void main(){vec2 p=gl_PointCoord*2.-1.;float r=length(p);float a=(exp(-r*r*10.)*.35+exp(-r*r*70.)+.55*(exp(-abs(p.x)*25.-abs(p.y)*4.)+exp(-abs(p.y)*25.-abs(p.x)*4.)))*(1.-smoothstep(.75,1.,r))*v;gl_FragColor=vec4(1.,.85,.48,a);}`});
 const points=new T.Points(sg,sm);points.name='Floating golden star glints';root.add(points);
 let previous=null;function update(t,night,pos){if(previous!==night){previous=night;uniforms.night.value=night?1:0;root.visible=!!night;}if(night){su.clock.value=t;if(pos)root.visible=Math.hypot(pos.x-72,pos.z+21)<250;}}
 update(0,false);return {root,update,stats:{groundPools:spots.length,stars:sizes.length,realLights:0,batches:2}};
}
/** Distance attenuation is bounded and reaches silence outside the audible radius. */
export function winterLandAudioGain(distance,radius,max){
 const u=Math.max(0,Math.min(1,1-distance/radius));return max*u*u*(3-2*u);
}
// Original short winter waltz, synthesized locally. No external or copyrighted recordings.
export const WINTER_LAND_MELODY=Object.freeze([72,76,79,81,79,76,74,77,81,84,81,77,76,79,83,84,83,79,77,76,74,72,74,76,69,72,76,79,76,72,71,74,77,76,74,71]);
export function createWinterLandAudio(){
 let ctx=null,master=null,music=null,bell=null,enabled=false,disposed=false,lastTick=-Infinity,next=0,note=0,lastHour=null,bellNext=0,bellRemaining=0,activation=0;
 const active=new Set(),cl=WINTER_LAND.clock,ca=WINTER_LAND.carousel;
 const hourKey=d=>[d.getFullYear(),d.getMonth(),d.getDate(),d.getHours(),d.getTimezoneOffset()].join(':');
 function stopVoices(){for(const o of active){try{o.stop();}catch{}}active.clear();}
 function tone(midi,time,duration,level,bus,partials=[1,2.01]){
  if(!ctx||!bus||active.size>24)return;
  for(let i=0;i<partials.length;i++){
   const o=ctx.createOscillator(),g=ctx.createGain();o.type='sine';o.frequency.value=440*2**((midi-69)/12)*partials[i];
   g.gain.setValueAtTime(.0001,time);g.gain.exponentialRampToValueAtTime(Math.max(.0002,level/(i+1)**1.7),time+.012);g.gain.exponentialRampToValueAtTime(.0001,time+duration);
   o.connect(g);g.connect(bus);active.add(o);o.onended=()=>{active.delete(o);o.disconnect();g.disconnect();};o.start(time);o.stop(time+duration+.03);
  }
 }
 async function setEnabled(on){
  if(disposed)return false;
  const token=++activation;
  if(!on){enabled=false;bellRemaining=0;stopVoices();if(master&&ctx)master.gain.setTargetAtTime(0,ctx.currentTime,.05);return false;}
  try{
   if(!ctx){const A=globalThis.AudioContext||globalThis.webkitAudioContext;if(!A)return false;ctx=new A();master=ctx.createGain();music=ctx.createGain();bell=ctx.createGain();master.gain.value=0;music.gain.value=0;bell.gain.value=0;music.connect(master);bell.connect(master);master.connect(ctx.destination);}
   await ctx.resume();if(disposed||token!==activation||ctx.state!=='running')return false;enabled=true;master.gain.setTargetAtTime(.72,ctx.currentTime,.08);next=ctx.currentTime+.06;lastTick=-Infinity;lastHour=hourKey(new Date());return true;
  }catch{return false;}
 }
 function update(t,pos,date=new Date()){
  if(!enabled||disposed||!ctx||ctx.state!=='running'||!pos||t-lastTick<.12)return;lastTick=t;
  const now=ctx.currentTime,dist=(p,h)=>Math.hypot(pos.x-p.x,pos.z-p.z,(pos.y||0)-h);
  const mg=winterLandAudioGain(dist(ca,2),48,.30),bg=winterLandAudioGain(dist(cl,12),88,.42);
  music.gain.setTargetAtTime(mg,now,.16);bell.gain.setTargetAtTime(bg,now,.18);
  if(next<now-.3)next=now+.04;
  // Only schedule near-future notes; when distant, no oscillator allocation.
  if(mg>.002){let count=0;while(next<now+.22&&count++<3){
    const n=WINTER_LAND_MELODY[note%WINTER_LAND_MELODY.length];tone(n,next,.76,.16,music,[1,2.02,3.01]);
    if(note%3===0)tone(n-12,next,.90,.07,music,[1]);note++;next+=.34;
   }}else next=now+.08;
  const hour=hourKey(date);
  if(lastHour!==null&&hour!==lastHour&&date.getMinutes()===0&&bg>.002){
   bellRemaining=date.getHours()%12||12;bellNext=now+.05;
  }lastHour=hour;
  if(bellRemaining&&bellNext<now+.22){if(bg>.002)tone(48,Math.max(now+.015,bellNext),1.25,.15,bell,[1,2.01,2.76,4.08]);bellRemaining--;bellNext=Math.max(now,bellNext)+1.4;}
 }
 function pause(){if(!ctx)return;bellRemaining=0;stopVoices();if(master)master.gain.setTargetAtTime(0,ctx.currentTime,.03);ctx.suspend().catch(()=>{});}
 async function resume(){if(enabled&&!disposed){try{await ctx.resume();if(enabled&&!disposed){master.gain.setTargetAtTime(.72,ctx.currentTime,.08);next=ctx.currentTime+.05;lastHour=hourKey(new Date());lastTick=-Infinity;}}catch{}}}
 function dispose(){disposed=true;enabled=false;activation++;bellRemaining=0;stopVoices();ctx?.close().catch(()=>{});}
 return {update,setEnabled,pause,resume,dispose,get enabled(){return enabled;}};
}

/** Close third-person cabin orbit, kept in the open front half of the gondola. */
export function winterCabinView(p,yaw,pitch,distance){
 const cx=p.x-.53,cz=p.z;
 // Keep a stable viewpoint inside the cabin, away from the passenger.
 const r=1.32+Math.max(0,Math.min(1,(distance-.25)/.60))*.14;
 const x=cx-r,y=p.y+1.77,z=cz+.22;
 // Drag controls direction independently of eye position: all 360 degrees are available.
 const cp=Math.cos(pitch),dx=-Math.sin(yaw)*cp,dy=-Math.sin(pitch),dz=-Math.cos(yaw)*cp;
 return {x,y,z,target:{x:x+8*dx,y:y+8*dy,z:z+8*dz}};
}

/** Shared replaceable attendant kiosk for all three attractions. */
export function buildBoardingKiosk(T,{label,rideId,x,z,yaw=0}){
 const root=new T.Group();root.name=rideId+' · boarding kiosk';root.position.set(x,0,z);root.rotation.y=yaw;
 const wood=new T.MeshStandardMaterial({color:0x8e5a3c,roughness:.72}),gold=new T.MeshStandardMaterial({color:0xd6ad62,metalness:.35,roughness:.4}),stone=new T.MeshStandardMaterial({color:0xb5a38b}),blue=new T.MeshStandardMaterial({color:0x304c76}),lamp=new T.MeshBasicMaterial({color:0xffdf97,toneMapped:false});
 const box=new T.BoxGeometry(1,1,1),targets=[];
 function block(m,x,y,z,w,h,d){const o=new T.Mesh(box,m);o.position.set(x,y,z);o.scale.set(w,h,d);root.add(o);return o;}
 function sign(label,y,z,w,h){const c=document.createElement('canvas');c.width=512;c.height=192;const ctx=c.getContext('2d');ctx.fillStyle='#263d50';ctx.fillRect(0,0,512,192);ctx.strokeStyle='#f0ca81';ctx.lineWidth=10;ctx.strokeRect(8,8,496,176);ctx.font='bold 65px sans-serif';ctx.fillStyle='#fff0c7';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(label,256,98);const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;const o=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}));o.position.set(0,y,z);root.add(o);return o;}
 block(stone,0,.12,0,1.05,.24,.90);const body=block(wood,0,1.04,0,.94,1.65,.68);
 block(gold,0,1.87,0,1.06,.14,.77);const screen=sign(label,1.48,.37,.84,.36);const header=sign(label,2.12,.08,1.6,.60);
 block(blue,0,1.03,.36,.66,.30,.065);const light=new T.Mesh(new T.SphereGeometry(.075,10,8),lamp);light.position.set(0,1.04,.42);root.add(light);
 for(const o of [body,screen,header]){o.userData.parkRideId=rideId;targets.push(o);}
 return {root,targets,obstacles:[{x,z,r:.58,h:2.45,cameraSpheres:[{x,y:1.0,z,r:.58}]}]};
}
export function buildBoardingCord(T,{x,z,yaw=0}){
 const root=new T.Group();root.name='Velvet boarding queue';root.position.set(x,0,z);root.rotation.y=yaw;
 const gold=new T.MeshStandardMaterial({color:0xd6ad62,metalness:.4,roughness:.35}),wood=new T.MeshStandardMaterial({color:0x805333}),red=new T.MeshStandardMaterial({color:0xa82e3d,roughness:.8}),obstacles=[];
 function mesh(g,m,y,z){const o=new T.Mesh(g,m);o.position.set(0,y,z);root.add(o);return o;}
 function solid(localZ,r,h){const px=x+Math.sin(yaw)*localZ,pz=z+Math.cos(yaw)*localZ;obstacles.push({x:px,z:pz,r,h,cameraSpheres:[{x:px,y:h*.5,z:pz,r}]});}
 for(const k of [-1.48,1.48]){mesh(new T.CylinderGeometry(.28,.28,.16,16),gold,.08,k);mesh(new T.CylinderGeometry(.105,.105,1.35,12),wood,.72,k);mesh(new T.SphereGeometry(.15,12,8),gold,1.42,k);solid(k,.23,1.58);}
 for(let k=-1.15;k<=1.16;k+=.38)solid(k,.19,1.32);
 const cord=new T.Group();root.add(cord);const points=[new T.Vector3(0,1.27,-1.48),new T.Vector3(0,1.05,0),new T.Vector3(0,1.27,1.48)];cord.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),20,.065,8,false),red));
 let value=0,last=null;
 function update(t,open){const dt=last===null?0:Math.max(0,Math.min(.1,t-last));last=t;value+=((open?1:0)-value)*(1-Math.exp(-dt*12));const f=Math.max(.015,1-value);cord.scale.z=f;cord.position.z=-1.48*(1-f);cord.visible=f>.025;}
 return {root,obstacles,update};
}
