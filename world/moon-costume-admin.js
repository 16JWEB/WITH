// Independent Moon Guardian cosmetics. Native Usagi coordinates, +Z front.
export const MOON_ITEMS=Object.freeze([
{id:'moon-hair',slot:'head',name:'세일러문 헤어',icon:'🌙',description:'황금색 양갈래 번 헤어와 붉은 보석 티아라.'},
{id:'moon-wand',slot:'hands',name:'문 스틱',icon:'🌙',description:'황금 초승달, 분홍 손잡이와 빛나는 수정.'},
{id:'moon-blouse',slot:'top',name:'세일러 블라우스',icon:'🎀',description:'흰색 상의, 파란 세일러 칼라와 붉은 리본.'},
{id:'moon-skirt',slot:'bottom',name:'세일러 치마',icon:'👗',description:'파란 주름 치마와 황금 테두리.'},
{id:'moon-boots',slot:'feet',name:'세일러문 부츠',icon:'👢',description:'붉은 부츠와 아이보리 테두리.'}
].map(Object.freeze));
const tau=Math.PI*2;
export function createMoonItem(T,id,model,sample,compact=false){
 const root=new T.Group();root.name='Avatar · '+id;
 const n=compact?20:32,k=compact?10:16;
 const mat=(color,roughness=.48,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
 const hair=mat(0xf8c653),light=mat(0xffdb77),gold=mat(0xffc65d,.28,.55),red=mat(0xc72243,.37),blue=mat(0x2349ad,.57),white=mat(0xfff7ed,.65),pink=mat(0xf05a9d,.34),gem=new T.MeshStandardMaterial({color:0xff78c9,emissive:0xbd176a,emissiveIntensity:.35,roughness:.2});
 const mesh=(g,m,p=root)=>{const o=new T.Mesh(g,m);p.add(o);return o;};
 const ell=(x,y,z,sx,sy,sz,m,p=root)=>{const o=mesh(new T.SphereGeometry(1,n,k),m,p);o.position.set(x,y,z);o.scale.set(sx,sy,sz);return o;};
 const tube=(pts,r,m,p=root)=>mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(v=>new T.Vector3(...v))),compact?18:32,r,8,false),m,p);
 const surface=(rows,cols,point,m,p=root)=>{const pos=[],idx=[];for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++)pos.push(...point(i/rows,j/cols*tau));for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){const a=i*(cols+1)+j,b=a+cols+1;idx.push(a,a+1,b,a+1,b+1,b);}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();m.side=T.DoubleSide;return mesh(g,m,p);};
 const fit=(y,a,lift)=>{const p=sample(y,a);return [p[0]+lift*Math.sin(a),y,p[2]+lift*Math.cos(a)];};
 function crescent(r,p){const s=new T.Shape();s.moveTo(0,r);s.bezierCurveTo(-r*1.2,r,-r*1.2,-r,0,-r);s.bezierCurveTo(r*.55,-r,r*.88,-r*.48,r*.86,-r*.03);s.bezierCurveTo(r*.45,-r*.58,-r*.48,-r*.46,-r*.48,r*.12);s.bezierCurveTo(-r*.48,r*.66,-r*.14,r*.90,0,r);s.closePath();return mesh(new T.ExtrudeGeometry(s,{depth:r*.14,bevelEnabled:true,bevelSize:r*.035,bevelThickness:r*.035,bevelSegments:2,steps:1,curveSegments:n}),gold,p);}
 if(id==='moon-hair'){
  surface(16,n*2,(v,a)=>{const line=1.53+.30*Math.max(0,Math.cos(a));return fit(2.12-(2.12-line)*v,a,.035+.035*Math.sin(Math.PI*v));},hair);
  for(const sign of [-1,1]){
   ell(sign*.65,1.94,.08,.26,.25,.25,hair);ell(sign*.67,1.98,.28,.14,.14,.075,gold);ell(sign*.67,1.98,.332,.105,.105,.05,red);
   const tail=new T.Group();tail.position.set(sign*.69,1.81,-.07);tail.userData.moonTail=sign;root.add(tail);
   const c=new T.CatmullRomCurve3([[0,0,0],[sign*.20,-.33,-.15],[sign*.27,-.76,-.24],[sign*.31,-1.12,-.12],[sign*.40,-1.32,.10],[sign*.52,-1.24,.16]].map(v=>new T.Vector3(...v))),steps=compact?20:36,frames=c.computeFrenetFrames(steps,false);
   surface(steps,12,(v,a)=>{const i=Math.round(v*steps),r=(.15*(1-v)+.016)*(1+.09*Math.cos(a*4));return c.getPointAt(v).addScaledVector(frames.normals[i],Math.cos(a)*r).addScaledVector(frames.binormals[i],Math.sin(a)*r*.78).toArray();},hair,tail);
   for(let j=0;j<4;j++){const a=sign*(.13+j*.16);const o=ell(...fit(1.84,a,.075),.145,.19,.075,j%2?hair:light);o.rotation.z=-sign*(.32+j*.09);}
  }
  tube([fit(1.79,-.43,.09),fit(1.73,0,.10),fit(1.79,.43,.09)],.024,gold);ell(...fit(1.735,0,.12),.064,.075,.033,red);
 }else if(id==='moon-wand'){
  const wrist=model.getObjectByName('L arm')?.getObjectByName('Wrist');if(!wrist)throw Error('Moon wand wrist unavailable');
  const wand=new T.Group();root.add(wand);wand.position.set(.04,-.05,.12);wand.rotation.z=-.40;
  const cyl=(y,r,h,m)=>{const o=mesh(new T.CylinderGeometry(r,r,h,n),m,wand);o.position.y=y;return o;};
  cyl(.20,.044,.60,pink);cyl(.49,.061,.075,gold);cyl(-.09,.055,.055,gold);ell(0,-.13,0,.061,.063,.061,gold,wand);
  ell(0,.56,0,.092,.072,.061,gold,wand);ell(0,.56,.051,.047,.047,.025,gem,wand);
  const moon=crescent(.25,wand);moon.position.set(0,.81,0);moon.rotation.z=-Math.PI/2;
  const crystal=mesh(new T.IcosahedronGeometry(.095,1),gem,wand);crystal.position.set(.015,.83,.045);
  wrist.add(root);return root;
 }else if(id==='moon-blouse'){
  surface(18,n*2,(v,a)=>fit(.43+.40*v,a,.027),white);
  const collarY=(v,a)=>.78-.14*v-.075*v*Math.max(0,Math.cos(a));
  surface(12,n*2,(v,a)=>fit(collarY(v,a),a,.037),blue);
  for(const v of [.65,.83])surface(2,n*2,(t,a)=>fit(collarY(v+t*.06,a),a,.042),white);
  const z=sample(.57,0)[2]+.095;
  for(const sign of [-1,1]){const bow=ell(sign*.16,.59,z,.19,.105,.063,red);bow.rotation.z=sign*.25;const ribbon=ell(sign*.085,.46,z-.018,.061,.13,.038,red);ribbon.rotation.z=sign*.35;}
  ell(0,.58,z+.052,.082,.078,.04,gold);ell(0,.58,z+.08,.056,.055,.025,gem);
 }else if(id==='moon-skirt'){
  const point=(v,a,lift=0)=>{const y=.47-.33*v,p=sample(y,a),q=sample(.47,a),f=.25*v+.045*v*Math.cos(a*16)+lift;return [Math.sign(Math.sin(a))*Math.max(Math.abs(p[0]),Math.abs(q[0])*Math.abs(Math.sin(a)))*1.02+f*Math.sin(a),y,Math.cos(a)*(Math.max(Math.abs(p[2]),Math.abs(q[2]))+Math.abs(f))];};
  // Use a continuous elliptical waist to keep the pleats outside the native belly.
  const skirt=(v,a,lift=0)=>{const p=sample(.47,a),q=sample(.47,0),r=sample(.47,Math.PI/2),f=.035+.26*v+.047*v*Math.cos(a*16)+lift;return [(Math.abs(r[0])+f)*Math.sin(a),.47-.33*v,(Math.abs(q[2])+f)*Math.cos(a)];};
  surface(20,compact?96:160,skirt,blue);surface(3,compact?96:160,(v,a)=>skirt(.92+.08*v,a,.004),gold);surface(3,n*2,(v,a)=>fit(.43+.045*v,a,.045),blue);
 }else if(id==='moon-boots'){
  for(const name of ['L leg skin','R leg skin']){
   const source=model.getObjectByName(name);if(!source?.isSkinnedMesh||!source.geometry.index)throw Error('Moon boots require articulated paws');
   const geo=source.geometry.clone(),pos=geo.attributes.position,indices=geo.index.array,faces=[],cut=-.43*15/32;
   for(let i=0;i<indices.length;i+=3){const f=[indices[i],indices[i+1],indices[i+2]];if(f.every(j=>pos.getY(j)<=cut+1e-6))faces.push(...f);}
   if(!faces.length)throw Error('Moon boots: no foot rings');
   const colors=new Float32Array(pos.count*3),cuff=new T.Color(0xfff2db),body=new T.Color(0xc72243),sole=new T.Color(0x862036);
   for(const i of new Set(faces)){const y=pos.getY(i),x=pos.getX(i),z=pos.getZ(i),t=Math.min(1,Math.max(0,(cut-y)/(cut+.43)));pos.setXYZ(i,x*1.10,y-.005*t,z*1.10);(t<.13?cuff:t>.88?sole:body).toArray(colors,i*3);}
   pos.needsUpdate=true;geo.setIndex(faces);geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();geo.computeBoundingSphere();
   const o=new T.SkinnedMesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.40,side:T.DoubleSide}));o.name='Moon boot '+name[0];o.position.copy(source.parent.position);o.quaternion.copy(source.parent.quaternion);o.scale.copy(source.parent.scale);o.bind(source.skeleton,source.bindMatrix);o.bindMode=source.bindMode;o.frustumCulled=false;root.add(o);
  }
 }else throw Error('Unknown Moon cosmetic '+id);
 model.add(root);return root;
}
export function stepMoonHair(root,dt,drive,calm){if(!root?.visible)return;const k=1-Math.exp(-Math.max(0,Math.min(.04,dt))*8);root.userData.phase=((root.userData.phase||0)+dt*(2+drive*5))%tau;for(const tail of root.children){const sign=tail.userData.moonTail;if(!sign)continue;const target=calm?0:-.13*drive;tail.rotation.x+=(target-tail.rotation.x)*k;tail.rotation.z+=( (calm?0:sign*Math.sin(root.userData.phase)*.045*drive)-tail.rotation.z)*k;}}
