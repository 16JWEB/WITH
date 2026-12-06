// One welcome gift in each device-local world namespace.
export const CHRISTMAS_GIFT_PARTS=Object.freeze(['santa-hat','winter-scarf']);
export const GIFT_SPEC=Object.freeze({x:0,z:17.3,radius:3.1,label:Object.freeze({x:0,y:2.45,z:17.3})});
export function giftKey(admin){return admin?'WITH.admin.world.christmas-gift.v1':'WITH.world.christmas-gift.v1';}
export function createChristmasGiftStore({storage,admin=false,legacy=false,canAccess=()=>true}){
 const key=giftKey(admin),valid=v=>['pending','legacy','claimed'].includes(v);let state='pending',ready=false;
 try{if(canAccess()){const st=storage(),old=st.getItem(key);if(old===null){state=legacy?'legacy':'pending';st.setItem(key,state);ready=true;}else if(valid(old)){state=old;ready=true;}}}catch{}
 function read(){try{if(!canAccess())return false;const v=storage().getItem(key);if(valid(v)){state=v;ready=true;return true;}}catch{}return false;}
 function claim(){if(!read())return {ok:false,code:'storage'};if(state==='claimed')return {ok:true,duplicate:true};const wasLegacy=state==='legacy';try{storage().setItem(key,'claimed');state='claimed';return {ok:true,duplicate:false,legacy:wasLegacy};}catch{return {ok:false,code:'storage'};}}
 return {key,read,claim,get ready(){return ready;},get owned(){return ready&&state!=='pending';},get opened(){return ready&&state==='claimed';}};
}
export function nearChristmasGift(p){return !!p&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&Math.hypot(p.x-GIFT_SPEC.x,p.z-GIFT_SPEC.z)<=GIFT_SPEC.radius;}
// Small procedural maps, shared across the panel faces. No remote texture dependencies.
function giftPanelMap(T,compact,lining=false){
 const c=document.createElement('canvas'),n=compact?128:256;c.width=c.height=n;const ctx=c.getContext('2d');if(!ctx)return null;
 ctx.scale(n/256,n/256);
 const g=ctx.createLinearGradient(0,0,256,256);g.addColorStop(0,lining?'#315c77':'#37628d');g.addColorStop(.45,lining?'#172f4a':'#203d67');g.addColorStop(1,lining?'#142b41':'#142c50');ctx.fillStyle=g;ctx.fillRect(0,0,256,256);
 let seed=83;for(let i=0;i<1800;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const x=seed%256;seed=(Math.imul(seed,1664525)+1013904223)>>>0;const y=seed%256;ctx.fillStyle=i%2?'rgba(255,244,213,.055)':'rgba(0,0,0,.07)';ctx.fillRect(x,y,1,1);}
 ctx.lineWidth=1;ctx.strokeStyle='rgba(230,199,140,.13)';
 for(let x=-128;x<384;x+=24){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+256,256);ctx.stroke();ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x-256,256);ctx.stroke();}
 ctx.strokeStyle='#bf9655';ctx.lineWidth=2;ctx.strokeRect(9,9,238,238);ctx.strokeStyle='#e3c791';ctx.lineWidth=.8;ctx.strokeRect(15,15,226,226);
 // Stylized hand-engraved corner scrollwork and small stars.
 for(const [x,y,rot] of [[20,20,0],[236,20,Math.PI/2],[236,236,Math.PI],[20,236,-Math.PI/2]]){
  ctx.save();ctx.translate(x,y);ctx.rotate(rot);ctx.strokeStyle='#d3af70';ctx.lineWidth=1.8;ctx.beginPath();ctx.moveTo(0,44);ctx.bezierCurveTo(22,43,39,23,44,0);ctx.moveTo(0,29);ctx.bezierCurveTo(21,30,30,15,29,0);ctx.moveTo(5,5);ctx.bezierCurveTo(35,1,35,36,13,28);ctx.stroke();ctx.restore();
 }
 for(const [x,y] of [[64,64],[192,64],[64,192],[192,192],[128,128]]){
  ctx.fillStyle='rgba(228,201,145,.58)';ctx.beginPath();ctx.moveTo(x,y-5);ctx.lineTo(x+2,y-2);ctx.lineTo(x+5,y);ctx.lineTo(x+2,y+2);ctx.lineTo(x,y+5);ctx.lineTo(x-2,y+2);ctx.lineTo(x-5,y);ctx.lineTo(x-2,y-2);ctx.closePath();ctx.fill();
 }
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=compact?2:4;return map;
}
function giftGlowMap(T){
 const n=64,data=new Uint8Array(n*n*4);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const r=Math.hypot((x+.5-n/2)/(n/2),(y+.5-n/2)/(n/2)),i=(y*n+x)*4;data[i]=255;data[i+1]=215;data[i+2]=126;data[i+3]=Math.round(255*Math.max(0,1-r)**2);}
 const map=new T.DataTexture(data,n,n,T.RGBAFormat);map.needsUpdate=true;return map;
}
// The same camera-facing, additive light ribbon profile as the Christmas tree tinsel.
// Batch all body strips and all moving lid strips separately; no additional point lights.
function giftGoldRibbon(T,parent,material,curves){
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
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('tangentDir',new T.Float32BufferAttribute(dir,3));g.setAttribute('stripUV',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeBoundingSphere();if(g.boundingSphere)g.boundingSphere.radius+=.25;
 const mesh=new T.Mesh(g,material);mesh.name='Chest · continuous gold trim glow';mesh.receiveShadow=false;mesh.castShadow=false;parent.add(mesh);return mesh;
}
function giftGoldLoop(x0,x1,z0,z1,y,width){
 // Closed rectangular trim with tiny rounded corners to prevent seams.
 const r=.025,points=[];
 for(const [x,z,start] of [[x1-r,z1-r,0],[x0+r,z1-r,Math.PI/2],[x0+r,z0+r,Math.PI],[x1-r,z0+r,Math.PI*1.5]]){
  for(let i=0;i<=4;i++){const a=start+i*Math.PI/8;points.push([x+r*Math.cos(a),y,z+r*Math.sin(a)]);}
 }
 points.push(points[0]);return {points,width,closed:true};
}
export function buildChristmasGift(T,{compact=false,opened=false}={}){
 const root=new T.Group();root.name='WITH · 별빛 환영 선물상자';root.position.set(GIFT_SPEC.x,.045,GIFT_SPEC.z);
 const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.54,...extra});
 const blue=mat(0x203f67,{roughness:.42,metalness:.08}),ice=mat(0x8fc9de,{roughness:.29,metalness:.22}),gold=mat(0xe5b864,{metalness:.58,roughness:.30,emissive:0x8e4c0a,emissiveIntensity:.12}),goldEdge=mat(0xffd989,{metalness:.43,roughness:.24,emissive:0xb76d19,emissiveIntensity:.17}),inside=mat(0x142e48,{roughness:.86});
 const shine=mat(0xffe7a4,{emissive:0xffb638,emissiveIntensity:.85,roughness:.24,metalness:.25});
 const spark=new T.MeshBasicMaterial({color:0xffe6ae,transparent:true,opacity:.9,depthWrite:false,toneMapped:false});
 const outerMap=giftPanelMap(T,compact),innerMap=giftPanelMap(T,compact,true);
 const panel=mat(0xffffff,{map:outerMap,roughness:.63,metalness:.04}),lining=mat(0xffffff,{map:innerMap,roughness:.79});
 const box=new T.BoxGeometry(1,1,1),plane=new T.PlaneGeometry(1,1);
 function block(p,m,x,y,z,w,h,d){const o=new T.Mesh(box,m);o.position.set(x,y,z);o.scale.set(w,h,d);o.castShadow=false;o.receiveShadow=true;p.add(o);return o;}
 function face(p,m,x,y,z,w,h,rx=0,ry=0){const o=new T.Mesh(plane,m);o.position.set(x,y,z);o.scale.set(w,h,1);o.rotation.set(rx,ry,0);o.receiveShadow=true;p.add(o);return o;}
 function rounded(p,m,x,y,z,w,h,d,ry=0,rx=0){
  const b=Math.min(.026,d*.24,w*.07,h*.07),a=w/2-b,c=h/2-b,r=Math.min(.055,a*.45,c*.45);
  const shape=new T.Shape();shape.moveTo(-a+r,-c);shape.lineTo(a-r,-c);shape.quadraticCurveTo(a,-c,a,-c+r);shape.lineTo(a,c-r);shape.quadraticCurveTo(a,c,a-r,c);shape.lineTo(-a+r,c);shape.quadraticCurveTo(-a,c,-a,c-r);shape.lineTo(-a,-c+r);shape.quadraticCurveTo(-a,-c,-a+r,-c);shape.closePath();
  const g=new T.ExtrudeGeometry(shape,{depth:d-2*b,bevelEnabled:true,bevelSize:b,bevelThickness:b,bevelSegments:compact?1:2,curveSegments:compact?3:5,steps:1});g.translate(0,0,-(d-2*b)/2);
  const mesh=new T.Mesh(g,m);mesh.position.set(x,y,z);mesh.rotation.set(rx,ry,0);mesh.receiveShadow=true;p.add(mesh);return mesh;
 }
 block(root,inside,0,.13,0,1.85,.23,1.55);
 for(const x of [-.88,.88])block(root,blue,x,.68,0,.14,1.13,1.56);
 for(const z of [-.72,.72])block(root,blue,0,.68,z,1.63,1.13,.14);
 // Raised, beveled panel frames on all four sides, with inset patterned lacquer.
 for(const sign of [-1,1]){
  rounded(root,gold,0,.68,sign*.794,1.73,.92,.055,sign<0?Math.PI:0);
  face(root,panel,0,.68,sign*.826,1.60,.80,0,sign<0?Math.PI:0);
  rounded(root,gold,sign*.954,.68,0,1.41,.92,.055,sign*Math.PI/2);
  face(root,panel,sign*.986,.68,0,1.28,.80,0,sign*Math.PI/2);
  face(root,lining,0,.68,sign*.646,1.58,.87,0,sign>0?Math.PI:0);
  face(root,lining,sign*.806,.68,0,1.22,.87,0,-sign*Math.PI/2);
 }
 for(const y of [.18,1.21]){for(const z of [-.79,.79])block(root,goldEdge,0,y,z,1.95,.075,.075);for(const x of [-.96,.96])block(root,goldEdge,x,y,0,.075,.075,1.65);}
 for(const x of [-.9,.9])for(const z of [-.74,.74]){block(root,gold,x,.68,z,.115,1.08,.115);for(const y of [.27,1.09])block(root,goldEdge,x,y,z,.155,.135,.155);}
 for(const z of [-.848,.848]){block(root,ice,0,.68,z,.27,1.02,.035);block(root,goldEdge,0,.68,z,.047,1.02,.049);}
 for(const x of [-1.008,1.008]){block(root,ice,x,.68,0,.035,1.02,.27);block(root,goldEdge,x,.68,0,.049,1.02,.047);}
 // Batched rivets add dimensional metal details without a mesh per stud.
 const studs=[];for(const sign of [-1,1])for(const x of [-.71,.71])for(const y of [.34,1.02])studs.push([x,y,sign*.842]);
 for(const sign of [-1,1])for(const z of [-.53,.53])for(const y of [.34,1.02])studs.push([sign*1.002,y,z]);
 const rivets=new T.InstancedMesh(new T.SphereGeometry(.033,compact?6:10,6),goldEdge,studs.length),mx=new T.Matrix4();studs.forEach((p,i)=>{mx.makeTranslation(...p);rivets.setMatrixAt(i,mx);});rivets.instanceMatrix.needsUpdate=true;root.add(rivets);
 const lid=new T.Group();lid.position.set(0,1.25,-.82);root.add(lid);
 rounded(lid,blue,0,.11,.82,2.05,1.77,.22,0,-Math.PI/2);
 face(lid,panel,0,.226,.82,1.89,1.59,-Math.PI/2);
 rounded(lid,gold,0,-.018,.82,1.87,1.53,.055,0,Math.PI/2);
 face(lid,lining,0,-.050,.82,1.74,1.40,Math.PI/2);
 block(lid,ice,0,.24,.82,.34,.055,1.78);block(lid,ice,0,.24,.82,2.05,.055,.32);
 for(const z of [-.065,1.705])block(lid,goldEdge,0,.10,z,2.08,.10,.06);
 for(const x of [-1.01,1.01])block(lid,goldEdge,x,.10,.82,.06,.10,1.77);
 const shape=new T.Shape();for(let i=0;i<10;i++){const a=Math.PI/2+i*Math.PI/5,r=i%2?.16:.34;i?shape.lineTo(Math.cos(a)*r,Math.sin(a)*r):shape.moveTo(Math.cos(a)*r,Math.sin(a)*r);}shape.closePath();
 const badgeGeo=new T.ExtrudeGeometry(shape,{depth:.055,bevelEnabled:true,bevelThickness:.018,bevelSize:.016,bevelSegments:compact?1:2,steps:1});
 const badge=new T.Mesh(badgeGeo,gold);badge.position.set(0,.79,.88);root.add(badge);
 const crest=new T.Mesh(badgeGeo,goldEdge);crest.position.set(0,-.056,.82);crest.rotation.x=Math.PI/2;crest.scale.setScalar(.78);lid.add(crest);
 const gem=new T.Mesh(new T.OctahedronGeometry(.155,0),shine);gem.position.set(0,.79,.965);root.add(gem);
 const ribbon=new T.Group();ribbon.position.set(0,.35,.82);lid.add(ribbon);
 for(const d of [-1,1]){const loop=new T.Mesh(new T.TorusGeometry(.26,.075,compact?6:10,compact?16:24),ice);loop.position.set(d*.24,.09,0);loop.scale.set(1.1,.68,1);loop.rotation.z=d*.42;ribbon.add(loop);}
 ribbon.add(new T.Mesh(new T.SphereGeometry(.15,12,8),gold));
 const trimGlow=new T.ShaderMaterial({
  uniforms:{strength:{value:1.0},tint:{value:new T.Color(0xffb840)}},
  vertexShader:`
   attribute vec3 tangentDir;attribute vec2 stripUV;varying vec2 vStrip;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.0);
    vec3 t=normalize(mat3(modelViewMatrix)*tangentDir),viewDir=normalize(-p.xyz);
    vec3 across=cross(t,viewDir);if(dot(across,across)<.00001)across=vec3(1.0,0.0,0.0);
    p.xyz+=normalize(across)*stripUV.x*stripUV.y+viewDir*.018;
    vStrip=stripUV;gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`
   uniform float strength;uniform vec3 tint;varying vec2 vStrip;
   void main(){
    float x=abs(vStrip.x);
    float halo=exp(-5.0*x*x)*(1.0-smoothstep(.62,1.0,x)),core=exp(-55.0*x*x);
    gl_FragColor=vec4(mix(tint,vec3(1.0,.90,.64),core*.38),strength*(.58*halo+.27*core));
    #include <colorspace_fragment>
   }`,transparent:true,depthWrite:false,depthTest:true,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false
 });
 const bodyLines=[giftGoldLoop(-1.006,1.006,-.834,.834,.18,.135),giftGoldLoop(-1.006,1.006,-.834,.834,1.21,.15)];
 for(const x of [-1,1])for(const z of [-1,1])bodyLines.push({points:[[x*.968,.22,z*.808],[x*.968,1.17,z*.808]],width:.11});
 for(const z of [-1,1])bodyLines.push({points:[[0,.19,z*.886],[0,1.18,z*.886]],width:.105});
 for(const x of [-1,1])bodyLines.push({points:[[x*1.047,.19,0],[x*1.047,1.18,0]],width:.105});
 const bodyTrimGlow=giftGoldRibbon(T,root,trimGlow,bodyLines);
 const lidTrimGlow=giftGoldRibbon(T,lid,trimGlow,[giftGoldLoop(-1.049,1.049,-.105,1.745,.10,.15),giftGoldLoop(-.92,.92,.075,1.565,-.066,.12)]);
 const glowMap=giftGlowMap(T);
 const glowMat=opacity=>new T.MeshBasicMaterial({map:glowMap,color:0xffc66c,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,side:T.DoubleSide});
 const groundGlow=face(root,glowMat(.65),0,.014,0,4.4,4.4,-Math.PI/2);
 const innerGlow=face(root,glowMat(.8),0,.257,0,1.72,1.38,-Math.PI/2);
 const aura=new T.Sprite(new T.SpriteMaterial({map:glowMap,color:0xffca70,transparent:true,opacity:.45,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));aura.position.set(0,1.12,0);aura.scale.set(1.85,1.85,1);root.add(aura);
 // One real warm light, no additional shadow map. Fade by opening state and viewer distance.
 const light=new T.PointLight(0xffbd63,0,4.6,2);light.position.set(0,1.04,0);light.castShadow=false;root.add(light);
 const halo=new T.Mesh(new T.RingGeometry(1.13,1.24,compact?32:48),new T.MeshBasicMaterial({color:0xffd992,transparent:true,opacity:.65,side:T.DoubleSide,depthWrite:false,toneMapped:false}));halo.rotation.x=-Math.PI/2;halo.position.y=.018;root.add(halo);
 const sparks=new T.Group();root.add(sparks);const sparkGeo=new T.OctahedronGeometry(.037,0);for(let i=0;i<(compact?8:14);i++)sparks.add(new T.Mesh(sparkGeo,spark));
 let start=opened?-1e6:null,isOpen=opened;lid.rotation.x=opened?-1.83:0;
 function open(){if(!isOpen){isOpen=true;start=null;}}
 function update(t,viewer=null){
  if(!Number.isFinite(t))return;if(isOpen&&start===null)start=t;const age=isOpen?Math.max(0,t-start):0;
  const q=isOpen?Math.min(1,age/.85):0,burst=isOpen?Math.max(0,1-age/2.2)*q:0;
  if(isOpen)lid.rotation.x=-1.83*(1-(1-q)**3);
  const dist=viewer&&Number.isFinite(viewer.x)&&Number.isFinite(viewer.z)?Math.hypot(viewer.x-GIFT_SPEC.x,viewer.z-GIFT_SPEC.z):0;
  const fade=Math.max(0,Math.min(1,(24-dist)/9)),pulse=.5+.5*Math.sin(t*2.1);
  light.intensity=fade*(isOpen?(1.85+.24*pulse)*q+5.2*burst:.45+.15*pulse);
  groundGlow.material.opacity=fade*(isOpen?.34+.32*burst:.24+.12*pulse);
  innerGlow.visible=isOpen&&q>.04;innerGlow.material.opacity=fade*(.55+.34*burst);
  aura.visible=isOpen&&q>.08;aura.material.opacity=fade*(.21+.38*burst);
  halo.material.opacity=fade*(isOpen?.16+.43*burst:.36+.15*pulse);
  // Keep the solid gold trim readable at a distance and pulse only the soft halo.
  trimGlow.uniforms.strength.value=(.85+.12*pulse+.34*burst)*(.55+.45*fade);
  goldEdge.emissiveIntensity=.65+.10*pulse+.28*burst;
  gold.emissiveIntensity=.20+.06*pulse;
  bodyTrimGlow.visible=lidTrimGlow.visible=true;
  shine.emissiveIntensity=.65+.35*pulse+burst;
  sparks.visible=fade>0;
  for(const [i,p] of sparks.children.entries()){const a=t*.58+i*2.399963,r=isOpen?.32+.43*(i%4)/3+burst*.95:1.12+.12*Math.sin(i*2);p.position.set(Math.cos(a)*r,(isOpen?.75: .38)+(i%5)*.24+burst*.70+.10*Math.sin(t*2+i),Math.sin(a)*r);p.rotation.y=t+i;p.scale.setScalar(fade*(isOpen?.40+.48*pulse+.45*burst:.65+.35*Math.sin(t*2+i)**2));}
 }
 update(0);
 return {root,...GIFT_SPEC,near:nearChristmasGift,open,update,obstacles:[{x:GIFT_SPEC.x,z:GIFT_SPEC.z,r:1.29,h:1.5,cameraSpheres:[{x:GIFT_SPEC.x,y:.75,z:GIFT_SPEC.z,r:1.15}]}]};
}
