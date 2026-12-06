// High quality game house rebuild, stage 3. Admin winter only.
// Stage 2: deterministic multi-scale wood grain, knots, pores and matching height maps.
// Generated once per material set; no downloads, extra render passes or frame updates.
export function gameHouseWoodPixels(size=512,vertical=false){
 const color=new Uint8Array(size*size*4),height=new Uint8Array(size*size*4);
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const knots=[[.17,.23,.035,.082],[.72,.62,.047,.11],[.42,.88,.025,.064]];
 for(let j=0;j<size;j++)for(let i=0;i<size;i++){
  const u=(vertical?j:i)/size,v=(vertical?i:j)/size;
  let warp=.018*Math.sin(u*6.283*2+.8*Math.sin(v*6.283))+.008*Math.sin(u*6.283*5+v*12.566);
  let knot=0;
  for(const [ku,kv,rx,ry] of knots){
   const dx=(u-ku)/ry,dy=(v-kv)/rx,r=Math.hypot(dx,dy),env=Math.exp(-r*r*.9);
   warp+=.026*Math.sign(dy)*env*(1-Math.exp(-r*2));
   knot+=env*(.55+.45*Math.cos(r*12));
  }
  const q=v+warp,grain=.5+.5*Math.sin(q*6.283*24+1.3*Math.sin(u*6.283*3));
  const fine=.5+.5*Math.sin(q*6.283*83+.55*Math.sin(u*6.283*9));
  const pores=.5+.5*Math.sin(q*6.283*151+Math.sin(u*6.283*17));
  const hash=Math.imul(i+1,374761393)^Math.imul(j+1,668265263);
  const noise=((hash^(hash>>>13))>>>0)%101/100-.5;
  const dark=Math.pow(grain,8)*19+Math.pow(fine,9)*9+Math.pow(pores,10)*4+knot*25;
  const light=225+8*Math.sin(q*6.283*5)+7*Math.sin(q*6.283*11+u*6.283)-dark+noise*6;
  const bump=128-34*Math.pow(grain,7)-12*Math.pow(fine,8)-9*knot+noise*7;
  const k=(j*size+i)*4;
  color[k]=clamp(Math.round(light+8),0,255);color[k+1]=clamp(Math.round(light),0,255);color[k+2]=clamp(Math.round(light-8),0,255);color[k+3]=255;
  height[k]=height[k+1]=height[k+2]=clamp(Math.round(bump),0,255);height[k+3]=255;
 }
 return {color,height,size};
}
function woodTextures(T,compact,vertical){
 const p=gameHouseWoodPixels(compact?256:512,vertical);
 function tex(data,srgb){
  const t=new T.DataTexture(data,p.size,p.size,T.RGBAFormat);if(srgb)t.colorSpace=T.SRGBColorSpace;
  t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(vertical?1:2,vertical?2:1);t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=compact?2:4;t.needsUpdate=true;return t;
 }
 return {map:tex(p.color,true),bumpMap:tex(p.height,false)};
}
// A continuous closed snow blanket with a rounded rim and subtle downhill drifts.
// Coordinates are in local house metres. No collision footprint changes.
export function gameHouseSnowSurface(spec,compact=false){
 const nx=compact?64:96,nz=compact?32:48,positions=[],uv=[],indices=[];
 const wx=spec.roofHalfWidth+.09,wz=spec.roofHalfDepth;
 const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
 const roof=x=>spec.ridge-2.60*Math.pow(Math.abs(x)/spec.roofHalfWidth,1.14);
 for(let layer=0;layer<2;layer++)for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
  const u=i/nx,v=j/nz,x=(u*2-1)*wx,z=(v*2-1)*wz;
  const edge=Math.min(smooth((wx-Math.abs(x))/.44),smooth((wz-Math.abs(z))/.40));
  const drifts=.035*Math.sin(z*2.8+.35*Math.cos(x*.9))+.018*Math.sin(z*5.2+x*.8);
  const ridge=.065*Math.exp(-x*x/.70),base=roof(x)+.04;
  const y=layer===0?base+.065+edge*(.28+ridge+drifts)+.035*Math.sin(z*2.4)*edge:base-.035;
  positions.push(x,y,z);uv.push(u,v);
 }
 const stride=nx+1,N=stride*(nz+1);
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
  const a=j*stride+i,b=a+1,c=a+stride,d=c+1;
  indices.push(a,c,b,b,c,d,N+a,N+b,N+c,N+b,N+d,N+c);
 }
 const rim=[];for(let i=0;i<=nx;i++)rim.push(i);for(let j=1;j<=nz;j++)rim.push(j*stride+nx);
 for(let i=nx-1;i>=0;i--)rim.push(nz*stride+i);for(let j=nz-1;j>0;j--)rim.push(j*stride);
 for(let i=0;i<rim.length;i++){const a=rim[i],b=rim[(i+1)%rim.length];indices.push(a,b,N+a,b,N+b,N+a);}
 return {positions,uv,indices};
}
function snowGeometry(T,s,compact){
 const a=gameHouseSnowSurface(s,compact),g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(a.positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(a.uv,2));g.setIndex(a.indices);g.computeVertexNormals();g.computeBoundingSphere();return g;
}

export const GAME_HOUSE_SPEC=Object.freeze({id:'east-north',width:9.3,depth:7.8,wallTop:4.68,ridge:7.10,roofHalfWidth:5.32,roofHalfDepth:4.82,doorZ:4.34,frontZ:6.35,doorWidth:2.12,doorHeight:2.95});
export function gameHouseDoor(p){
 const s=GAME_HOUSE_SPEC;return {id:s.id,x:p.x,z:p.z+s.doorZ,front:{x:p.x,z:p.z+s.frontZ},heading:Math.PI,side:1,labelY:3.55,pickHeight:s.doorHeight,pickWidth:s.doorWidth};
}
export function gameHouseObstacles(p){
 const s=GAME_HOUSE_SPEC,out=[];
 for(const dx of [-3.85,-2.31,-.77,.77,2.31,3.85])for(const dz of [-3.15,-1.575,0,1.575,3.15]){
  const cameraSpheres=dx===-.77&&dz===0?[
   ...[-2.65,0,2.65].flatMap(x=>[-2,2].flatMap(z=>[1.7,3.55].map(y=>({x:p.x+x,y,z:p.z+z,r:2.35})))),
   ...[-2.3,0,2.3].map(x=>({x:p.x+x,y:5.1,z:p.z,r:2.5})),{x:p.x,y:6.35,z:p.z,r:1.45}
  ]:[];
  out.push({x:p.x+dx,z:p.z+dz,r:1.18,h:s.wallTop,cameraSpheres});
 }
 return out;
}
export function buildGameHouse(T,p,compact=false){
 const s=GAME_HOUSE_SPEC,group=new T.Group();group.name='WITH Game House · stage 3';group.position.set(p.x,0,p.z);
 const standard=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.8,...extra});
 const wood=woodTextures(T,compact,false),logWood=woodTextures(T,compact,true);
 const timber=(color,tex=wood,amount=.027)=>standard(color,{...tex,bumpScale:amount,roughness:.58});
 const mats={wall:timber(0xa36a3d),log:timber(0xc38a53,logWood,.037),logAlt:timber(0xa96c3c,logWood,.034),beam:timber(0x825031,wood,.022),roof:timber(0x65402d,wood,.021),snow:standard(0xf8faff,{roughness:.83}),stone:standard(0x9298aa),brick:standard(0x94665b),door:timber(0xa34330,wood,.018),doorTrim:timber(0xc28b54,wood,.018),glass:standard(0xffd38a,{emissive:0xffb45c,emissiveIntensity:.70,roughness:.36}),dark:standard(0x623b24),seam:standard(0x60351f,{roughness:.91}),metal:standard(0xc49a53,{metalness:.5,roughness:.34})};
 const box=new T.BoxGeometry(1,1,1),orb=new T.SphereGeometry(1,compact?12:18,compact?8:12),cyl=new T.CylinderGeometry(1,1,1,compact?10:16),dummy=new T.Object3D(),batches=new Map();
 function instance(key,geo,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0){
  const id=key+(geo===box?'_box':geo===orb?'_orb':'_log');if(!batches.has(id))batches.set(id,{key,geo,items:[]});batches.get(id).items.push([x,y,z,sx,sy,sz,rx,ry,rz]);
 }
 const B=(key,...a)=>instance(key,box,...a),O=(key,...a)=>instance(key,orb,...a),L=(key,...a)=>instance(key,cyl,...a);
 function mesh(geo,key,x=0,y=0,z=0){const o=new T.Mesh(geo,mats[key]);o.position.set(x,y,z);o.castShadow=key!=='glass';o.receiveShadow=true;group.add(o);return o;}
 function shapeMesh(shape,key,depth,x,y,z,bevel=.035){return mesh(new T.ExtrudeGeometry(shape,{depth,bevelEnabled:bevel>0,bevelThickness:bevel,bevelSize:bevel,bevelSegments:3,curveSegments:16,steps:1}),key,x,y,z);}
 function arch(width,height){const r=width/2,q=new T.Shape();q.moveTo(-r,0);q.lineTo(r,0);q.lineTo(r,height-r);q.absarc(0,height-r,r,0,Math.PI,false);q.closePath();return q;}
 // Foundation and rounded log walls. Shallow entry apron preserves flat navigation.
 B('stone',0,.16,0,9.72,.32,8.18);B('wall',0,(.32+s.wallTop)/2,0,s.width,s.wallTop-.32,s.depth);
 B('stone',0,.035,4.55,3.35,.07,1.38);B('stone',0,.065,4.20,2.94,.13,.78);
 for(let row=0;row<13;row++){const y=.51+row*.325,k=row%3===0?'logAlt':'log';
  for(const face of [-1,1]){
   L(k,0,y,face*3.91,.172,9.36,.137,0,0,Math.PI/2);
   L(k,face*4.66,y,0,.137,7.85,.172,Math.PI/2,0,0);
   if(row<12){
    B('seam',0,y+.163,face*3.911,9.22,.019,.038);
    B('seam',face*4.661,y+.163,0,.038,.019,7.68);
   }
  }
 }
 for(const x of [-4.60,4.60])for(const z of [-3.85,3.85]){B('beam',x,2.48,z,.23,4.34,.23);B('doorTrim',x,.39,z,.32,.14,.32);}
 // Curved, solid gable and bevelled roof profiles, separately layered timber and snow.
 const roofY=x=>s.ridge-2.60*Math.pow(Math.abs(x)/s.roofHalfWidth,1.14);
 const gable=new T.Shape();gable.moveTo(-4.65,s.wallTop-.12);gable.lineTo(4.65,s.wallTop-.12);
 for(let i=0;i<=40;i++){const x=4.65-i*9.3/40;gable.lineTo(x,roofY(x)-.16);}gable.closePath();shapeMesh(gable,'wall',7.8,0,0,-3.9,0);
 for(let row=0;row<7;row++){const y=4.78+row*.30,half=s.roofHalfWidth*Math.pow(Math.max(0,(s.ridge-y-.14)/2.60),1/1.14);
  if(half>.25)for(const face of [-1,1])L(row%3===0?'logAlt':'log',0,y,face*3.92,.163,2*Math.min(4.6,half),.105,0,0,Math.PI/2);
 }
 function roofProfile(offset,thickness,key,depth){
  const q=new T.Shape();for(let i=0;i<=64;i++){const x=-s.roofHalfWidth+i*2*s.roofHalfWidth/64,y=roofY(x)+offset;if(i===0)q.moveTo(x,y);else q.lineTo(x,y);}
  for(let i=64;i>=0;i--){const x=-s.roofHalfWidth+i*2*s.roofHalfWidth/64;q.lineTo(x,roofY(x)+offset-thickness);}q.closePath();
  return shapeMesh(q,key,depth,0,0,-depth/2,key==='snow'?.10:.045);
 }
 roofProfile(.04,.23,'roof',9.36);
 const blanket=mesh(snowGeometry(T,s,compact),'snow');blanket.name='Continuous rounded roof snow blanket';
 for(const face of [-1,1])for(let i=0;i<24;i++){
  const x=-5.25+i*10.5/24,x2=x+10.5/24,mid=(x+x2)/2,y=(roofY(x)+roofY(x2))/2,angle=Math.atan2(roofY(x2)-roofY(x),x2-x);
  B('beam',mid,y-.13,face*4.72,Math.hypot(x2-x,roofY(x2)-roofY(x))+.035,.19,.15,0,0,angle);
  // The continuous snow blanket supplies the rim; avoid disconnected snow beads.
 }
 for(const side of [-1,1]){B('beam',side*5.18,roofY(5.18)-.15,0,.17,.23,9.4);
  // Thick continuous rolled eaves are part of the roof snow surface.
 }
 // Masonry chimney and snow cap with inset mouth.
 const cx=-2.8,cz=-1.45,base=roofY(cx)-.12,top=7.58;
 B('brick',cx,(base+top)/2,cz,.93,top-base,.92);
 for(let y=base+.24;y<top-.16;y+=.30)B('stone',cx,y,cz,.97,.035,.96);
 B('brick',cx,top-.06,cz,1.12,.22,1.1);B('dark',cx,top+.055,cz,.71,.035,.70);
 // Continuous soft snow cap with a genuine central opening.
 const cap=new T.Shape();
 function roundedRect(q,x,y,r){q.moveTo(-x+r,-y);q.lineTo(x-r,-y);q.quadraticCurveTo(x,-y,x,-y+r);q.lineTo(x,y-r);q.quadraticCurveTo(x,y,x-r,y);q.lineTo(-x+r,y);q.quadraticCurveTo(-x,y,-x,y-r);q.lineTo(-x,-y+r);q.quadraticCurveTo(-x,-y,-x+r,-y);q.closePath();}
 roundedRect(cap,.57,.56,.15);const hole=new T.Path();roundedRect(hole,.32,.31,.07);cap.holes.push(hole);
 const capMesh=shapeMesh(cap,'snow',.16,cx,top+.035,cz,.10);capMesh.rotation.x=-Math.PI/2;capMesh.name='Rounded chimney snow cap';
 // Large framed windows on all four sides, warm inset glazing and snow sills.
 function window(x,y,z){
  const face=z>0?1:-1;
  B('dark',x,y,z,2.60,2.08,.16);B('glass',x,y,z+face*.105,2.30,1.81,.09);
  for(const dx of [-1.23,0,1.23])B('beam',x+dx,y,z+face*.19,dx===0?.09:.17,2.06,.17);
  for(const dy of [-.96,0,.96])B('doorTrim',x,y+dy,z+face*.18,2.54,dy===0?.09:.16,.17);
  B('beam',x,y-1.10,z+face*.20,2.75,.18,.43);O('snow',x,y-1.02,z+face*.25,1.37,.105,.24);
 }
 for(const z of [-4.02,4.02])for(const x of [-2.93,2.93])window(x,2.20,z);
 for(const side of [-1,1])for(const z of [-1.75,1.75]){
  const x=side*4.76;B('dark',x,2.18,z,.15,2.04,2.12);B('glass',x+side*.10,2.18,z,.075,1.79,1.88);
  for(const dz of [-1.01,0,1.01])B('beam',x+side*.16,2.18,z+dz,.15,2.04,dz===0?.09:.15);
  for(const dy of [-.94,0,.94])B('doorTrim',x+side*.16,2.18+dy,z,.16,dy===0?.09:.14,2.10);
  B('beam',x+side*.20,1.11,z,.42,.18,2.28);O('snow',x+side*.22,1.19,z,.23,.10,1.11);
 }
 // Arched red door, layered frame, inset arched glazing and brass knob.
 shapeMesh(arch(2.38,3.17),'beam',.12,0,.24,3.99,.065);shapeMesh(arch(2.12,2.95),'doorTrim',.10,0,.29,4.07,.045);
 shapeMesh(arch(1.86,2.76),'door',.08,0,.34,4.14,.035);shapeMesh(arch(1.04,1.12),'glass',.045,0,1.66,4.24,.018);
 B('doorTrim',0,2.10,4.31,.075,.91,.06);B('doorTrim',0,2.08,4.31,1.04,.075,.06);
 for(const x of [-.60,-.30,.30,.60])B('beam',x,.96,4.245,.029,1.19,.035);
 O('metal',-.65,1.36,4.31,.09,.09,.075);
 // Rounded snow ledge over the entry arch, kept below the future marquee.
 const ar=1.15,ay=2.27;
 for(let i=0;i<=18;i++){
  const a=i*Math.PI/18;
  O('snow',Math.cos(a)*ar,ay+Math.sin(a)*ar,4.14,.17,.115,.15,0,0,a-Math.PI/2);
 }
 // Stage 3 marquee is an independent 3D assembly; stage 2 materials remain unchanged.
 group.add(buildGameHouseMarquee(T,compact));
 for(const {key,geo,items} of batches.values()){
  const o=new T.InstancedMesh(geo,mats[key],items.length);o.name='Game house '+key;o.castShadow=key!=='glass';o.receiveShadow=true;
  items.forEach(([x,y,z,sx,sy,sz,rx,ry,rz],i)=>{dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.rotation.set(rx,ry,rz);dummy.updateMatrix();o.setMatrixAt(i,dummy.matrix);});
  o.instanceMatrix.needsUpdate=true;o.computeBoundingSphere();group.add(o);
 }
 return {root:group,obstacles:gameHouseObstacles(p),door:gameHouseDoor(p)};
}

// Stage 3: sculpted arcade marquee. All glyphs are solid rounded vector strokes,
// not a billboard or a raster label. No font downloads or real-time lights.
export const GAME_HOUSE_MARQUEE=Object.freeze({
 main:{x:0,y:4.48,z:4.16,w:6.24,h:1.17},
 sub:{x:0,y:3.90,z:4.39,w:3.85,h:.51},
 pad:{x:0,y:5.73,z:4.22,w:2.80,h:1.29},
 upperStars:{x:1.91,y:5.44}, lowerStars:{x:1.66,y:3.90}
});
const GLYPHS={
 '게':[[[.09,.79],[.45,.79],[.45,.19]],[[.64,.90],[.64,.10]],[[.47,.51],[.64,.51]],[[.86,.90],[.86,.10]]],
 '임':[[[.35,.88],[.49,.84],[.54,.71],[.49,.59],[.35,.55],[.20,.59],[.15,.71],[.20,.84],[.35,.88]],[[.79,.91],[.79,.54]],[[.22,.40],[.79,.40],[.79,.10],[.22,.10],[.22,.40]]],
 '하':[[[.23,.88],[.46,.88]],[[.09,.74],[.59,.74]],[[.34,.60],[.49,.55],[.53,.40],[.49,.25],[.34,.20],[.19,.25],[.15,.40],[.19,.55],[.34,.60]],[[.72,.91],[.72,.10]],[[.72,.53],[.91,.53]]],
 '우':[[[.50,.92],[.69,.88],[.78,.76],[.69,.64],[.50,.60],[.31,.64],[.22,.76],[.31,.88],[.50,.92]],[[.10,.44],[.90,.44]],[[.50,.44],[.50,.10]]],
 '스':[[[.13,.43],[.49,.87],[.87,.43]],[[.10,.15],[.90,.15]]],
 'G':[[[.87,.82],[.65,.94],[.28,.90],[.10,.71],[.10,.29],[.28,.10],[.66,.08],[.88,.25],[.88,.51],[.53,.51]]],
 'A':[[[.06,.09],[.50,.92],[.94,.09]],[[.23,.39],[.77,.39]]],
 'M':[[[.08,.09],[.08,.91],[.50,.44],[.92,.91],[.92,.09]]],
 'E':[[[.88,.91],[.12,.91],[.12,.09],[.88,.09]],[[.12,.51],[.74,.51]]],
 'H':[[[.12,.09],[.12,.91]],[[.88,.09],[.88,.91]],[[.12,.50],[.88,.50]]],
 'O':[[[.50,.92],[.77,.86],[.90,.68],[.90,.32],[.77,.14],[.50,.08],[.23,.14],[.10,.32],[.10,.68],[.23,.86],[.50,.92]]],
 'U':[[[.10,.91],[.10,.29],[.22,.12],[.50,.08],[.78,.12],[.90,.29],[.90,.91]]],
 'S':[[[.88,.82],[.72,.91],[.30,.91],[.12,.77],[.14,.60],[.32,.52],[.72,.48],[.88,.34],[.86,.18],[.69,.09],[.28,.09],[.10,.18]]]
};
export function gameHouseLetterLayout(text,width,height,cx,cy){
 const chars=Array.from(text),units=chars.reduce((n,c)=>n+(c===' '?.50:1),0);
 const step=width/units,paths=[];let x=cx-width/2;
 for(const c of chars){
  if(c===' '){x+=step*.50;continue;}
  const glyph=GLYPHS[c];if(!glyph)throw Error('Missing marquee glyph: '+c);
  for(const stroke of glyph)paths.push(stroke.map(([u,v])=>[x+step*(.065+.87*u),cy+height*(v-.5)]));
  x+=step;
 }
 return paths;
}
export function buildGameHouseMarquee(T,compact=false){
 const root=new T.Group();root.name='Game house · sculpted neon marquee';
 const s=GAME_HOUSE_MARQUEE;
 const basic=color=>new T.MeshBasicMaterial({color,toneMapped:false});
 const standard=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.36,metalness:.12,...extra});
 const mats={shell:standard(0x46215d),purple:standard(0x49206a,{emissive:0x42116d,emissiveIntensity:.45}),trim:standard(0x902bc5,{metalness:.35}),neon:basic(0xf348ff),white:basic(0xfff8ff),gold:basic(0xffd16a),goldCore:basic(0xfff1b2),goldBody:standard(0xe5a744,{metalness:.25}),pad:standard(0x4c286e),padEdge:standard(0xd78a43,{metalness:.28}),dpad:standard(0xffe3ba,{emissive:0xffb96a,emissiveIntensity:.35}),dark:standard(0x301840)};
 const seg=compact?10:18;
 function add(geo,mat,x=0,y=0,z=0){const mesh=new T.Mesh(geo,mat);mesh.position.set(x,y,z);root.add(mesh);return mesh;}
 function rounded(w,h,r){const q=new T.Shape(),x=w/2,y=h/2;r=Math.min(r,x,y);
  q.moveTo(-x+r,-y);q.lineTo(x-r,-y);q.quadraticCurveTo(x,-y,x,-y+r);q.lineTo(x,y-r);q.quadraticCurveTo(x,y,x-r,y);q.lineTo(-x+r,y);q.quadraticCurveTo(-x,y,-x,y-r);q.lineTo(-x,-y+r);q.quadraticCurveTo(-x,-y,-x+r,-y);q.closePath();return q;
 }
 function solid(q,mat,x,y,z,depth,bevel=.035){return add(new T.ExtrudeGeometry(q,{depth,bevelEnabled:bevel>0,bevelThickness:bevel,bevelSize:bevel,bevelSegments:compact?2:3,curveSegments:seg,steps:1}),mat,x,y,z);}
 function panel(a,r){solid(rounded(a.w,a.h,r),mats.shell,a.x,a.y,a.z,.17,.065);solid(rounded(a.w-.12,a.h-.12,r-.04),mats.trim,a.x,a.y,a.z+.18,.055,.028);solid(rounded(a.w-.24,a.h-.24,r-.08),mats.purple,a.x,a.y,a.z+.235,.045,.025);}
 function tubeOutline(q,mat,x,y,z,r){
  const pts=q.getPoints(compact?8:14);if(pts[0].distanceTo(pts[pts.length-1])<1e-6)pts.pop();
  const curve=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(p.x,p.y,0)),true,'centripetal');
  return add(new T.TubeGeometry(curve,compact?100:160,r,compact?6:10,true),mat,x,y,z);
 }
 // Physical light channels set into the sign's thick rounded housing.
 panel(s.main,.50);panel(s.sub,.22);
 tubeOutline(rounded(s.main.w-.15,s.main.h-.15,.43),mats.neon,0,s.main.y,s.main.z+.30,.038);
 tubeOutline(rounded(s.sub.w-.13,s.sub.h-.13,.16),mats.neon,0,s.sub.y,s.sub.z+.30,.025);
 // The gamepad silhouette uses hand-drawn cubic curves: shoulder bulges and two rounded grips.
 function padShape(scale=1){
  const q=new T.Shape(),P=(x,y)=>[x*scale,y*scale];
  q.moveTo(...P(-.52,.43));
  q.bezierCurveTo(...P(-.79,.67),...P(-1.13,.61),...P(-1.30,.27));
  q.bezierCurveTo(...P(-1.46,-.05),...P(-1.56,-.49),...P(-1.30,-.62));
  q.bezierCurveTo(...P(-1.07,-.76),...P(-.76,-.43),...P(-.52,-.29));
  q.bezierCurveTo(...P(-.32,-.19),...P(.32,-.19),...P(.52,-.29));
  q.bezierCurveTo(...P(.76,-.43),...P(1.07,-.76),...P(1.30,-.62));
  q.bezierCurveTo(...P(1.56,-.49),...P(1.46,-.05),...P(1.30,.27));
  q.bezierCurveTo(...P(1.13,.61),...P(.79,.67),...P(.52,.43));
  q.bezierCurveTo(...P(.26,.35),...P(-.26,.35),...P(-.52,.43));q.closePath();return q;
 }
 solid(padShape(),mats.padEdge,0,s.pad.y,s.pad.z,.24,.075);
 solid(padShape(.90),mats.pad,0,s.pad.y,s.pad.z+.25,.13,.055);
 tubeOutline(padShape(.96),mats.gold,0,s.pad.y,s.pad.z+.36,.057);
 tubeOutline(padShape(.96),mats.goldCore,0,s.pad.y,s.pad.z+.393,.025);
 // Rounded, raised D-pad with bevelled corners; separate face buttons.
 const d=new T.Shape(),a=.105,b=.30;
 d.moveTo(-a,b);d.lineTo(a,b);d.lineTo(a,a);d.lineTo(b,a);d.lineTo(b,-a);d.lineTo(a,-a);d.lineTo(a,-b);d.lineTo(-a,-b);d.lineTo(-a,-a);d.lineTo(-b,-a);d.lineTo(-b,a);d.lineTo(-a,a);d.closePath();
 solid(d,mats.dpad,-.77,s.pad.y-.015,s.pad.z+.42,.085,.045);
 const buttonGeo=new T.CylinderGeometry(.126,.145,.105,compact?16:24);
 const buttonColors=[0x3ad6a4,0xff9d36,0xffd34b,0x45a6ff];
 for(let i=0;i<4;i++){
  const angle=Math.PI/2-i*Math.PI/2,x=.77+.235*Math.cos(angle),y=s.pad.y-.015+.235*Math.sin(angle);
  const button=add(buttonGeo,standard(buttonColors[i],{emissive:buttonColors[i],emissiveIntensity:.23,roughness:.28}),x,y,s.pad.z+.465);button.rotation.x=Math.PI/2;
 }
 for(const x of [-.18,.18])solid(rounded(.15,.105,.05),mats.dark,x,s.pad.y-.045,s.pad.z+.397,.035,.012);
 function starShape(r){const q=new T.Shape();for(let i=0;i<10;i++){const a=Math.PI/2+i*Math.PI/5,k=i%2?r*.46:r,x=k*Math.cos(a),y=k*Math.sin(a);if(i===0)q.moveTo(x,y);else q.lineTo(x,y);}q.closePath();return q;}
 function star(x,y,z,r){solid(starShape(r),mats.goldBody,x,y,z,.09,.025);solid(starShape(r*.84),mats.gold,x,y,z+.10,.035,.016);}
 for(const side of [-1,1]){star(side*s.upperStars.x,s.upperStars.y,4.27,.34);star(side*s.lowerStars.x,s.lowerStars.y,4.71,.15);}
 // Batched round solid strokes: cylinders and caps are genuine 3D letter meshes.
 function letters(text,width,height,cx,cy,z,r,mat){
  const paths=gameHouseLetterLayout(text,width,height,cx,cy),segments=[],caps=[];
  for(const p of paths){for(const [x,y] of p)caps.push([x,y]);for(let i=1;i<p.length;i++){const [x,y]=p[i-1],[u,v]=p[i],len=Math.hypot(u-x,v-y);if(len>1e-6)segments.push([(x+u)/2,(y+v)/2,len,Math.atan2(v-y,u-x)-Math.PI/2]);}}
  const dummy=new T.Object3D();
  const shafts=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,seg),mat,segments.length);
  segments.forEach(([x,y,len,angle],i)=>{dummy.position.set(x,y,z);dummy.rotation.set(0,0,angle);dummy.scale.set(r,len,r*.70);dummy.updateMatrix();shafts.setMatrixAt(i,dummy.matrix);});
  const ends=new T.InstancedMesh(new T.SphereGeometry(1,seg,compact?6:10),mat,caps.length);
  caps.forEach(([x,y],i)=>{dummy.position.set(x,y,z);dummy.rotation.set(0,0,0);dummy.scale.set(r,r,r*.70);dummy.updateMatrix();ends.setMatrixAt(i,dummy.matrix);});
  for(const mesh of [shafts,ends]){mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();root.add(mesh);}
 }
 letters('게임 하우스',5.23,.79,0,s.main.y,s.main.z+.335,.067,mats.white);
 letters('GAME HOUSE',2.77,.245,0,s.sub.y,s.sub.z+.335,.021,mats.goldCore);
 // Small additive halos around the physical neon only, one shared radial texture.
 const n=64,data=new Uint8Array(n*n*4);
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){const r=Math.hypot((i+.5)/n*2-1,(j+.5)/n*2-1),k=(j*n+i)*4;data[k]=data[k+1]=data[k+2]=255;data[k+3]=Math.round(255*Math.pow(Math.max(0,1-r),2.2));}
 const map=new T.DataTexture(data,n,n,T.RGBAFormat);map.needsUpdate=true;map.magFilter=T.LinearFilter;map.minFilter=T.LinearFilter;
 const geo=new T.PlaneGeometry(1,1);
 function halo(x,y,z,w,h,color,opacity){const material=new T.MeshBasicMaterial({color,map,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});const m=add(geo,material,x,y,z);m.scale.set(w,h,1);}
 halo(0,s.main.y,4.13,7.5,2.4,0xcf38ff,.25);halo(0,s.pad.y,4.15,3.8,2.0,0xffb04d,.26);
 // Three golden accent rays above the controller, leave the ridge free for stage 4 ribbon.
 const rayGeo=new T.CapsuleGeometry(.045,.19,compact?4:6,seg);
 for(const [x,y,a] of [[-.27,6.43,.47],[0,6.51,0],[.27,6.43,-.47]]){const r=add(rayGeo,mats.goldCore,x,y,4.49);r.rotation.z=a;}
 return root;
}
