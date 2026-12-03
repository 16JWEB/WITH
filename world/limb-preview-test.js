// Isolated preview: original character snapshot from world/index.html blob 960da5690be3a6d143497fb40216d7bb94b2e27d.
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {createArticulatedLimb,LIMB_SPEC} from './limb-rig-test.js?v=1';
import {createMeditationController,meditationPose} from './meditation-motion.js?v=2';
import {createDanceController,dancePose} from './dance-motion.js?v=1';
const $=id=>document.getElementById(id),stage=$('stage'),canvas=$('canvas');
const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
const camera=new T.PerspectiveCamera(36,1,.1,50);camera.position.set(0,1.7,6.8);
const controls=new OrbitControls(camera,canvas);controls.target.set(0,1.47,0);controls.enablePan=false;controls.enableDamping=true;controls.minDistance=3.5;controls.maxDistance=11;controls.minPolarAngle=.25;controls.maxPolarAngle=1.9;controls.update();
function mesh(geo,material,parent,x=0,y=0,z=0){const m=new T.Mesh(geo,material);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m}
function environment(){
 const scene=new T.Scene();scene.background=new T.Color(0xe0e9e3);
 const ambient=new T.HemisphereLight(0xffffff,0xb3b3a6,2.1);scene.add(ambient);
 const key=new T.DirectionalLight(0xfff5e5,2.0);key.position.set(-3.5,6,5);key.castShadow=true;key.shadow.mapSize.set(1024,1024);Object.assign(key.shadow.camera,{left:-3.5,right:3.5,top:4,bottom:-3,near:.1,far:16});key.shadow.normalBias=.018;scene.add(key,key.target);
 const rim=new T.DirectionalLight(0xd6eaff,1.25);rim.position.set(3,4,-5);scene.add(rim);
 const floor=mesh(new T.CircleGeometry(2.45,96),new T.MeshStandardMaterial({color:0xb9c9b5,roughness:.96}),scene,0,-.025,0);floor.rotation.x=-Math.PI/2;floor.castShadow=false;
 const ring=mesh(new T.RingGeometry(1.78,1.79,96),new T.MeshBasicMaterial({color:0x92ac9c,side:T.DoubleSide}),scene,0,-.022,0);ring.rotation.x=-Math.PI/2;ring.castShadow=false;
 const bench=new T.Group();const wood=new T.MeshStandardMaterial({color:0xb98b61,roughness:.8}),metal=new T.MeshStandardMaterial({color:0x59685e,roughness:.7});
 const block=(x,y,z,w,h,d,m)=>mesh(new T.BoxGeometry(w,h,d),m,bench,x,y,z);
 block(0,.79,-.10,2.55,.16,.95,wood);block(0,1.18,-.53,2.55,.19,.12,wood);block(0,1.43,-.53,2.55,.19,.12,wood);for(const x of [-1.02,1.02]){block(x,.36,-.32,.13,.72,.13,metal);block(x,.36,.27,.13,.72,.13,metal);block(x,1.06,-.53,.13,1.07,.13,metal);}scene.add(bench);bench.visible=false;return {scene,bench};
}
function reference(scene){
 const spawn={x:0,z:0,heading:0};
const FUR='#ffeab5',FUR_HEX=0xffeab5;
const FUR_RGB=[(FUR_HEX>>16)&255,(FUR_HEX>>8)&255,FUR_HEX&255];
const player=new T.Group();player.name='Usagi';player.position.set(spawn.x,0,spawn.z);player.rotation.y=spawn.heading;scene.add(player);
const rig=new T.Group();rig.name='Character';player.add(rig);
const plush=new T.MeshStandardMaterial({name:'Usagi satin fur',color:FUR_HEX,roughness:.81,metalness:0});
const tailMat=new T.MeshStandardMaterial({name:'Cream soft tail',color:0xfff9ef,roughness:.88,metalness:0});
// Height, half-width and half-depth. The neck is a shallow continuous inflection, not a joint.
const profile=[
 [.105,0,0],[.15,.25,.23],[.22,.42,.39],[.32,.53,.49],
 [.45,.606,.56],[.58,.63,.59],[.67,.66,.61],[.75,.745,.65],
 [.86,.885,.74],[.99,.965,.81],[1.16,1.00,.855],[1.31,1.005,.866],
 [1.48,.98,.85],[1.65,.916,.792],[1.82,.785,.68],[1.97,.59,.505],
 [2.075,.32,.285],[2.12,0,0]];
const RINGS=96,SEGS=96;
// Shape-preserving cubic Hermite interpolation of squared radii. A radius-squared
// profile rounds the poles instead of pinching them, and cannot overshoot the traced width.
function makeRadiusCurve(points,col){
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[col]**2),n=xs.length;
 const h=xs.slice(1).map((x,i)=>x-xs[i]),d=h.map((v,i)=>(ys[i+1]-ys[i])/v),m=new Array(n);
 function endSlope(h0,h1,d0,d1){let v=((2*h0+h1)*d0-h0*d1)/(h0+h1);if(Math.sign(v)!==Math.sign(d0))return 0;if(Math.sign(d0)!==Math.sign(d1)&&Math.abs(v)>Math.abs(3*d0))return 3*d0;return v;}
 m[0]=endSlope(h[0],h[1],d[0],d[1]);m[n-1]=endSlope(h[n-2],h[n-3],d[n-2],d[n-3]);
 for(let i=1;i<n-1;i++){if(d[i-1]*d[i]<=0){m[i]=0;continue;}const w1=2*h[i]+h[i-1],w2=h[i]+2*h[i-1];m[i]=(w1+w2)/(w1/d[i-1]+w2/d[i]);}
 return y=>{if(y<=xs[0])return Math.sqrt(ys[0]);if(y>=xs[n-1])return Math.sqrt(ys[n-1]);let l=0,r=n-1;while(r-l>1){const mid=(l+r)>>1;if(xs[mid]<=y)l=mid;else r=mid;}const t=(y-xs[l])/h[l],t2=t*t,t3=t2*t;const v=(2*t3-3*t2+1)*ys[l]+(t3-2*t2+t)*h[l]*m[l]+(-2*t3+3*t2)*ys[r]+(t3-t2)*h[l]*m[r];return Math.sqrt(Math.max(0,v));};
}
const low=profile[0][0],high=profile[profile.length-1][0];
const radiusAt=makeRadiusCurve(profile,1),depthAt=makeRadiusCurve(profile,2);
const rings=Array.from({length:RINGS+1},(_,i)=>{const y=low+(high-low)*(.5-.5*Math.cos(Math.PI*i/RINGS));return {x:y,y:radiusAt(y),z:depthAt(y)}});
// Convex cheek/muzzle contour; facial art remains attached to the curved UV surface.
function bodySurface(y,a,rx=radiusAt(y),rz=depthAt(y)){
 const x=Math.sin(a)*rx,front=Math.max(0,Math.cos(a));
 const cheek=Math.exp(-(((Math.abs(x)-.57)/.25)**2+((y-1.23)/.31)**2));
 const muzzle=Math.exp(-((x/.28)**2+((y-1.20)/.19)**2));
 const z=Math.cos(a)*rz+front*front*(.047*cheek+.018*muzzle);
 return [x,y,z];
}
const FACE={eyeX:.288,eyeY:1.425,eyeRX:.104,eyeRY:.111,cheekX:.596,cheekY:1.244,cheekRX:.181,cheekRY:.124};
function easeEdge(t){t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);}
function ellipseMask(x,y,cx,cy,rx,ry,feather=.15){
 const d=Math.hypot((x-cx)/rx,(y-cy)/ry);return 1-easeEdge((d-(1-feather))/feather);
}
function surfaceRoughness(x,y,front){
 if(!front)return .81;
 const eye=ellipseMask(Math.abs(x),y,FACE.eyeX,FACE.eyeY,FACE.eyeRX,FACE.eyeRY,.23);
 const mouth=ellipseMask(x,y,0,1.16,.075,.105,.28);
 const cheek=ellipseMask(Math.abs(x),y,FACE.cheekX,FACE.cheekY,FACE.cheekRX,FACE.cheekRY,.36);
 return .81+.055*cheek-.48*eye-.18*mouth;
}
function makeRoughnessTexture(){
 const W=512,H=512,cv=document.createElement('canvas');cv.width=W;cv.height=H;const ctx=cv.getContext('2d'),im=ctx.createImageData(W,H);
 const cols=Array.from({length:W},(_,i)=>{const a=((i+.5)/W-.5)*Math.PI*2;return {sin:Math.sin(a),front:Math.cos(a)>0};});
 for(let j=0;j<H;j++){const y=high-(j+.5)/H*(high-low),rx=radiusAt(y);
  for(let i=0;i<W;i++){const v=Math.round(255*surfaceRoughness(rx*cols[i].sin,y,cols[i].front)),k=(j*W+i)*4;im.data[k]=im.data[k+1]=im.data[k+2]=v;im.data[k+3]=255;}
 }
 ctx.putImageData(im,0,0);const map=new T.CanvasTexture(cv);map.name='Usagi satin and eye roughness';map.colorSpace=T.NoColorSpace;return map;
}
function makeFaceTexture(closed=0){
 const W=1024,H=1024,src=document.createElement('canvas');src.width=W;src.height=H;
 const c=src.getContext('2d',{willReadFrequently:true});c.fillStyle=FUR;c.fillRect(0,0,W,H);
 // Paint in world coordinates using a front orthographic projection, with no baked lighting.
 const sx=W/2.24,sy=H/(high-low);c.setTransform(sx,0,0,-sy,W/2,high*sy);
 const ink='#493126';c.lineJoin='round';c.lineCap='round';
 function oval(x,y,rx,ry,color){c.beginPath();c.ellipse(x,y,rx,ry,0,0,2*Math.PI);c.fillStyle=color;c.fill()}
 function line(width,draw,color=ink){c.beginPath();draw(c);c.strokeStyle=color;c.lineWidth=width;c.stroke()}
 for(const side of [-1,1]){
   c.save();c.scale(side,1);
   // Reference: upward arched brow, tiny glossy chocolate eyes and pink striped cheeks.
   line(.029,p=>{p.moveTo(.249,1.834);p.bezierCurveTo(.420,1.85,.566,1.714,.646,1.547)});
   const {eyeX,eyeY,eyeRX,eyeRY}=FACE;
   if(closed===2){line(.031,p=>{p.moveTo(eyeX-.094,eyeY-.006);p.quadraticCurveTo(eyeX,eyeY-.065,eyeX+.094,eyeY-.006)});}
   else if(closed===3){line(.031,p=>{p.moveTo(eyeX-.094,eyeY-.026);p.quadraticCurveTo(eyeX,eyeY+.095,eyeX+.094,eyeY-.026)});}
   else if(closed===1){oval(eyeX,eyeY-.012,eyeRX,.045,ink);oval(eyeX-.012*side,eyeY+.003,.027,.012,'#fffdf7');}
   else{
   oval(eyeX,eyeY,eyeRX,eyeRY,ink);
   const iris=c.createLinearGradient(eyeX,eyeY+.075,eyeX,eyeY-.09);
   iris.addColorStop(0,'#39251e');iris.addColorStop(.68,'#51362a');iris.addColorStop(1,'#6d4b37');
   oval(eyeX,eyeY,.078,.086,iris);
   oval(eyeX-.012*side,eyeY+.041,.041,.034,'#fffdf7');
   oval(eyeX+.004*side,eyeY-.052,.031,.012,'#fff9eb');
   }
   const cheek=c.createRadialGradient(.596,1.244,.02,.596,1.244,.176);
   cheek.addColorStop(0,'#f5aca7');cheek.addColorStop(.84,'#f8b8b1');cheek.addColorStop(1,'#f8b8b100');
   oval(FACE.cheekX,FACE.cheekY,FACE.cheekRX,FACE.cheekRY,cheek);
   for(let i=0;i<4;i++){const x=.504+i*.057;line(.024,p=>{p.moveTo(x-.014,1.201);p.lineTo(x+.022,1.281)},'#634136')}
   c.restore();
 }
 // W-shaped upper lip and small open, tapered smiling mouth, drawn as a single expression.
 if(!closed||closed===3){
 c.beginPath();c.moveTo(-.093,1.248);c.bezierCurveTo(-.080,1.157,-.040,1.039,0,1.039);c.bezierCurveTo(.040,1.039,.080,1.157,.093,1.248);c.closePath();c.fillStyle=ink;c.fill();
 c.beginPath();c.moveTo(-.056,1.217);c.bezierCurveTo(-.047,1.150,-.024,1.077,0,1.075);c.bezierCurveTo(.024,1.077,.047,1.150,.056,1.217);c.closePath();const tongue=c.createLinearGradient(0,1.08,0,1.217);tongue.addColorStop(0,'#f4aaa7');tongue.addColorStop(1,'#f7b9b5');c.fillStyle=tongue;c.fill();
 line(.034,p=>{p.moveTo(-.139,1.267);p.bezierCurveTo(-.127,1.218,-.044,1.206,-.008,1.257);p.bezierCurveTo(-.004,1.268,0,1.286,0,1.295);p.moveTo(0,1.295);p.bezierCurveTo(0,1.286,.004,1.268,.008,1.257);p.bezierCurveTo(.044,1.206,.127,1.218,.139,1.267)});
 }else{line(.031,p=>{p.moveTo(-.125,1.252);p.quadraticCurveTo(-.06,1.20,0,1.26);p.quadraticCurveTo(.06,1.20,.125,1.252);});}
 // A slightly rounder lip silhouette and consistent unlit artwork, lit by the 3D material only.
 c.setTransform(1,0,0,1,0,0);
 const from=c.getImageData(0,0,W,H).data,tex=document.createElement('canvas');tex.width=W;tex.height=H;
 const out=tex.getContext('2d'),image=out.createImageData(W,H),dest=image.data;
 // Unwrap without folding or stretching ink over the back, including mipmapped seams.
 const columns=Array.from({length:W},(_,i)=>{const a=((i+.5)/W-.5)*Math.PI*2;return {sin:Math.sin(a),front:Math.cos(a)>0}});
 for(let row=0;row<H;row++){const y=high-(row+.5)/H*(high-low),rx=radiusAt(y);
  for(let col=0;col<W;col++){const a=columns[col],di=(row*W+col)*4;
   if(a.front){const x=Math.max(0,Math.min(W-1,W/2+rx*a.sin*sx-.5)),x0=Math.floor(x),x1=Math.min(W-1,x0+1),k=x-x0,a0=(row*W+x0)*4,a1=(row*W+x1)*4;for(let ch=0;ch<3;ch++)dest[di+ch]=from[a0+ch]*(1-k)+from[a1+ch]*k;}
   else{dest[di]=FUR_RGB[0];dest[di+1]=FUR_RGB[1];dest[di+2]=FUR_RGB[2];}
   dest[di+3]=255;
  }
 }
 out.putImageData(image,0,0);
 const texMap=new T.CanvasTexture(tex);texMap.name='Usagi v2.5 face';texMap.colorSpace=T.SRGBColorSpace;texMap.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return texMap;
}
const fur=new T.MeshStandardMaterial({name:'Usagi face and satin fur',map:makeFaceTexture(),roughnessMap:makeRoughnessTexture(),roughness:1,metalness:0});
// Seam vertices are duplicated for UV continuity, then their normals are averaged.
// Both poles have explicit single-vertex caps; no pinholes or collapsed faces.
function finishNormals(geo,rows,segs,offset=1){
 geo.computeVertexNormals();const n=geo.getAttribute('normal');
 for(let i=0;i<rows;i++){const a=offset+i*(segs+1),b=a+segs;const x=n.getX(a)+n.getX(b),y=n.getY(a)+n.getY(b),z=n.getZ(a)+n.getZ(b),l=Math.hypot(x,y,z)||1;n.setXYZ(a,x/l,y/l,z/l);n.setXYZ(b,x/l,y/l,z/l)}
 n.needsUpdate=true;geo.computeBoundingSphere();return geo;
}
function buildBody(){
 const p=[0,low,0],uv=[.5,0],idx=[],stride=SEGS+1;
 for(let i=1;i<RINGS;i++){const r=rings[i],v=(r.x-low)/(high-low);
  for(let j=0;j<=SEGS;j++){const a=(j/SEGS-.5)*Math.PI*2;p.push(...bodySurface(r.x,a,r.y,r.z));uv.push(j/SEGS,v)}
 }
 const top=p.length/3;p.push(0,high,0);uv.push(.5,1);
 for(let j=0;j<SEGS;j++)idx.push(0,1+j+1,1+j);
 for(let i=0;i<RINGS-2;i++)for(let j=0;j<SEGS;j++){const a=1+i*stride+j,b=a+1;idx.push(a,b,a+stride,b,b+stride,a+stride)}
 const last=1+(RINGS-2)*stride;for(let j=0;j<SEGS;j++)idx.push(last+j,last+j+1,top);
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);return finishNormals(geo,RINGS-1,SEGS);
}
const bodyGeo=buildBody();mesh(bodyGeo,fur,rig).name='Sculpted seamless head and body';
// Long softly tapered ears, rounded cross-section and inset pink front surface as vertex color.
const earProfile=[[0,0,0],[.06,.105,.080],[.15,.148,.105],[.32,.162,.115],[.54,.181,.126],[.74,.19,.132],[.85,.18,.124],[.94,.126,.09],[1,0,0]];
const earWidth=makeRadiusCurve(earProfile,1),earDepth=makeRadiusCurve(earProfile,2);
function earGeo(){
 const p=[0,0,0],colors=[],idx=[],rows=48,segs=48,stride=segs+1;
 const base=new T.Color(FUR_HEX),inner=new T.Color(0xf4aca7),rim=new T.Color(0xfbd0c0);
 colors.push(base.r,base.g,base.b);
 for(let i=1;i<rows;i++){const q=.5-.5*Math.cos(Math.PI*i/rows),y=q*1.10;
   const r=earWidth(q),depth=earDepth(q);
   for(let j=0;j<=segs;j++){const a=(j/segs-.5)*Math.PI*2,cs=Math.cos(a);
     const mask=T.MathUtils.smoothstep(cs,.40,.70)*T.MathUtils.smoothstep(q,.09,.20)*(1-T.MathUtils.smoothstep(q,.88,.97));
     p.push(Math.sin(a)*r,y,cs*depth-.017*mask);
     const col=base.clone().lerp(rim,Math.min(1,mask*1.7)).lerp(inner,T.MathUtils.smoothstep(mask,.25,1));colors.push(col.r,col.g,col.b);
   }
 }
 const top=p.length/3;p.push(0,1.10,0);colors.push(base.r,base.g,base.b);
 for(let j=0;j<segs;j++)idx.push(0,1+j+1,1+j);
 for(let i=0;i<rows-2;i++)for(let j=0;j<segs;j++){const a=1+i*stride+j,b=a+1;idx.push(a,b,a+stride,b,b+stride,a+stride)}
 const last=1+(rows-2)*stride;for(let j=0;j<segs;j++)idx.push(last+j,last+j+1,top);
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(idx);return finishNormals(geo,rows-1,segs);
}
const earMat=new T.MeshStandardMaterial({name:'Usagi satin ear and inner pink',vertexColors:true,roughness:.82,metalness:0});
const earMesh=earGeo(),pawGeo=new T.SphereGeometry(1,40,28),ears=[],arms=[],feet=[];
// Slightly flattened soles rather than perfectly spherical feet, using the same triangle budget.
const footGeo=pawGeo.clone();const fp=footGeo.getAttribute('position');for(let i=0;i<fp.count;i++){const y=fp.getY(i);if(y<-.62)fp.setY(i,-.62+(y+.62)*.48);}fp.needsUpdate=true;footGeo.computeVertexNormals();footGeo.computeBoundingSphere();
function softPart(parent,material,x,y,z,sx,sy,sz,name,geometry=pawGeo){const part=mesh(geometry,material,parent,x,y,z);part.scale.set(sx,sy,sz);part.name=name;return part}
for(const side of [-1,1]){
 const ear=new T.Group();ear.position.set(side*.32,1.92,-.035);ear.rotation.z=-side*.085;rig.add(ear);mesh(earMesh,earMat,ear).name=side<0?'Ear L':'Ear R';ears.push(ear);
 const arm=new T.Group();arm.position.set(side*.63,.685,.015);rig.add(arm);const hand=softPart(arm,plush,side*.045,-.035,.035,.205,.17,.205,'Paw');hand.rotation.z=side*.27;arms.push(arm);
 const foot=new T.Group();foot.position.set(side*.265,.155,.035);rig.add(foot);softPart(foot,plush,0,-.02,.055,.17,.168,.227,'Foot',footGeo);feet.push(foot);
}
softPart(rig,tailMat,0,.425,-.55,.245,.231,.239,'Tail');

 return {player,rig,arms,feet,ears,fur,plush,makeFaceTexture,baseRoughness:fur.roughnessMap};
}
const left=environment(),right=environment(),original=reference(left.scene);
const improved={player:new T.Group(),rig:original.rig.clone(true),arms:[],feet:[],ears:[]};
right.scene.add(improved.player);improved.player.add(improved.rig);
const cloned=improved.rig.children.slice(),lookup=o=>cloned[original.rig.children.indexOf(o)];improved.ears=original.ears.map(lookup);
for(const old of [...original.arms,...original.feet])improved.rig.remove(lookup(old));
improved.fur=original.fur.clone();improved.rig.traverse(o=>{if(o.isMesh&&o.material===original.fur)o.material=improved.fur;});
for(const side of [-1,1]){improved.arms.push(createArticulatedLimb(T,improved.rig,original.plush,'arm',side));improved.feet.push(createArticulatedLimb(T,improved.rig,original.plush,'leg',side));}
const faces=[original.fur.map,null,null,null];
function expression(model,i){if(model.faceIndex===i)return;if(!faces[i])faces[i]=original.makeFaceTexture(i);model.fur.map=faces[i];model.fur.roughnessMap=i===0?original.baseRoughness:null;model.fur.roughness=i===0?1:.81;model.fur.needsUpdate=true;model.faceIndex=i;}
const oldMeditation=createMeditationController({...original,setEyes(w){expression(original,w<.18?0:w<.68?1:2)}});
const oldDance=createDanceController({...original,setExpression(i){expression(original,i)}});
const restNodes=[original.rig,...original.arms,...original.feet,...original.ears],rest=restNodes.map(n=>({p:n.position.clone(),r:n.rotation.clone(),s:n.scale.clone()})),newEarRest=improved.ears.map(n=>n.rotation.clone());
function resetOld(){restNodes.forEach((n,i)=>{n.position.copy(rest[i].p);n.rotation.copy(rest[i].r);n.scale.copy(rest[i].s);});}
function resetNew(){improved.rig.position.set(0,0,0);improved.rig.rotation.set(0,0,0);improved.rig.scale.set(1,1,1);for(const limb of [...improved.arms,...improved.feet])limb.reset();improved.ears.forEach((n,i)=>n.rotation.copy(newEarRest[i]));}
const clamp01=x=>Math.max(0,Math.min(1,x)),smooth01=x=>{x=clamp01(x);return x*x*(3-2*x);},mix=(a,b,t)=>a+(b-a)*t;
function makeMotionState(){return {phase:0,gait:0,run:0,air:0,landAge:1,landPower:0,launchAge:1,launchPower:0,previousJump:0,previousVy:0,previousDash:false,tilt:0,roll:0,bodyY:0,sx:1,sy:1,sz:1,limbs:Array.from({length:2},()=>({fx:0,fy:0,fz:0,arm:0,armZ:0,earX:0,earZ:0}))};}
function updateMotion(m,dt,speed,height,verticalVelocity,count,dash,clock){
 const air=count>0;
 const landed=!air&&m.previousJump>0;
 if(landed){m.landAge=0;m.landPower=clamp01(Math.abs(m.previousVy)/7);}
 if(air&&(count>m.previousJump||dash&&!m.previousDash)){m.launchAge=0;m.launchPower=dash?.65:1;}
 m.landAge+=dt;m.launchAge+=dt;
 const landing=air?0:Math.sin(Math.PI*clamp01(m.landAge/.22))*m.landPower;
 const launch=air?Math.sin(Math.PI*clamp01(m.launchAge/.24))*m.launchPower:0;
 const strength=air?0:smooth01(speed/.65),runTarget=smooth01((speed-1.55)/1.5);
 m.gait=mix(m.gait,strength,1-Math.exp(-dt*(strength>m.gait?11:17)));
 m.run=mix(m.run,runTarget,1-Math.exp(-dt*9));
 m.air=mix(m.air,Number(air),1-Math.exp(-dt*18));
 // Distance-driven foot phase stops advancing when the character hits a wall.
 if(!air&&speed>.015){const stride=mix(.62,1.05,m.run);m.phase=(m.phase+speed*dt/stride*Math.PI*2)%(Math.PI*2);}
 const p=m.phase,ground=m.gait*(1-m.air),r=m.run;
 const rise=air?clamp01(verticalVelocity/4.9):0,fall=air?clamp01(-verticalVelocity/5.5):0;
 const idle=(1-ground)*(1-m.air);
 const bob=ground*mix(.027,.073,r)*(.5-.5*Math.cos(2*p));
 const squash=.105*landing+.018*ground*Math.cos(2*p);
 const stretch=.08*launch+.045*rise;
 const sy=1-squash+stretch,wide=1+.55*(squash-stretch);
 const tilt=dash?.34:air?(.075*rise-.10*fall):ground*mix(.025,.13,r);
 const roll=ground*Math.sin(p)*mix(.025,.048,r);
 const k=1-Math.exp(-dt*18);
 m.tilt=mix(m.tilt,tilt,k);m.roll=mix(m.roll,roll,k);
 m.bodyY=mix(m.bodyY,bob+idle*(.008+.008*Math.sin(clock*2.6)),k);
 m.sx=mix(m.sx,wide,k);m.sy=mix(m.sy,sy,k);m.sz=mix(m.sz,wide,k);
 for(let i=0;i<2;i++){
   const side=i===0?-1:1,q=p+i*Math.PI;
   // A lifted swing phase and a lowered stance phase, with independent leg and arm offsets.
   const swing=Math.max(0,Math.sin(q)),stride=ground*mix(.105,.205,r);
   const footZ=stride*Math.cos(q),footY=ground*mix(.078,.145,r)*swing;
   const tuck=air?(dash?.075:.055+.09*rise+.025*fall):0;
   const fz=air?(dash?-.10:side*.025+.05*fall-.035*rise):footZ;
   const fy=air?tuck:footY-m.bodyY*ground;
   const fx=air?(dash?.42:.32*rise-.22*fall):ground*mix(.32,.62,r)*Math.sin(q);
   const ax=air?(dash?.48:-.44*rise-.19*fall): -ground*mix(.32,.65,r)*Math.sin(q);
   const az=air?(dash?-.035*side:-.21*side):ground*.055*side*Math.cos(q);
   const earX=dash?.32:air?(.13*rise-.13*fall):ground*mix(.065,.15,r)*Math.sin(p-.7)+idle*.025*Math.sin(clock*2.6);
   const earZ=-side*.085+ground*.036*Math.sin(p*.5+side)+side*(air?.035:0);
   const l=m.limbs[i];l.fx=mix(l.fx,fx,k);l.fy=mix(l.fy,fy,k);l.fz=mix(l.fz,fz,k);l.arm=mix(l.arm,ax,k);l.armZ=mix(l.armZ,az,k);l.earX=mix(l.earX,earX,1-Math.exp(-dt*10));l.earZ=mix(l.earZ,earZ,1-Math.exp(-dt*10));
 }
 m.previousJump=count;m.previousVy=verticalVelocity;m.previousDash=dash;
 return dash?'공중 대시 중':air?(count===2?'2단 점프': '점프')+(verticalVelocity>=0?' 상승 중':' 하강 중'):landing>.05?'착지 중':speed>.1?(speed>=2.25?'달리기 중':'걷기 중'):'대기 중';
}

const duration=5,rate=120,clips={};
function jumpAt(t){const phase=t%2.3;if(phase<.45||phase>1.25)return {h:0,v:0,count:0};const x=phase-.45;return {h:Math.max(0,4.9*x-6.5*x*x),v:4.9-13*x,count:x<4.9/6.5?1:0};}
for(const mode of ['idle','walk','run','jump']){let m=makeMotionState(),arr=[],speed=mode==='walk'?1.68:mode==='run'?3.5:0;
 for(let i=-rate;i<=duration*rate;i++){const t=Math.max(0,i/rate),j=mode==='jump'&&i>=0?jumpAt(t):{h:0,v:0,count:0};updateMotion(m,1/rate,speed,j.h,j.v,j.count,false,t);if(i>=0)arr.push({m:{...m,limbs:m.limbs.map(l=>({...l}))},j});}clips[mode]=arr;
}
const vec=(x,y,z)=>new T.Vector3(x,y,z),down=vec(0,-1,0),forward=vec(0,0,1);
function oldLocomotion(mode,t){const {m,j}=clips[mode][Math.min(duration*rate,Math.round(t*rate))];original.rig.position.y=j.h+m.bodyY;original.rig.rotation.x=m.tilt;original.rig.rotation.z=m.roll;original.rig.scale.set(m.sx,m.sy,m.sz);
 for(let i=0;i<2;i++){const l=m.limbs[i],foot=original.feet[i],arm=original.arms[i];foot.position.y+=l.fy;foot.position.z+=l.fz;foot.rotation.x=l.fx;arm.rotation.x=l.arm;arm.rotation.z=l.armZ;original.ears[i].rotation.x=l.earX;original.ears[i].rotation.z=l.earZ;}return {m,j};
}
function baseArms(){for(let i=0;i<2;i++){const side=i?1:-1;improved.arms[i].angles(-.10,side*.53,-.10);}}
function newLocomotion(mode,m,j){const active=mode==='walk'||mode==='run',rig=improved.rig;
 rig.position.y=j.h+(active?-.055+.025*Math.sin(m.phase*2)**2:m.bodyY*.45);rig.rotation.x=m.tilt*.7;rig.rotation.z=m.roll*.8;rig.scale.set(m.sx,m.sy,m.sz);
 for(let i=0;i<2;i++){const side=i?1:-1,l=m.limbs[i],arm=improved.arms[i],leg=improved.feet[i];
  arm.angles(l.arm*1.12-.10,side*.53+l.armZ*.85,-.12-Math.abs(l.arm)*.65,.10);
  if(mode==='idle')leg.angles();
  else if(j.count)leg.angles(l.fx*.75,side*.03,-.35-Math.max(0,l.fy)*2,.28);
  else if(active){
   // Solve ankle placement in world space, compensating body roll, squash and bob.
   const q=m.phase+i*Math.PI,travel=mode==='run'?.155:.103,lift=Math.max(0,Math.sin(q))*(mode==='run'?.12:.068),ankle=leg.origin.y-leg.l1-leg.l2;
   rig.updateWorldMatrix(true,false);const goal=rig.worldToLocal(vec(leg.origin.x,ankle+lift,.015+travel*Math.cos(q)));
   const localDown=down.clone().applyQuaternion(rig.getWorldQuaternion(new T.Quaternion()).invert());
   leg.target(goal,forward,localDown);
  }else leg.angles();
  improved.ears[i].rotation.x=l.earX;improved.ears[i].rotation.z=l.earZ;
 }
}
function pose(mode,t){
 resetOld();resetNew();if(mode!=='meditation'&&mode!=='dance'){expression(original,0);expression(improved,0);}left.bench.visible=right.bench.visible=mode==='sit';
 if(mode==='rest'){baseArms();return;}
 if(clips[mode]){const {m,j}=oldLocomotion(mode,t);newLocomotion(mode,m,j);return;}
 if(mode==='meditation'){oldMeditation.apply(t,true);const p=meditationPose(t,true),w=p.weight;improved.rig.position.y=p.lift;improved.rig.rotation.x=p.tilt;improved.rig.rotation.z=p.roll;improved.rig.scale.set(1-p.breath*.4,1+p.breath,1-p.breath*.4);expression(improved,p.eye<.18?0:p.eye<.68?1:2);
  for(let i=0;i<2;i++){const side=i?1:-1,arm=improved.arms[i],leg=improved.feet[i],start=arm.origin.clone().add(vec(side*.15,-.32,.04)),goal=start.lerp(vec(side*.225,.76,.59),w);arm.target(goal,vec(side*.7,-.55,.7),vec(-side*w,-(1-w)-.15,.18));leg.angles(-w*.32,side*w*.08,-w*.38,w*.35);improved.ears[i].rotation.x+=p.earX;improved.ears[i].rotation.z+=side*p.earZ;}return;
 }
 if(mode==='dance'){oldDance.apply(t);const p=dancePose(t);improved.rig.position.set(p.x,p.y,0);improved.rig.rotation.set(p.tilt,p.yaw,p.roll);improved.rig.scale.set(1-p.squash*.45,1+p.squash,1-p.squash*.45);expression(improved,p.smile);
  for(let i=0;i<2;i++){const side=i?1:-1,a=p.arms[i],f=p.feet[i];improved.arms[i].angles(-.14-a*.35,side*(.53+a*1.55),-.12-a*.55,.16);improved.feet[i].angles(-f*2.6,side*f*.25,-f*4.3,f*3.6);improved.ears[i].rotation.z+=side*p.ear+p.roll*.45;improved.ears[i].rotation.x+=p.ear*.5;}return;
 }
 if(mode==='sit'){const w=smooth01(t/.9);original.rig.position.y=.76*w;original.rig.rotation.x=-.055*w;original.rig.scale.set(1+.025*w,1-.035*w,1+.025*w);improved.rig.position.y=.76*w;improved.rig.rotation.x=-.055*w;improved.rig.scale.copy(original.rig.scale);
  for(let i=0;i<2;i++){const side=i?1:-1;original.feet[i].position.z+=.36*w;original.feet[i].position.y-=.055*w;original.feet[i].rotation.x=-.48*w;original.arms[i].rotation.x=-.20*w;original.arms[i].rotation.z=side*.07*w;improved.arms[i].angles(-.1-.45*w,side*(.53-.20*w),-.12-.38*w);improved.feet[i].angles(-1.25*w,side*.05,-.30*w,.65*w);}return;
 }
 if(mode==='reach'){const w=smooth01(t/.8),a=.5+.5*Math.sin((t-.8)*2.1);for(let i=0;i<2;i++){const side=i?1:-1;original.arms[i].position.x-=side*.15*w;original.arms[i].position.y+=.27*w;original.arms[i].position.z+=.35*w;original.arms[i].rotation.x-=.6*w;const limb=improved.arms[i],goal=limb.origin.clone().add(vec(side*.16,-.32,.04)).lerp(vec(side*(.31+.10*a),.89+.06*a,.59),w);limb.target(goal,vec(side*.7,-.4,.7),vec(-side*.15,-.15,1));}return;}
}
let mode='rest',playing=false,elapsed=0,last=performance.now(),view='both',showBones=false,dirty=true;
const label=$('time'),scrub=$('scrub'),play=$('play');
function updateUi(){scrub.value=elapsed.toFixed(3);label.textContent=elapsed.toFixed(2)+' / 5.00초';play.textContent=playing?'일시정지':'재생';}
$('mode').addEventListener('change',e=>{mode=e.target.value;elapsed=0;playing=mode!=='rest';dirty=true;updateUi();});
play.onclick=()=>{if(mode==='rest'){$('mode').value=mode='walk';elapsed=0;dirty=true;}if(elapsed>=5)elapsed=0;playing=!playing;updateUi();};
$('reset').onclick=()=>{elapsed=0;playing=false;dirty=true;updateUi();};
scrub.oninput=()=>{elapsed=Number(scrub.value);playing=false;dirty=true;updateUi();};
$('view').onchange=e=>{view=e.target.value;stage.dataset.view=view;};
$('bones').onchange=e=>{showBones=e.target.checked;for(const l of [...improved.arms,...improved.feet])l.showJoints(showBones);};
document.querySelectorAll('[data-angle]').forEach(b=>b.onclick=()=>{const a=Number(b.dataset.angle)*Math.PI/180,d=camera.position.distanceTo(controls.target);camera.position.set(Math.sin(a)*d,1.70,Math.cos(a)*d);controls.update();});
let width=0,height=0;
function frame(now){const dt=Math.min(.10,Math.max(0,(now-last)/1000));last=now;if(playing){elapsed+=dt*Number($('speed').value);if(elapsed>=5){if($('loop').checked)elapsed%=5;else{elapsed=5;playing=false;}}dirty=true;updateUi();}
 if(dirty){pose(mode,elapsed);dirty=false;}
 const w=Math.max(1,stage.clientWidth),h=Math.max(1,stage.clientHeight);if(w!==width||h!==height){renderer.setSize(w,h,false);width=w;height=h;}
 controls.update();renderer.setScissorTest(true);
 function draw(env,x,w){renderer.setViewport(x,0,w,h);renderer.setScissor(x,0,w,h);camera.aspect=w/h;camera.fov=Math.max(36,2*Math.atan(Math.tan(14*Math.PI/180)/camera.aspect)*180/Math.PI);camera.updateProjectionMatrix();renderer.render(env.scene,camera);}
 if(view==='both'){const a=Math.floor(w/2);draw(left,0,a);draw(right,a,w-a);}else draw(view==='old'?left:right,0,w);
 renderer.setScissorTest(false);requestAnimationFrame(frame);
}
$('armLength').textContent=LIMB_SPEC.armLength.toFixed(4);$('legLength').textContent=LIMB_SPEC.legLength.toFixed(4);$('loading').hidden=true;updateUi();requestAnimationFrame(frame);
