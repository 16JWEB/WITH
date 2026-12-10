// Mobile prototype based on existing limb-preview-test.js reference snapshot, not current live model.
function mesh(geo,material,parent,x=0,y=0,z=0){const m=new T.Mesh(geo,material);m.position.set(x,y,z);parent.add(m);return m;}
export function reference(T,scene,renderer){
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
const RINGS=48,SEGS=64;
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