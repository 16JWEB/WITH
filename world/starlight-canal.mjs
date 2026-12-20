// Christmas-only canal comparisons. Coordinates follow +X east, +Z south.
export const CANALS = Object.freeze([
 Object.freeze({id:'four',name:'별빛 운하',x:-73,z:-27,a:48,w:10.4,alongX:true,heading:Math.PI/2,photo:{x:-100,z:-27}}),
]);
const C=Object.freeze({snow:0xe3eef5,stone:0x5b626e,grout:0x303744,gold:0xad8144,wood:0x694330,iron:0x273343,bark:0x343038,warm:0xffd19a,navy:0x102947});
const xy=(s,u,v)=>s.alongX?{x:s.x+u,z:s.z+v}:{x:s.x+v,z:s.z+u};
export const BRIDGE_WIDTH=4.8;
// Far-left house when viewed from the canal photo point.
export const CANAL_HOUSING_LOT=Object.freeze({x:-63.6,z:-42.3,facingZ:1});
 // Seen from the west, looking east at the Christmas tree:
 // north: house ? lit tree ? walk ? canal; south: canal ? lit tree ? walk ? house.
 export const CANAL_WALKS=Object.freeze({
  north:Object.freeze({center:2.75,width:4.12,tree:6.92,house:10.1}),
  south:Object.freeze({center:3.65,width:4.18,tree:.92,house:7.95})
 });
export function canalBlockers(s) {
 const result=[], r=.66;
 const add=(u,v)=>result.push({...xy(s,u,v),r,h:.85,canal:s.id,cameraSpheres:[]});
 // Banks have a continuous player-radius capsule chain. The central gap is the walkable bridge.
 const bank=(from,to,v)=>{const n=Math.ceil((to-from)/1.42);for(let i=0;i<=n;i++)add(from+(to-from)*i/n,v)};
 for(const v of [-s.w/2,s.w/2]){bank(-s.a/2,-BRIDGE_WIDTH/2,v);bank(BRIDGE_WIDTH/2,s.a/2,v)}
 for(const u of [-s.a/2,s.a/2])for(let i=0;i<=6;i++)add(u,s.w*(i/6-.5));
 return result;
}

const pinNoise=(seed,i)=>((Math.imul(seed^Math.imul(i+1,0x45d9f3b),0x27d4eb2d)>>>0)%65521)/65521;
export function canalPinpointWrap(a,b,size,{compact=false,seed=1}={}){
 const d=b.map((x,i)=>x-a[i]),len=Math.hypot(...d);if(len<.001)return [];
 const axis=d.map(x=>x/len),h=Math.abs(axis[1])>.9?[1,0,0]:[0,1,0];
 const cross=(x,y)=>[x[1]*y[2]-x[2]*y[1],x[2]*y[0]-x[0]*y[2],x[0]*y[1]-x[1]*y[0]];
 const u=cross(axis,h),um=Math.hypot(...u);for(let i=0;i<3;i++)u[i]/=um;
 const v=cross(axis,u),mid=.080*size+.009,pitch=Math.max(.086,Math.min(.33,.066+mid*2.1));
 const spacing=compact?.210:.186;
 const n=Math.max(2,Math.ceil(len*Math.hypot(1,2*Math.PI*mid/pitch)/spacing)),result=[];
 for(let i=0;i<n;i++){
  const w=pinNoise(seed,i*3);
  if(i>1&&i<n-2&&w<.085)continue; // hand-wound spacing, not a uniform line
  const t=(i+.5+(w-.5)*.52)/n;
  const radius=size*(.095-.031*t)+.018;
  const angle=seed*.618+2*Math.PI*len*t/pitch+.42*(pinNoise(seed,i*3+1)-.5);
  const tone=pinNoise(seed,i*3+2);
  result.push([a[0]+d[0]*t+radius*(u[0]*Math.cos(angle)+v[0]*Math.sin(angle)),
   a[1]+d[1]*t+radius*(u[1]*Math.cos(angle)+v[1]*Math.sin(angle)),
   a[2]+d[2]*t+radius*(u[2]*Math.cos(angle)+v[2]*Math.sin(angle)),tone]);
 }
 return result;
}
export function buildStarlightCanals(T,{compact=false}={}) {
 const root=new T.Group();root.name='Christmas starlight canal: district 4';const obstacles=[],walkableSurfaces=[];
 const dummy=new T.Object3D();
 const box=new T.BoxGeometry(1,1,1),gable=new T.ConeGeometry(.71,1,4,1), sphere=new T.SphereGeometry(1,8,6),stick=new T.CylinderGeometry(.064,.095,1,6);
 const std=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.89,...extra});
 const mat={stone:std(C.stone),grout:std(C.grout),snow:std(C.snow),wood:std(C.wood),iron:std(C.iron),tree:std(C.bark),trim:std(0x948683),red:std(0x633732),ocher:std(0x755748),teal:std(0x354e58),roof:std(0x293548),gold:std(C.gold),glass:new T.MeshBasicMaterial({color:0xffbb6a,toneMapped:false}),fire:new T.MeshBasicMaterial({color:0xffe6a5,toneMapped:false})};
 Object.assign(mat,{
  lime:std(0xc9a887), cream:std(0xd5c3a2), spruce:std(0x473436), slate:std(0x485365),
  mullion:std(0xe0c89d), copper:std(0x865043), sage:std(0x546f64),
  amber:new T.MeshBasicMaterial({color:0xf3a352,toneMapped:false})
 });
 // Unit front/back gables; slab roof is independently pitched and capped with snow.
 const gableWall=new T.BufferGeometry();
 gableWall.setAttribute('position',new T.Float32BufferAttribute([-.5,0,.5,.5,0,.5,0,1,.5,.5,0,-.5,-.5,0,-.5,0,1,-.5],3));
 gableWall.computeVertexNormals();
 // Single display texture for a reflected fairy-lit tree, not more world lights.
 const reflectionCanvas=document.createElement('canvas');reflectionCanvas.width=reflectionCanvas.height=96;
 const ref=reflectionCanvas.getContext('2d');
 const branch=(points,a=.6)=>{
  ref.beginPath();points.forEach(([x,y],i)=>i?ref.lineTo(x,y):ref.moveTo(x,y));
  ref.lineWidth=2.1;ref.strokeStyle='rgba(255,222,149,'+(a*.62)+')';ref.stroke();
  for(let i=1;i<points.length;i++)for(let n=1;n<=4;n++){
   const t=n/4,[x,y]=points[i-1],[xx,yy]=points[i],u=x+(xx-x)*t,v=y+(yy-y)*t;
   const glow=ref.createRadialGradient(u,v,0,u,v,5);
   glow.addColorStop(0,'rgba(255,252,211,'+a+')');glow.addColorStop(.35,'rgba(255,221,133,'+(a*.76)+')');glow.addColorStop(1,'rgba(255,181,68,0)');
   ref.fillStyle=glow;ref.fillRect(u-5,v-5,10,10);
  }
 };
 branch([[46,96],[44,73],[49,44],[46,17]],.86);
 branch([[44,73],[23,61],[10,35]],.85);branch([[23,61],[16,45],[3,37]],.55);
 branch([[48,63],[66,52],[83,24]],.86);branch([[65,52],[71,31],[65,17]],.55);
 branch([[49,46],[32,33],[27,12]],.76);branch([[46,28],[60,16],[64,7]],.69);
 branch([[65,52],[80,42],[94,31]],.50);
 const reflectedTree=new T.CanvasTexture(reflectionCanvas);reflectedTree.colorSpace=T.SRGBColorSpace;
 const reflectionPlane=new T.PlaneGeometry(1,1);
 const clocks=[], neighborhoods=[];
 let random=24392011;const rand=()=>((random=(Math.imul(random,1664525)+1013904223)>>>0)/4294967296);
 function water(s,g){
  const o=new T.Mesh(new T.PlaneGeometry(s.a,s.w),new T.ShaderMaterial({
   uniforms:{clock:{value:0},winterFog:{value:new T.Color(0x0b182c)}},
   vertexShader:'varying vec2 vUv; varying vec3 vEye; void main(){vUv=uv;vec4 p=modelViewMatrix*vec4(position,1.);vEye=p.xyz;gl_Position=projectionMatrix*p;}',
   fragmentShader:`uniform float clock;uniform vec3 winterFog; varying vec2 vUv; varying vec3 vEye;
    float strand(vec2 u,float p){float shift=sin(u.x*64.+clock*.9+p)*(.017+.036*u.y)+sin(u.x*145.+p)*.02;float d=abs(u.y-p+shift);
      return exp(-17.*d)*(.32+.68*pow(.5+.5*sin(u.x*255.+clock*1.2+p*19.+sin(u.x*30.)*2.),4.));}
    void main(){vec2 u=vUv;float r=pow(.5+.5*sin(u.x*51.+sin(u.x*18.)*2.),4.);
      float g=(strand(u,.08)+strand(u,.19)+strand(u,.29)+strand(u,.71)+strand(u,.82)+strand(u,.92))*(.44+.56*r);
      float rip=pow(.5+.5*sin(u.x*230.+sin(u.y*17.+clock)*2.3-clock*1.4),5.);
      vec3 c=mix(vec3(.021,.045,.079),vec3(.038,.102,.170),sin(u.y*3.14159)*.85)+vec3(.92,.48,.13)*g*(.47+.53*rip);
      c=mix(c,winterFog,smoothstep(56.,135.,length(vEye))*.88);gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,toneMapped:false
  }));
  o.name='Blue-hour water with moving gold streaks';o.rotation.x=-Math.PI/2;o.position.y=.030;o.renderOrder=1;g.add(o);clocks.push(o.material.uniforms.clock);
 }
 for(const s of CANALS){
  const g=new T.Group();g.name=s.name;g.position.set(s.x,0,s.z); if(!s.alongX)g.rotation.y=-Math.PI/2;root.add(g);neighborhoods.push(g);
  const p=new Map(),lights=[],twigLights=[],leftPins=[],lanternGlow=[],windowReflections=[];
  function shape(key,geo,x,y,z,xx,yy,zz,rotation=0,q=null){
   const tag=key+geo.uuid;if(!p.has(tag))p.set(tag,{key,geo,parts:[]});p.get(tag).parts.push([x,y,z,xx,yy,zz,rotation,q]);
  }
  const b=(key,x,y,z,w,h,d,rot=0)=>shape(key,box,x,y,z,w,h,d,rot);
  function cylinderBetween(a,b1,key='tree',size=1){
   const dx=b1[0]-a[0],dy=b1[1]-a[1],dz=b1[2]-a[2],l=Math.hypot(dx,dy,dz);
   const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(dx/l,dy/l,dz/l));
   shape(key,stick,(a[0]+b1[0])/2,(a[1]+b1[1])/2,(a[2]+b1[2])/2,size,l,size,0,q);
  }
  water(s,g);obstacles.push(...canalBlockers(s));
  const hh=s.w/2;
  // Register only the deck and promenade slabs, not water, parapets, rails, or houses.
  function floor(u,y,v,w,h,d){
   b('stone',u,y,v,w,h,d);walkableSurfaces.push({...xy(s,u,v),w:s.alongX?w:d,d:s.alongX?d:w,y:y+h/2});
  }
  floor(0,.025,0,BRIDGE_WIDTH,.092,s.w+.65);
  for(let i=0;i<8;i++) b('trim',0,.074,-hh+.45+i*(s.w-.9)/7,BRIDGE_WIDTH-.25,.019,.10);
  for(const k of [-1,1]){
   const bank=k<0?CANAL_WALKS.north:CANAL_WALKS.south;
   const v=k*(hh+bank.center);
   floor(0,.025,v,s.a+2.2,.07,bank.width);
   b('snow',0,.038,k*(hh+bank.center+bank.width/2+.25),s.a+4,.06,.50);
   for(let j=0;j<Math.floor(s.a/1.38);j++){
    const u=-s.a/2+.68+j*1.38;if(Math.abs(u)<BRIDGE_WIDTH/2)continue;
    b('grout',u,.16,k*hh,1.34,.32,.24);b('trim',u,.30,k*hh,1.29,.14,.31);
    if(j%2===0)b('snow',u,.39,k*hh,.95,.06,.29);
   }
   // Only trees and facades placed to either side of the sightline.
   const line=[];
   for(let u=-s.a/2+4;u<s.a/2-3.5;u+=8.2){
    if(Math.abs(u)<3||(k===1&&Math.abs(u)<6.5))continue;
    line.push(u);
    const tv=k*(hh+bank.tree),ht=4.05+rand()*1.0;const foot=[u,0,tv],tip=[u+.08,ht,tv];
    cylinderBetween(foot,tip,'tree',1.35);
    const o=xy(s,u,tv);obstacles.push({...o,r:.50,h:ht,canal:s.id});
    let strand=0;
    function wrapLeft(a,end,size){const seed=Math.round((u+32)*1024)+ ++strand*101;for(const pin of canalPinpointWrap(a,end,size,{compact,seed}))leftPins.push(pin);}
    function decorate(a,end,n,size){if(k<0){wrapLeft(a,end,size);return;}for(let j=0;j<n;j++){const t=(j+1)/(n+1),phi=j*1.94;lights.push([a[0]+(end[0]-a[0])*t+Math.cos(phi)*.10,a[1]+(end[1]-a[1])*t,a[2]+(end[2]-a[2])*t+Math.sin(phi)*.10])}}
    decorate(foot,tip,compact?31:45,1.35);
    for(let j=0;j<9;j++){
     const ang=j*2.399+rand()*.38,f=.41+j*.051,len=(1.28+rand()*.74)*(1-.058*j);
     const a=[u,ht*f,tv],end=[u+Math.cos(ang)*len,ht*(f+.19),tv+Math.sin(ang)*len];
     cylinderBetween(a,end,'tree',.67);decorate(a,end,compact?14:23,.67);
     for(let q=0;q<3;q++){const t=.41+q*.19;
      const f1=a.map((w,i)=>w+(end[i]-w)*t);const f2=[f1[0]+Math.cos(ang+(q?-.64:.63))*.69,f1[1]+.55,f1[2]+Math.sin(ang+(q?-.64:.63))*.69];
      cylinderBetween(f1,f2,'tree',.32);decorate(f1,f2,compact?8:13,.32);
      const t3=f1.map((d,i)=>d+.61*(f2[i]-d));
      const t4=[t3[0]+Math.cos(ang-q*.67)*.49,t3[1]+.33,t3[2]+Math.sin(ang-q*.67)*.49];
      cylinderBetween(t3,t4,'tree',.22);decorate(t3,t4,compact?4:7,.22);
      // Break the repeated Y shape with uneven fine tips, not thicker light strands.
      for(let z=0;z<(compact?2:3);z++){
       if(compact&&j>6&&q===2)continue;
       const mix=.46+z*.205, a3=t3.map((v,i)=>v+(t4[i]-v)*mix);
       const rz=ang+(z%2?1:-1)*(.64+rand()*.84)+q*.20;
       const length=.18+rand()*.42, dy=.18+rand()*.36;
       const twig=[a3[0]+Math.cos(rz)*length,a3[1]+dy,a3[2]+Math.sin(rz)*length];
       const twigSize=.105+rand()*.075;cylinderBetween(a3,twig,'tree',twigSize);
       if(k<0){wrapLeft(a3,twig,twigSize);continue;}
       const n=compact?3:4;
       for(let k=0;k<n;k++){const m=.28+k*.63/(n-1);twigLights.push(a3.map((v,i)=>v+(twig[i]-v)*m));}
      }
     }
    }
   }
   // Alternate lit tree / lantern / lit tree along the same decorative line.
   for(let j=1;j<line.length;j++){
    const u=(line[j-1]+line[j])*.5,v=k*(hh+bank.tree);
    if(k===1&&Math.abs(u)<5.6)continue; // keep the old cottage entrance and bridge connector clear
    b('stone',u,.12,v,.50,.24,.50);
    cylinderBetween([u,.22,v],[u,2.52,v],'iron',1.0);
    b('gold',u,2.35,v,.36,.09,.36);
    b('glass',u,2.62,v,.30,.43,.30);
    for(const dv of [-.16,.16])for(const du of [-.16,.16])b('iron',u+du,2.63,v+dv,.032,.44,.032);
    shape('roof',gable,u,2.96,v,.53,.29,.53,Math.PI/4);
    lanternGlow.push([u,2.68,v]);
    const o=xy(s,u,v);obstacles.push({...o,r:.26,h:3.1,canal:s.id});
   }
   if(s.id==='four')for(let j=0;j<4;j++){
    const swap=k===-1&&j===3,houseSide=swap?1:k;
    const u=swap?0:-18.8+j*9.4,v=swap?13.93:k*(hh+bank.house);
    // Move the facade to the former housing lot, facing the canal.
    if(!swap&&k===1&&Math.abs(u)<9)continue;
    // Alpine street frontage: retained walls, setback and collision size.
    const h=4.7+j%3*.72,type=(j+(houseSide>0?1:0))%4;
    const stucco=['lime','cream','sage','ocher'][type],trim=['spruce','wood','spruce','cream'][type];
    const tile=['roof','copper','slate','roof'][type],rise=[2.35,2.9,2.65,2.25][type],f=v-houseSide*1.91;
    b(stucco,u,h/2,v,7.1,h,3.8);
    b('stone',u,.18,v,7.1,.36,3.8);
    shape(stucco,gableWall,u,h,v,7.1,rise,3.8);
    // Real twin slopes instead of the previous shallow pyramid; preserve overhang setback.
    const half=3.64,sloped=Math.hypot(half,rise),angle=Math.atan2(rise,half);
    for(const side of [-1,1]){
     const q=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),-side*angle);
     shape(tile,box,u+side*half*.5,h+rise*.5+.03,v,sloped+.06,.17,4.05,0,q);
     shape('snow',box,u+side*half*.48,h+rise*.52+.12,v,sloped*.96,.084,3.99,0,q);
     shape(trim,box,u+side*half*.5,h+rise*.5+.015,f-houseSide*.12,sloped+.06,.155,.12,0,q);
    }
    b('snow',u,h+rise+.16,v,.19,.13,4.04);
    b('stone',u+1.85,h+rise*.52,v+houseSide*.65,.46,1.18,.46);
    b('snow',u+1.85,h+rise*.52+.60,v+houseSide*.65,.54,.11,.54);
    // Divided windows, inset glowing glass, shutters, dressed surrounds and sills.
    function windowAt(x,y,w,d,shutters=true){
     b(trim,x,y,f,w+.18,d+.20,.105); b('amber',x,y,f-houseSide*.065,w,d,.03);
     windowReflections.push([x,y,f-houseSide*.082,w*.96,d*.97,houseSide>0?Math.PI:0,1]);
     b('mullion',x,y,f-houseSide*.085,.055,d,.04);b('mullion',x,y,f-houseSide*.085,w,.055,.04);
     b('mullion',x,y-d*.5-.10,f-houseSide*.09,w+.31,.12,.19);
     if(shutters)for(const side of [-1,1]){
      const xx=x+side*(w*.5+.23);b(type===2?'spruce':'sage',xx,y,f-houseSide*.028,.30,d+.11,.09);
      if(!compact)for(const yy of [-.29,.18])b(trim,xx,y+yy,f-houseSide*.075,.30,.044,.031);
     }
    }
    for(const x of [-2.12,2.12])windowAt(u+x,1.37,1.01,1.26);
    for(const x of [-2.12,0,2.12])windowAt(u+x,h-.98,1.02,1.19);
    windowAt(u,h+rise*.38,.62,.76,false);
    b(trim,u,1.06,f,1.16,2.01,.15);b('wood',u,1.02,f-houseSide*.084,.91,1.79,.08);
    b('amber',u,1.37,f-houseSide*.135,.38,.51,.035);
    b('mullion',u+.31,.94,f-houseSide*.14,.08,.10,.06);
    b('stone',u,.10,f-houseSide*.13,1.46,.18,.33);
    for(const x of [-3.42,3.42])b(trim,u+x,h/2,f,.15,h,.085);
    b(trim,u,h-.12,f,7.0,.16,.105);
    b(trim,u,2.32,f,7.0,.14,.105);
    if(type===0||type===2){
     for(const x of [-1.04,1.04])b(trim,u+x,h*.5+1.15,f,.105,h-2.35,.083);
     for(const side of [-1,1]){
      const a=.63*side,q=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),a);
      shape(trim,box,u+side*.89,h+.40,f,1.75,.11,.12,0,q);
     }
    }
    // On the backs, low warm panes are visible when returning from the district paths.
    const rear=v+houseSide*1.91;
    for(const x of [u-1.63,u+1.63]){
     b(trim,x,1.64,rear,1.12,1.24,.11);
     b('amber',x,1.64,rear+houseSide*.067,.92,1.04,.031);
     windowReflections.push([x,1.64,rear+houseSide*.085,.88,1.0,houseSide>0?0:Math.PI,.58]);
     b('mullion',x,1.64,rear+houseSide*.089,.051,1.08,.04);b('mullion',x,1.64,rear+houseSide*.089,.96,.052,.04);
    }
    // Turn corners into inhabited facades too: the west walls dominate
    // the approved canal camera, so keep them lit instead of blank boxes.
    for(const end of [-1,1]){
     const edge=u+end*3.55;
     const sideBox=(key,z,y,w,h,d)=>b(key,edge+end*d*.5,y,z,d,h,w);
     for(const zz of [-1.76,1.76])sideBox(trim,v+zz,h*.5,.14,h,.09);
     sideBox(trim,v,2.32,3.7,.14,.09);
     for(const yy of [1.40,h-.98])for(const zz of [-.91,.91]){
      const z=v+zz;
      sideBox(trim,z,yy,.81,1.19,.11);
      sideBox('amber',z,yy,.63,1.00,.14);
      windowReflections.push([edge+end*.143,yy,z,.605,.975,end*Math.PI/2,.52]);
      sideBox('mullion',z,yy,.045,1.02,.17);
      sideBox('mullion',z,yy,.64,.047,.17);
      sideBox('mullion',z,yy-.61,.94,.104,.22);
     }
    }
    const o=xy(s,u,v);
    // The gameplay footprint stays unchanged; a box follows the visible wall and window trim.
    const dims=s.alongX?{w:7.48,d:4.16}:{w:4.16,d:7.48};
    obstacles.push({...o,r:2.2,h:h+1.3,canal:s.id,cameraRadius:4.4,
     cameraBoxes:[{...o,...dims,bottom:0,top:h},{...o,w:Math.min(dims.w,3.2),d:Math.min(dims.d,3.2),bottom:h,top:h+rise*.78}]});
   }
   for(const u of [-3.0,3.0])for(const w of [k*(hh+.7)]){
    b('stone',u,.20,w,.61,.4,.61);cylinderBetween([u,.29,w],[u,1.87,w],'iron',1.23);
    b('glass',u,1.9,w,.22,.36,.22);b('gold',u,2.11,w,.34,.10,.34);lanternGlow.push([u,1.9,w]);
   }
  }
  for(const u of [-BRIDGE_WIDTH/2+.12,BRIDGE_WIDTH/2-.12]){
   // Low stone bridge parapets read as a soft arch without moving player feet.
   for(let j=0;j<11;j++){const v=-hh+.31+j*(s.w-.62)/10;const h=.36+.20*Math.cos(v/hh*Math.PI/2);
    b('trim',u,h*.5+.09,v,.29,h,.65);b('snow',u,h+.11,v,.36,.05,.68);
   }
  }
  if(s.id==='four'){
   for(const [u,v] of [[-14,-hh*.54],[16,hh*.58]]){
    shape('wood',sphere,u,.14,v,1.77,.20,.57,.12);b('iron',u,.22,v,2.5,.09,.61,.12);
    b('wood',u,.25,v,.24,.17,.54,.12);
   }
  }
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(lights.flat(),3));
  const canvas=document.createElement('canvas');canvas.width=32;canvas.height=32;const ctx=canvas.getContext('2d');
  if(windowReflections.length){
   const opacity=new Float32Array(windowReflections.length),phase=new Float32Array(windowReflections.length);
   const mat=new T.ShaderMaterial({
    uniforms:{tree:{value:reflectedTree}},
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false,
    vertexShader:`attribute float paneStrength;attribute float panePhase;
     varying vec2 paneUv;varying vec3 cameraInPane;varying float strength,phase;
     void main(){
      mat4 m=modelViewMatrix*instanceMatrix;vec4 q=m*vec4(position,1.);
      vec3 view=normalize(-q.xyz);
      cameraInPane=vec3(dot(view,normalize(m[0].xyz)),dot(view,normalize(m[1].xyz)),dot(view,normalize(m[2].xyz)));
      paneUv=uv;strength=paneStrength;phase=panePhase;gl_Position=projectionMatrix*q;
     }`,
    fragmentShader:`uniform sampler2D tree; varying vec2 paneUv;varying vec3 cameraInPane;varying float strength,phase;
     void main(){
      vec2 uv=paneUv+(vec2((phase-.5)*.18,0.)+vec2(cameraInPane.x*.17,cameraInPane.y*.10));
      vec4 reflected=texture2D(tree,uv);
      float edge=smoothstep(0.,.07,uv.x)*(1.-smoothstep(.93,1.,uv.x))*smoothstep(0.,.05,uv.y)*(1.-smoothstep(.96,1.,uv.y));
      float reflectivity=.39+.44*pow(1.-clamp(abs(cameraInPane.z),0.,1.),1.35);
      gl_FragColor=vec4(reflected.rgb,reflected.a*edge*reflectivity*strength);
      #include <colorspace_fragment>
     }`
   });
   const geo=reflectionPlane.clone();
   geo.setAttribute('paneStrength',new T.InstancedBufferAttribute(opacity,1));
   geo.setAttribute('panePhase',new T.InstancedBufferAttribute(phase,1));
   const o=new T.InstancedMesh(geo,mat,windowReflections.length);
   windowReflections.forEach(([x,y,z,w,h,rot,a],i)=>{
    dummy.position.set(x,y,z);dummy.rotation.set(0,rot,0);dummy.scale.set(w,h,1);dummy.updateMatrix();
    o.setMatrixAt(i,dummy.matrix);opacity[i]=a;phase[i]=((i*31)%71)/70;
   });
   o.instanceMatrix.needsUpdate=true;o.computeBoundingSphere();o.renderOrder=2;
   o.name='Warm tree branches reflected in district 4 window glass';g.add(o);
  }
  const glow=ctx.createRadialGradient(16,16,0,16,16,16);
  glow.addColorStop(0,'rgba(255,244,204,1)');glow.addColorStop(.22,'rgba(255,221,142,.95)');glow.addColorStop(.45,'rgba(255,171,74,.52)');glow.addColorStop(1,'rgba(255,142,27,0)');
  ctx.fillStyle=glow;ctx.fillRect(0,0,32,32);
  const tex=new T.CanvasTexture(canvas);
  const dots=new T.Points(geometry,new T.PointsMaterial({map:tex,color:0xffd080,size:compact?.31:.39,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,opacity:.90}));
  dots.name='Branch fairy lights, no per-bulb lights';g.add(dots);
  const tiny=new T.BufferGeometry();
  tiny.setAttribute('position',new T.Float32BufferAttribute(twigLights.flat(),3));
  const smallDots=new T.Points(tiny,new T.PointsMaterial({map:tex,color:0xffc579,size:compact?.15:.19,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,opacity:.82}));
  smallDots.name='Tiny gold lights on irregular branch tips';g.add(smallDots);
  if(!compact){
   const halo=new T.Points(geometry,new T.PointsMaterial({map:tex,color:0xffa134,size:.64,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,opacity:.19}));
   halo.name='Gold fairy light halo';halo.renderOrder=2;g.add(halo);
  }
  // Left bank only: one batched warm string-light sprite per wrapped bulb.
  if(leftPins.length){
   const bead=document.createElement('canvas');bead.width=bead.height=32;
   const c=bead.getContext('2d'),r=c.createRadialGradient(16,16,0,16,16,16);
   // Keep a compact bright core; the surrounding soft gold falloff is baked into
   // the same depth-tested point sprite. No extra passes or scene lights.
   for(const [t,g,b,a] of [[0,255,255,1],[.17,255,255,.99],[.244,250,240,.93],[.294,235,193,.42],[.355,218,149,.25],[.43,195,101,.18],[.58,182,80,.095],[.76,170,60,.030],[1,160,55,0]])r.addColorStop(t,'rgba(255,'+g+','+b+','+a+')');
   c.fillStyle=r;c.fillRect(0,0,32,32);
   const map=new T.CanvasTexture(bead),geo=new T.BufferGeometry(),xyz=[],rgb=[];
   const amberGold=new T.Color(0xffa735),lightGold=new T.Color(0xffc36b);
   for(const [x,y,z,tone] of leftPins){
    xyz.push(x,y,z);
    rgb.push(1,amberGold.g+(lightGold.g-amberGold.g)*tone,amberGold.b+(lightGold.b-amberGold.b)*tone);
   }
   geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
   geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
   const pinMaterial=new T.PointsMaterial({map,vertexColors:true,size:compact?.135:.145,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,opacity:.84});
   pinMaterial.onBeforeCompile=shader=>{
    const extent=compact?'2.16':'2.34';
    shader.vertexShader='varying float treeBulbDistance;\n'+shader.vertexShader.replace('#include <logdepthbuf_vertex>',`
     treeBulbDistance = length(mvPosition.xyz);
     gl_PointSize = max(gl_PointSize, 3.0) * ${extent};
     #include <logdepthbuf_vertex>`);
    const emit='outgoingLight = diffuseColor.rgb;';
    shader.fragmentShader='varying float treeBulbDistance;\n'+shader.fragmentShader.replace(emit,emit+`
     float bulbRadius = length(gl_PointCoord - vec2(.5)) * 2.;
     float halo = smoothstep(.26,.45,bulbRadius);
     float fade = 1. - smoothstep(${compact?'18.,38.':'24.,55.'},treeBulbDistance);
     diffuseColor.a *= mix(1.,fade,halo);
     float wrappedGoldCore=smoothstep(.36,.80,diffuseColor.a);
     vec3 wrappedGoldEmission=mix(vec3(1.33,1.31,.93),vec3(1.76,1.63,1.00),wrappedGoldCore);
     outgoingLight *= wrappedGoldEmission;
    `);
   };
   pinMaterial.customProgramCacheKey=()=> 'wrapped-tree-pinpoints-v4-halo-'+(compact?'compact':'full');
   const points=new T.Points(geo,pinMaterial);
   points.name='District 4 left bank tiny wrapped tree lights';g.add(points);
  }
  const lanternGeo=new T.BufferGeometry();
  lanternGeo.setAttribute('position',new T.Float32BufferAttribute(lanternGlow.flat(),3));
  const halo=new T.Points(lanternGeo,new T.PointsMaterial({map:tex,color:0xffa34c,size:compact?1.16:1.48,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,opacity:.78}));
  halo.name='Amber lantern glow';halo.renderOrder=2;g.add(halo);
  // Two shadowless local washes, not one light for every bulb.
  for(const v of [-1,1]){
   const key=new T.PointLight(0xffae51,compact?19:27,12,2);
   key.position.set(-11,3.1,v*(hh+2.6));key.castShadow=false;g.add(key);
  }
  // Separate emissive snow spill. Reuse the bulb texture with a small set of soft ground pools.
  const poolMat=new T.MeshBasicMaterial({map:tex,color:0xffad54,transparent:true,opacity:.42,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending});
  const poolGeo=new T.PlaneGeometry(1,1);poolGeo.rotateX(-Math.PI/2);
  const pools=[];
  for(const side of [-1,1])for(let x=-s.a/2+3.4;x<s.a/2-1;x+=6.9)pools.push([x,side*(hh+(side<0?CANAL_WALKS.north.center:CANAL_WALKS.south.center))]);
  const lightSpill=new T.InstancedMesh(poolGeo,poolMat,pools.length);
  for(let i=0;i<pools.length;i++){dummy.position.set(pools[i][0],.108,pools[i][1]);dummy.rotation.set(0,0,0);dummy.scale.set(5.6,1,4.4);dummy.updateMatrix();lightSpill.setMatrixAt(i,dummy.matrix);}
  lightSpill.instanceMatrix.needsUpdate=true;lightSpill.computeBoundingSphere();lightSpill.renderOrder=2;
  lightSpill.name='Warm pool of window and branch light';g.add(lightSpill);
  for(const {key,geo,parts} of p.values()){
   const mesh=new T.InstancedMesh(geo,mat[key],parts.length);
   for(let i=0;i<parts.length;i++){
    const [x,y,z,sx,sy,sz,r,q]=parts[i];dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);
    if(q)dummy.quaternion.copy(q);else dummy.rotation.set(0,r,0);
    dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
   }
   mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();g.add(mesh);
  }
 }
 return {root,obstacles,walkableSurfaces,update(time,pos){for(const c of clocks)c.value=time||0;if(pos)for(let i=0;i<neighborhoods.length;i++){const s=CANALS[i];neighborhoods[i].visible=Math.hypot(pos.x-s.x,pos.z-s.z)<(compact?92:130)}}};
}
