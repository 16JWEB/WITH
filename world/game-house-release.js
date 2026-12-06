// High quality game house rebuild, stage 7. Admin winter only.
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
  const lip=.055*(1-edge),scallop=.025*(1-edge)*Math.cos(z*3.6+x*2.5);
  const y=layer===0?base+.115+edge*(.235+ridge+drifts)+.035*Math.sin(z*2.4)*edge+lip+scallop:base-.035-lip*.65;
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
 const s=GAME_HOUSE_SPEC;return {id:s.id,x:p.x,z:p.z+s.doorZ,front:{x:p.x,z:p.z+s.frontZ},heading:Math.PI,side:1,labelY:3.37,pickHeight:s.doorHeight,pickWidth:s.doorWidth};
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
export function buildGameHouse(T,p,compact=false,{winter=true}={}){
 const s=GAME_HOUSE_SPEC,group=new T.Group();group.name=winter?'WITH Game House · stage 7':'WITH Game House · meadow';group.position.set(p.x,0,p.z);
 const standard=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.8,...extra});
 const wood=woodTextures(T,compact,false),logWood=woodTextures(T,compact,true);
 const timber=(color,tex=wood,amount=.027)=>standard(color,{...tex,bumpScale:amount,roughness:.58});
 const mats={wall:timber(0xa36a3d),log:timber(0xc38a53,logWood,.037),logAlt:timber(0xa96c3c,logWood,.034),beam:timber(0x825031,wood,.022),roof:timber(winter?0x65402d:0x42684f,wood,.021),snow:standard(0xf8faff,{roughness:.83}),stone:standard(winter?0x9298aa:0xaaa394),brick:standard(0x94665b),door:timber(winter?0xa34330:0x815332,wood,.018),doorTrim:timber(0xc28b54,wood,.018),glass:standard(0xffd38a,{emissive:0xffb45c,emissiveIntensity:.70,roughness:.36}),dark:standard(0x623b24),seam:standard(0x60351f,{roughness:.91}),metal:standard(0xc49a53,{metalness:.5,roughness:.34})};
 applyGameHouseSurfaceLight(T,mats,p);
 const box=new T.BoxGeometry(1,1,1),orb=new T.SphereGeometry(1,compact?12:18,compact?8:12),cyl=new T.CylinderGeometry(1,1,1,compact?10:16),dummy=new T.Object3D(),batches=new Map();
 function instance(key,geo,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0){
  if(key==='snow'&&!winter)return;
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
 if(winter){const blanket=mesh(snowGeometry(T,s,compact),'snow');blanket.name='Continuous rounded roof snow blanket';}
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
 if(winter){const capMesh=shapeMesh(cap,'snow',.16,cx,top+.035,cz,.10);capMesh.rotation.x=-Math.PI/2;capMesh.name='Rounded chimney snow cap';}
 // Large framed windows on all four sides, warm inset glazing and snow sills.
 function window(x,y,z){
  const face=z>0?1:-1;
  B('dark',x,y,z,2.60,2.08,.16);B('glass',x,y,z+face*.105,2.30,1.81,.09);
  for(const dx of [-1.23,0,1.23])B('beam',x+dx,y,z+face*.19,dx===0?.09:.17,2.06,.17);
  for(const dy of [-.96,0,.96])B('doorTrim',x,y+dy,z+face*.18,2.54,dy===0?.09:.16,.17);
  B('beam',x,y-1.10,z+face*.20,2.75,.18,.43);O('snow',x,y-1.02,z+face*.25,1.37,.105,.24);
 }
 for(const z of [-4.02,4.02])for(const x of [-2.93,2.93])window(x,2.20,z);
 // Framed timber canopy and continuous snow profile above each facade window.
 const windowHood=new T.Shape();windowHood.moveTo(-1.42,0);windowHood.lineTo(1.42,0);
 windowHood.bezierCurveTo(1.47,.11,1.21,.18,.91,.20);windowHood.bezierCurveTo(.32,.27,-.32,.27,-.91,.20);windowHood.bezierCurveTo(-1.21,.18,-1.47,.11,-1.42,0);windowHood.closePath();
 for(const x of [-2.93,2.93])for(const face of [-1,1]){
  B('beam',x,3.34,face*4.10,2.91,.14,.35);
  if(winter)shapeMesh(windowHood,'snow',.32,x,3.40,face*4.10-.16,.045);
 }
 // A tiny in-window arcade vignette, layered ahead of the opaque warm pane
 // but behind the mullions. This is decorative, not a second live interior.
 const displayMat=standard(0x603483,{emissive:0x5e2080,emissiveIntensity:.56,roughness:.43});
 const screenGeo=new T.BoxGeometry(.62,.43,.034);
 for(const x of [-2.93,2.93]){
  const a=new T.Mesh(screenGeo,displayMat);a.position.set(x+.55,1.86,4.188);group.add(a);
  B('beam',x+.55,1.58,4.18,.74,.065,.047);
  for(const dx of [-.72,-.48])B('doorTrim',x+dx,1.83,4.18,.15,.40,.045);
  B('beam',x-.60,1.58,4.18,.68,.065,.047);
 }
 // Low banks of snow against the stone base, clear of the middle doorway.
 for(const face of [-1,1])for(const x of [-4.30,-3.75,-3.10,-2.47,2.47,3.10,3.75,4.30])
  O('snow',x,.31,face*4.03,.39,.115+.025*Math.cos(x*2),.19);
 for(const side of [-1,1])for(let i=0;i<14;i++)O('snow',side*4.80,.31,-3.70+i*7.4/13,.16,.105+.018*Math.sin(i*2),.37);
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
 const ar=1.22,ay=2.23;
 for(let i=0;i<=18;i++){
  const a=i*Math.PI/18;
  O('snow',Math.cos(a)*ar,ay+Math.sin(a)*ar,4.18,.16,.105,.16,0,0,a-Math.PI/2);
 }
 // Stage 3 marquee is an independent 3D assembly; stage 2 materials remain unchanged.
 group.add(buildGameHouseMarquee(T,compact));
 if(winter)group.add(buildGameHouseDecor(T,compact));
 group.add(buildGameHouseLighting(T,compact));
 for(const {key,geo,items} of batches.values()){
  const o=new T.InstancedMesh(geo,mats[key],items.length);o.name='Game house '+key;o.castShadow=key!=='glass';o.receiveShadow=true;
  items.forEach(([x,y,z,sx,sy,sz,rx,ry,rz],i)=>{dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.rotation.set(rx,ry,rz);dummy.updateMatrix();o.setMatrixAt(i,dummy.matrix);});
  o.instanceMatrix.needsUpdate=true;o.computeBoundingSphere();group.add(o);
 }
 return {root:group,obstacles:[...gameHouseObstacles(p),...gameHouseDecorObstacles(p).filter((o,i)=>winter||i>=2)],door:gameHouseDoor(p)};
}

// Stage 3: sculpted arcade marquee. All glyphs are solid rounded vector strokes,
// not a billboard or a raster label. No font downloads or real-time lights.
export const GAME_HOUSE_MARQUEE=Object.freeze({
 main:{x:0,y:4.68,z:4.16,w:6.24,h:.94},
 sub:{x:0,y:3.80,z:4.20,w:3.85,h:.42},
 pad:{x:0,y:5.73,z:4.22,w:2.80,h:1.29},
 upperStars:{x:1.91,y:5.44}, lowerStars:{x:1.66,y:3.80}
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
 const mountGeo=new T.BoxGeometry(1,1,1);
 for(const [x,y,z,sx,sy,sz] of [[-2.25,s.main.y,4.08,.14,.58,.27],[2.25,s.main.y,4.08,.14,.58,.27],[-.75,5.73,4.07,.17,.40,.32],[.75,5.73,4.07,.17,.40,.32],[0,s.sub.y,4.08,.40,.28,.30]]){const a=add(mountGeo,mats.shell,x,y,z);a.scale.set(sx,sy,sz);}
 panel(s.main,.43);panel(s.sub,.20);
 tubeOutline(rounded(s.main.w-.15,s.main.h-.15,.35),mats.neon,0,s.main.y,s.main.z+.30,.038);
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
 for(const side of [-1,1]){star(side*s.upperStars.x,s.upperStars.y,4.27,.34);star(side*s.lowerStars.x,s.lowerStars.y,s.sub.z+.32,.125);}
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
 letters('게임 하우스',5.23,.70,0,s.main.y,s.main.z+.335,.067,mats.white);
 letters('GAME HOUSE',2.77,.225,0,s.sub.y,s.sub.z+.335,.021,mats.goldCore);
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

// Stage 4: festive exterior assembly, based on the approved winter arcade reference.
export const GAME_HOUSE_DECOR=Object.freeze({board:Object.freeze({x:-3.35,z:5.95}),ribbon:Object.freeze({x:0,y:7.04,z:4.84}),wreath:Object.freeze({x:0,y:1.34,z:4.35})});
export function gameHouseDecorObstacles(p){
 const b=GAME_HOUSE_DECOR.board;
 return [...[-.43,.43].map(dx=>({x:p.x+b.x+dx,z:p.z+b.z,r:.59,h:1.65,cameraSpheres:[{x:p.x+b.x+dx,y:.72,z:p.z+b.z,r:.75}]})),
  ...[-1,1].map(side=>({x:p.x+side*1.83,z:p.z+4.72,r:.24,h:.72,cameraSpheres:[{x:p.x+side*1.83,y:.39,z:p.z+4.72,r:.38}]}))];
}
export function buildGameHouseDecor(T,compact=false){
 const root=new T.Group();root.name='Game house · festive exterior stage 4';
 const std=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.66,...extra}),lit=color=>new T.MeshBasicMaterial({color,toneMapped:false});
 const mats={red:std(0xc91d32,{roughness:.32}),fold:std(0x8f1625,{roughness:.45}),redLight:std(0xe63a43,{roughness:.36}),green:std(0x285c34),green2:std(0x438048),green3:std(0x19492d),berry:std(0xd92838,{roughness:.32}),snow:std(0xf8faff,{roughness:.84}),wood:std(0x9d6337),woodDark:std(0x623b27),gold:std(0xe2ab48,{metalness:.38,roughness:.35}),purple:std(0x652b91,{roughness:.75}),board:std(0x321b50,{roughness:.48}),pink:lit(0xf28aff),white:lit(0xfff0ff),yellow:lit(0xffdb62),rose:lit(0xff73af)};
 const box=new T.BoxGeometry(1,1,1),sphere=new T.SphereGeometry(1,compact?10:16,compact?7:12),dummy=new T.Object3D(),batches=new Map();
 function group(name,x,y,z,parent=root){const g=new T.Group();g.name=name;g.position.set(x,y,z);parent.add(g);return g;}
 function mesh(parent,geo,key,x,y,z){const a=new T.Mesh(geo,mats[key]);a.position.set(x,y,z);a.receiveShadow=!['pink','white','yellow','rose'].includes(key);parent.add(a);return a;}
 function solid(parent,q,key,x,y,z,depth,bevel=.025){return mesh(parent,new T.ExtrudeGeometry(q,{depth,bevelEnabled:bevel>0,bevelThickness:bevel,bevelSize:bevel,bevelSegments:compact?2:3,curveSegments:compact?9:16,steps:1}),key,x,y,z);}
 function part(parent,key,geo,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0){
  if(!batches.has(parent))batches.set(parent,new Map());const map=batches.get(parent),id=key+(geo===box?'B':geo===sphere?'S':'R');
  if(!map.has(id))map.set(id,{geo,key,items:[]});map.get(id).items.push([x,y,z,sx,sy,sz,rx,ry,rz]);
 }
 const B=(p,k,...a)=>part(p,k,box,...a),O=(p,k,...a)=>part(p,k,sphere,...a);
 function outline(points){const q=new T.Shape();points.forEach(([x,y],i)=>i?q.lineTo(x,y):q.moveTo(x,y));q.closePath();return q;}
 function rounded(w,h,r){const q=new T.Shape(),x=w/2,y=h/2;r=Math.min(r,x,y);
  q.moveTo(-x+r,-y);q.lineTo(x-r,-y);q.quadraticCurveTo(x,-y,x,-y+r);q.lineTo(x,y-r);q.quadraticCurveTo(x,y,x-r,y);q.lineTo(-x+r,y);q.quadraticCurveTo(-x,y,-x,y-r);q.lineTo(-x,-y+r);q.quadraticCurveTo(-x,-y,-x+r,-y);q.closePath();return q;
 }
 // Satin ribbon: separate curved loops, dark folds, knot and tapered curling tails.
 function bow(parent,x,y,z,scale){
  const g=group('Sculpted satin ribbon',x,y,z,parent);g.scale.set(scale,scale,scale);
  for(const side of [-1,1]){
   const q=new T.Shape(),P=(x,y)=>[x*side,y];
   q.moveTo(...P(.08,.06));q.bezierCurveTo(...P(.35,.31),...P(.71,.38),...P(.83,.25));q.bezierCurveTo(...P(.97,.12),...P(.88,-.27),...P(.73,-.27));q.bezierCurveTo(...P(.43,-.27),...P(.18,-.11),...P(.08,-.07));q.closePath();
   solid(g,q,'red',0,0,0,.18,.085);
   O(g,'fold',side*.54,-.10,.205,.26,.065,.028,0,0,side*.24);
   O(g,'redLight',side*.57,.14,.215,.23,.048,.025,0,0,-side*.18);
   const tail=new T.Shape();tail.moveTo(...P(.04,-.07));tail.bezierCurveTo(...P(.20,-.31),...P(.40,-.47),...P(.67,-.56));tail.lineTo(...P(.54,-.66));tail.lineTo(...P(.56,-.79));tail.bezierCurveTo(...P(.26,-.65),...P(.07,-.31),...P(.04,-.07));tail.closePath();
   solid(g,tail,'red',0,0,-.035,.085,.035);
  }
  solid(g,rounded(.29,.34,.11),'redLight',0,0,.17,.13,.05);return g;
 }
 // Ridge ribbon with fan-shaped evergreen backing, kept forward of roof fascia.
 const ridge=GAME_HOUSE_DECOR.ribbon;
 for(const side of [-1,1])for(let i=0;i<8;i++){
  const a=.15+i*.10;
  O(root,i%3===0?'green2':'green',side*(.25+i*.097),ridge.y-.11-i*.045,ridge.z-.04,.35,.095,.08,0,0,-side*a);
 }
 bow(root,ridge.x,ridge.y,ridge.z,.70);
 // Full wreath: volumetric overlapping evergreen sprigs, holly berries and satin bow.
 const wr=GAME_HOUSE_DECOR.wreath,wreath=group('Door Christmas wreath',wr.x,wr.y,wr.z);
 mesh(wreath,new T.TorusGeometry(.43,.10,compact?8:12,compact?28:44),'green3',0,0,0);
 for(let i=0;i<36;i++){
  const a=i*Math.PI*2/36,r=.43+.023*Math.sin(i*2.4);
  O(wreath,i%3===0?'green2':'green',Math.cos(a)*r,Math.sin(a)*r,.07,.16,.075,.065,0,0,a+.64);
  O(wreath,i%2?'green3':'green',Math.cos(a)*(.40),Math.sin(a)*.40,.12,.13,.055,.058,0,0,a-.65);
  if(i%5===0)O(wreath,'berry',Math.cos(a)*.45,Math.sin(a)*.45,.19,.057,.057,.048);
 }
 bow(wreath,0,.45,.15,.31);
 // Snow-covered timber planters and layered foliage under the front windows.
 for(const x of [-2.93,2.93]){
  const g=group('Festive window planter',x,.98,4.29);
  B(g,'woodDark',0,-.12,0,2.62,.27,.44);B(g,'wood',0,.015,.22,2.72,.10,.12);
  for(let i=0;i<13;i++){
   const xx=-1.20+i*.20;
   O(g,i%3===0?'green2':'green',xx,.10,.16,.20,.105,.18,0,0,.20*Math.sin(i*1.8));
   O(g,'green3',xx,.045,.30,.17,.09,.12,0,0,-.30);
   O(g,'snow',xx,.21,.04,.21,.085,.17);
   if(i%2===0)O(g,'berry',xx,.12,.30,.075,.075,.065);
  }
 }
 // Pixel rabbit and star use discrete protruding emissive blocks, not flat textures.
 const rabbit=['..##...##..','..##...##..','..##...##..','..##...##..','..##...##..','..#.....#..','..#.....#..','.#.......#.','#.........#','#..#...#..#','#.r.....r.#','#....#....#','.#.......#.','..#######..'];
 const star=['....#....','....#....','...#.#...','###...###','.#.....#.','..#...#..','..#.#.#..','.#.#.#.#.','.#.....#.'];
 function pixels(parent,rows,step,y,key){
  const width=rows[0].length;for(let j=0;j<rows.length;j++)for(let i=0;i<width;i++){
   const c=rows[j][i];if(c==='.')continue;B(parent,c==='r'?'rose':key,(i-(width-1)/2)*step,y+((rows.length-1)/2-j)*step,0,step*.83,step*.83,.072);
  }
 }
 for(const side of [-1,1]){
  const g=group('Side pixel arcade art',side*4.824,0,0);g.rotation.y=side*Math.PI/2;
  pixels(g,rabbit,.104,2.98,'pink');pixels(g,star,.101,1.31,'yellow');
 }
 // Wall banner at front left corner, gold edging and folded purple pennant.
 const flag=group('Purple gamepad pennant',-4.56,3.20,4.22);
 const bannerPts=[[-.36,.63],[.36,.63],[.36,-.63],[0,-.40],[-.36,-.63]];
 solid(flag,outline(bannerPts),'gold',0,0,0,.07,.025);
 solid(flag,outline(bannerPts.map(([x,y])=>[x*.86,y*.91])),'purple',0,0,.075,.035,.015);
 B(flag,'wood',0,.69,0,.93,.10,.14);O(flag,'gold',-.47,.69,0,.075,.075,.075);O(flag,'gold',.47,.69,0,.075,.075,.075);
 O(flag,'snow',0,.77,0,.48,.075,.115);
 function controller(q,x,y,z,scale,key){
  const p=new T.Shape(),P=(a,b)=>[a*scale,b*scale];p.moveTo(...P(-.16,.13));
  p.bezierCurveTo(...P(-.34,.29),...P(-.48,.13),...P(-.51,-.12));p.bezierCurveTo(...P(-.56,-.37),...P(-.33,-.35),...P(-.20,-.15));
  p.bezierCurveTo(...P(-.10,-.10),...P(.10,-.10),...P(.20,-.15));p.bezierCurveTo(...P(.33,-.35),...P(.56,-.37),...P(.51,-.12));
  p.bezierCurveTo(...P(.48,.13),...P(.34,.29),...P(.16,.13));p.lineTo(...P(-.16,.13));p.closePath();
  solid(q,p,key,x,y,z,.035,.018*scale);
  B(q,'purple',x-.28*scale,y-.02*scale,z+.057,.20*scale,.06*scale,.026);B(q,'purple',x-.28*scale,y-.02*scale,z+.057,.06*scale,.20*scale,.026);
  for(const [dx,dy] of [[.28,.065],[.36,-.015],[.28,-.095],[.20,-.015]])O(q,'purple',x+dx*scale,y+dy*scale,z+.057,.035*scale,.035*scale,.022);
 }
 controller(flag,0,.07,.145,.49,'white');
 // A-frame entry sign positioned off the central walking lane.
 const b=GAME_HOUSE_DECOR.board,stand=group('Game entry A-frame sign',b.x,0,b.z);
 stand.rotation.y=.09;
 const panel=group('Sloping sign front',0,.83,.13,stand);panel.rotation.x=-.15;
 solid(panel,rounded(1.28,1.50,.11),'wood',0,0,0,.12,.035);
 solid(panel,rounded(1.08,1.29,.075),'board',0,0,.13,.045,.018);
 for(const x of [-.52,.52]){
  B(stand,'wood',x,.72,-.20,.13,1.48,.13,.31);
  B(stand,'woodDark',x,.24,0,.13,.10,.70);
 }
 O(panel,'snow',0,.77,.065,.65,.10,.15);
 controller(panel,0,.41,.20,.72,'pink');
 // Additional Hangul glyph for 기, composed from the same solid-stroke alphabet.
 const word='게임하기',step=.96/4,lines=[];
 Array.from(word).forEach((c,i)=>{const g=c==='기'?[[[.10,.82],[.49,.82],[.49,.18]],[[.80,.90],[.80,.10]]]:GLYPHS[c];for(const a of g)lines.push(a.map(([u,v])=>[-.48+step*(i+.065+.87*u),-.015+(v-.5)*.25]));});
 const rod=new T.CylinderGeometry(.014,.014,1,compact?8:12);
 for(const line of lines)for(let i=1;i<line.length;i++){
  const [x,y]=line[i-1],[u,v]=line[i],len=Math.hypot(u-x,v-y);if(len<1e-6)continue;
  // Batch the small glyph strokes with the same instancing machinery, using a separate group.
  part(panel,'white',rod,(x+u)/2,(y+v)/2,.211,1,len,1,0,0,Math.atan2(v-y,u-x)-Math.PI/2);
 }
 for(const x of [-.12,.12]){
  B(panel,'yellow',x,-.33,.207,.23,.048,.038,0,0,-.75);
  B(panel,'yellow',x,-.48,.207,.23,.048,.038,0,0,.75);
 }
 // Warm emissive detail, actual light pools and eave illumination are stage 5.
 for(const [parent,map] of batches)for(const {geo,key,items} of map.values()){
  const o=new T.InstancedMesh(geo,mats[key],items.length);o.name='Festive '+key;o.receiveShadow=!['pink','white','yellow','rose'].includes(key);
  items.forEach(([x,y,z,sx,sy,sz,rx,ry,rz],i)=>{dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz);dummy.scale.set(sx,sy,sz);dummy.updateMatrix();o.setMatrixAt(i,dummy.matrix);});
  o.instanceMatrix.needsUpdate=true;o.computeBoundingSphere();parent.add(o);
 }
 return root;
}

// Stage 5: architectural illumination. All lights are emissive geometry, analytic
// local surface lighting or static ground pools; no new PointLights or shadow passes.
export function gameHouseLightLayout(spec=GAME_HOUSE_SPEC){
 const roofY=x=>spec.ridge-2.60*Math.pow(Math.abs(x)/spec.roofHalfWidth,1.14),bulbs=[];
 for(const face of [-1,1])for(let i=0;i<=20;i++){
  const x=-5.12+i*10.24/20;
  if(face===1&&Math.abs(x)<.83)continue; // leave the ridge ribbon unobscured
  bulbs.push({x,y:roofY(x)-.31,z:face*4.79});
 }
 for(const side of [-1,1])for(let i=0;i<18;i++)bulbs.push({x:side*5.20,y:roofY(5.18)-.31,z:-4.42+i*8.84/17});
 return {bulbs,lanterns:[-1.46,1.46].map(x=>({x,y:2.49,z:4.47})),windows:[-2.93,2.93],pools:[{x:-1.46,z:5.50,w:3.6,d:3.6},{x:1.46,z:5.50,w:3.6,d:3.6},{x:0,z:6.95,w:3.5,d:4.2},{x:-3.0,z:5.0,w:3.2,d:2.8},{x:3.0,z:5.0,w:3.2,d:2.8}]};
}
// Object-local house coordinates are recovered from the world transform, including
// instanced logs. Add a restrained baked irradiance approximation in linear light.
export function applyGameHouseSurfaceLight(T,materials,p){
 const origin={value:new T.Vector3(p.x,0,p.z)};
 for(const key of ['wall','log','logAlt','beam','roof','snow','stone','brick','door','doorTrim','dark','seam','glass']){
  const mat=materials[key];if(!mat)continue;
  const glass=key==='glass',snow=key==='snow'||key==='stone';
  if(glass)mat.emissiveIntensity=1.05;
  const previous=mat.onBeforeCompile;
  mat.onBeforeCompile=function(shader,renderer){
   if(typeof previous==='function')previous.call(this,shader,renderer);
   const vm='#include <project_vertex>',fm='#include <opaque_fragment>';
   if(!shader.vertexShader.includes(vm)||!shader.fragmentShader.includes(fm))return;
   shader.uniforms.withHouseOrigin=origin;
   shader.vertexShader='uniform vec3 withHouseOrigin; varying vec3 vWithHouseLocal;\n'+shader.vertexShader.replace(vm,vm+`
    vec4 withHouseP=vec4(transformed,1.0);
    #ifdef USE_INSTANCING
     withHouseP=instanceMatrix*withHouseP;
    #endif
    vWithHouseLocal=(modelMatrix*withHouseP).xyz-withHouseOrigin;
   `);
   shader.fragmentShader='varying vec3 vWithHouseLocal;\n'+shader.fragmentShader.replace(fm,`
    vec3 hp=vWithHouseLocal;
    float front=1.0-smoothstep(.36,1.15,abs(hp.z-4.12));
    float back=1.0-smoothstep(.36,1.15,abs(hp.z+4.12));
    float side=1.0-smoothstep(.35,1.1,abs(abs(hp.x)-4.70));
    vec2 dl=vec2((abs(hp.x)-1.46)/1.38,(hp.y-2.49)/1.60);
    vec2 dw=vec2((abs(hp.x)-2.93)/1.85,(hp.y-2.20)/1.52);
    float lamp=max(0.0,1.0-dot(dl,dl));lamp*=lamp;
    float windowWash=max(0.0,1.0-dot(dw,dw));windowWash*=windowWash;
    float eaveY=7.10-2.60*pow(abs(hp.x)/5.32,1.14);
    float eave=max(0.0,1.0-abs(hp.y-(eaveY-.28))/1.13);
    float endEave=(1.0-smoothstep(.3,1.45,abs(abs(hp.z)-4.76)))*eave*eave;
    float sideEave=(1.0-smoothstep(.23,1.0,abs(hp.y-4.28)))*side;
    float sideWin=max(0.0,1.0-abs(abs(hp.z)-1.75)/1.55)*max(0.0,1.0-abs(hp.y-2.18)/1.55);
    vec2 dn=vec2(hp.x/3.85,(hp.y-4.52)/1.25);
    float neon=max(0.0,1.0-dot(dn,dn));neon*=neon*front;
    float porch=(1.0-smoothstep(.1,.7,hp.y))*front*max(0.0,1.0-abs(hp.x)/2.1);
    float warm=min(1.0,.52*lamp*front+.25*windowWash*(front+back)+.19*endEave+.16*sideEave+.12*sideWin*side+.28*porch);
    ${glass?`float pane=.84+.16*sin(clamp((hp.y-.8)/2.5,0.0,1.0)*3.14159);
    outgoingLight*=pane;outgoingLight+=vec3(.12,.045,.009)*pane;`:`outgoingLight+=vec3(1.0,.49,.14)*warm*(vec3(${snow?'0.57':'0.42'})+.18*diffuseColor.rgb);
    outgoingLight+=vec3(.47,.055,.70)*neon*${snow?'0.30':'0.23'};`}
   `+fm);
  };
  mat.customProgramCacheKey=()=> 'with-gamehouse-static-light-v2-'+key;
  mat.needsUpdate=true;
 }
}
export function buildGameHouseLighting(T,compact=false){
 const root=new T.Group();root.name='Game house · architectural lighting stage 5';
 const l=gameHouseLightLayout(),seg=compact?10:16;
 const lit=color=>new T.MeshBasicMaterial({color,toneMapped:false});
 const std=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.43,metalness:.18,...extra});
 const gold=std(0xb5833d,{metalness:.52}),iron=std(0x3d3029,{metalness:.44}),bulbMat=lit(0xffe3a5),coreMat=lit(0xfff0c9);
 const paneMat=std(0xffd17e,{emissive:0xffa83c,emissiveIntensity:.90,roughness:.30,metalness:0});
 const box=new T.BoxGeometry(1,1,1),ball=new T.SphereGeometry(1,seg,compact?8:12),dummy=new T.Object3D();
 function inst(name,geo,mat,parts,parent=root){
  const a=new T.InstancedMesh(geo,mat,parts.length);a.name=name;
  parts.forEach(([x,y,z,sx,sy,sz,rx=0,ry=0,rz=0],i)=>{dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.rotation.set(rx,ry,rz);dummy.updateMatrix();a.setMatrixAt(i,dummy.matrix);});
  a.instanceMatrix.needsUpdate=true;a.computeBoundingSphere();parent.add(a);return a;
 }
 function mesh(name,geo,mat,x,y,z,parent=root){const a=new T.Mesh(geo,mat);a.name=name;a.position.set(x,y,z);parent.add(a);return a;}
 // Warm bulbs and metal sockets are individually shaped but each type is one instanced draw.
 inst('Golden eave bulbs',ball,bulbMat,l.bulbs.map(p=>[p.x,p.y,p.z,.091,.112,.091]));
 inst('Brass eave sockets',new T.CylinderGeometry(1,1,1,seg),gold,l.bulbs.map(p=>[p.x,p.y+.105,p.z,.064,.085,.064]));
 // A single soft-light point layer covers all eaves and the warm glass lanterns.
 const n=64,data=new Uint8Array(n*n*4);
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const x=(i+.5)/n*2-1,y=(j+.5)/n*2-1,r=Math.hypot(x,y),a=Math.max(0,1-r),k=(j*n+i)*4;
  data[k]=data[k+1]=data[k+2]=255;data[k+3]=Math.round(255*a*a*a);
 }
 const map=new T.DataTexture(data,n,n,T.RGBAFormat);map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true;
 const g=new T.BufferGeometry(),points=l.bulbs.flatMap(p=>[p.x,p.y,p.z]);
 g.setAttribute('position',new T.Float32BufferAttribute(points,3));
 const glow=new T.Points(g,new T.PointsMaterial({map,color:0xffbe66,size:.66,transparent:true,opacity:.82,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));glow.name='Shared eave soft glow';root.add(glow);
 const haloGeo=new T.PlaneGeometry(1,1);
 const haloMat=(color,opacity)=>new T.MeshBasicMaterial({map,color,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 const wallGlow=haloMat(0xffb45b,.42);
 function halo(name,mat,x,y,z,sx,sy,rx=0,ry=0){const a=mesh(name,haloGeo,mat,x,y,z);a.scale.set(sx,sy,1);a.rotation.set(rx,ry,0);return a;}
 // Two wall sconces: wall plate, curved arm, tapered luminous panes, dark frame and finial.
 for(const p of l.lanterns){
  const lamp=new T.Group();lamp.name='Antique brass wall lantern';lamp.position.set(p.x,p.y,p.z);root.add(lamp);
  const b=(name,mat,x,y,z,sx,sy,sz)=>{const a=mesh(name,box,mat,x,y,z,lamp);a.scale.set(sx,sy,sz);return a;};
  b('Wall mounting plate',iron,0,.30,-.32,.16,.33,.075);
  const arm=new T.CatmullRomCurve3([new T.Vector3(0,.42,-.30),new T.Vector3(0,.60,-.21),new T.Vector3(0,.60,.04),new T.Vector3(0,.40,.08)]);
  mesh('Curved sconce bracket',new T.TubeGeometry(arm,compact?12:20,.031,compact?6:8,false),iron,0,0,0,lamp);
  const glass=mesh('Tapered golden glass panes',new T.CylinderGeometry(.185,.13,.43,4),paneMat,0,0,0,lamp);glass.rotation.y=Math.PI/4;
  const cap=mesh('Bevelled lantern roof',new T.CylinderGeometry(.055,.235,.17,4),iron,0,.29,0,lamp);cap.rotation.y=Math.PI/4;
  const foot=mesh('Lantern foot',new T.CylinderGeometry(.156,.085,.095,4),gold,0,-.265,0,lamp);foot.rotation.y=Math.PI/4;
  const bars=[];for(const x of [-1,1])for(const z of [-1,1])bars.push([x*.112,0,z*.112,.026,.46,.026,z*.095,0,-x*.095]);
  inst('Lantern metal corner bars',box,iron,bars,lamp);
  const tip=mesh('Lantern crown',ball,gold,0,.39,0,lamp);tip.scale.set(.047,.061,.047);
  const center=mesh('Warm luminous inner core',ball,coreMat,0,.03,.135,lamp);center.scale.set(.045,.12,.028);
  halo('Sconce soft halo',wallGlow,p.x,p.y,p.z+.20,1.10,1.26);
 }
 // Four low brass lanterns on the foundation corners and porch sides.
 const posts=[[-4.48,4.02],[4.48,4.02],[-1.83,4.72],[1.83,4.72]];
 inst('Low lantern brass bases',box,gold,posts.map(([x,z])=>[x,.12,z,.30,.24,.30]));
 inst('Low lantern warm panes',box,paneMat,posts.map(([x,z])=>[x,.39,z,.21,.35,.21]));
 inst('Low lantern caps',box,gold,posts.map(([x,z])=>[x,.61,z,.29,.105,.29]));
 inst('Low lantern glowing crowns',ball,coreMat,posts.map(([x,z])=>[x,.69,z,.11,.07,.11]));
 // Warm window wash is baked into the material; the following small external halos
 // provide a faint rim around the glass without covering its wooden mullions.
 const windowGlow=haloMat(0xffbd70,.17);
 for(const x of l.windows)halo('Front window soft halo',windowGlow,x,2.20,4.34,2.8,2.1);
 // Low static pools on snow and the approach. No transparent surface intersects the porch.
 const poolMat=haloMat(0xffbc66,.34);
 for(const p of l.pools)halo('Warm ground light pool',poolMat,p.x,.058,p.z,p.w,p.d,-Math.PI/2);
 // Narrow recessed light strips on the two existing shallow porch treads.
 inst('Porch amber light strips',box,lit(0xffca74),[[0,.061,5.245,3.12,.023,.027],[0,.118,4.597,2.77,.025,.027]]);
 // Soft sign edge spill across the nearby wood, plus subtle halos on the snow.
 const violet=haloMat(0xca54ff,.18);
 halo('Purple marquee snow reflection',violet,0,.059,5.7,6.2,3.2,-Math.PI/2);
 return root;
}
