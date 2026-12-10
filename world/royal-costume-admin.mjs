import {createRoyalFanMesh,createRoyalFanIdle,stepRoyalFanIdle} from './royal-fan-prototype.mjs?v=2';
export const ROYAL_ITEMS=Object.freeze([
 {id:'royal-hat',slot:'head',name:'임금님 익선관',icon:'👑',description:'검은 익선관 · 임시 3D 모델'},
 {id:'royal-robe',slot:'costume',name:'홍색 곤룡포',icon:'🧥',description:'홍색 왕복과 옥대 · 임시 3D 모델'},
 {id:'royal-shoes',slot:'feet',name:'왕실 목화',icon:'👞',description:'검은 전통 신발'},
 {id:'royal-fan',slot:'hands',name:'황금 사군자 접부채',icon:'🪭',description:'10초 정지 후 얼굴에 살살 네 번 부채질 · 사군자 텍스처 준비 중'}
].map(Object.freeze));
export function createRoyalItem(T,id,model,sample,compact=false){
 const root=new T.Group();root.name='Avatar · '+id;
 const mat=(color,metalness=0)=>new T.MeshStandardMaterial({color,metalness,roughness:.62,side:T.DoubleSide});
 const red=mat(0xa51b32),black=mat(0x211e24),gold=mat(0xd5aa55,.5),jade=mat(0x78a788);
 const add=(g,m,p=root)=>{const x=new T.Mesh(g,m);p.add(x);return x;};
 const ell=(p,m,x,y,z,sx,sy,sz)=>{const o=add(new T.SphereGeometry(1,compact?16:24,12),m,p);o.position.set(x,y,z);o.scale.set(sx,sy,sz);return o;};
 const n=compact?32:48;
 // Independent tailored rings; each row describes an elliptical cross section.
 function rings(rows,material,label,skinned=null){
  const pos=[],idx=[];for(const [y,rx,rz,cz] of rows)for(let j=0;j<=n;j++){const a=j/n*Math.PI*2;pos.push(rx*Math.sin(a),y,cz+rz*Math.cos(a));}
  for(let i=0;i<rows.length-1;i++)for(let j=0;j<n;j++){const a=i*(n+1)+j,b=a+n+1;idx.push(a,b,a+1,b,b+1,a+1);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
  let o;if(skinned){const {source,bone}=skinned,si=[],sw=[];for(let i=0;i<pos.length/3;i++){si.push(bone,0,0,0);sw.push(1,0,0,0);}g.setAttribute('skinIndex',new T.Uint16BufferAttribute(si,4));g.setAttribute('skinWeight',new T.Float32BufferAttribute(sw,4));o=new T.SkinnedMesh(g,material);o.position.copy(source.parent.position);o.quaternion.copy(source.parent.quaternion);o.scale.copy(source.parent.scale);o.bind(source.skeleton,source.bindMatrix);o.bindMode=source.bindMode;o.frustumCulled=false;root.add(o);}else{o=add(g,material);}
  o.name=label;return o;
 }
 if(id==='royal-fan'){
  const wrist=model.getObjectByName('L arm')?.getObjectByName('Wrist');if(!wrist)throw Error('Royal fan wrist unavailable');
  const fan=createRoyalFanMesh(T,{compact});root.add(fan.root);
  // Grip stays in the paw; the blade projects away from the torso, not into it.
  const scale=2.3,contact=new T.Vector3(-.035,-.078,.065);
  const axis=new T.Vector3(-.90,.24,.36).normalize(),xAxis=new T.Vector3(0,0,1).cross(axis).normalize(),zAxis=xAxis.clone().cross(axis).normalize();
  const desired=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(xAxis,axis,zAxis));
  const neutral=new T.Quaternion().setFromEuler(new T.Euler(0,0,-22*Math.PI/180,'ZXY')).multiply(new T.Quaternion().setFromEuler(new T.Euler(-8*Math.PI/180,0,0)));
  fan.root.quaternion.copy(neutral.invert()).multiply(desired);fan.root.scale.setScalar(scale);
  root.position.copy(contact).sub(new T.Vector3(0,.047,0).multiplyScalar(scale).applyQuaternion(fan.root.quaternion));
  root.userData.nativeGripCenter=contact.toArray();root.userData.nativeGripAxis=new T.Vector3(0,1,0).applyQuaternion(fan.root.quaternion).toArray();root.userData.nativeGripRadius=.044;
  root.userData.fan=fan;root.userData.state=createRoyalFanIdle();root.userData.lastOpen=-1;wrist.add(root);return root;
 }
 if(id==='royal-hat'){
  // Keep the cap above the brow and outside the head contour.
  const rows=[[1.81,.08],[1.90,.07],[2.01,.065],[2.10,.06],[2.19,.03]];
  rings(rows.map(([y,l])=>[y,Math.max(.32,Math.abs(sample(Math.min(y,2.10),Math.PI/2)[0])+l),Math.max(.28,Math.abs(sample(Math.min(y,2.10),0)[2])+l),-.025]),black,'Fitted black cap');
  for(const sign of [-1,1])ell(root,black,sign*.20,2.30,-.24,.09,.23,.12);
  const rim=add(new T.TorusGeometry(1,.014,8,n),gold);rim.rotation.x=Math.PI/2;rim.position.set(0,1.82,-.025);rim.scale.set(Math.abs(sample(1.82,Math.PI/2)[0])+.08,Math.abs(sample(1.82,0)[2])+.08,1);
 }
 else if(id==='royal-robe'){
  const pos=[],idx=[],rows=24;
  // Neckline is cut below the chin. Front V dips to .59, sides remain under .75.
  const top=a=>.735-.145*Math.pow(Math.max(0,Math.cos(a)),6);
  for(let i=0;i<=rows;i++){const v=i/rows;for(let j=0;j<=n;j++){const a=j/n*Math.PI*2,y=.135+v*(top(a)-.135),p=sample(y,a);
   const hem=.18*Math.pow(1-v,2),pleat=.018*(1-v)*Math.cos(a*12),extra=.035+hem+pleat;
   // Keep the lower skirt flared rather than following the belly's round bottom.
   const rx=Math.max(Math.abs(sample(.36,Math.PI/2)[0])*.98,Math.abs(sample(y,Math.PI/2)[0])+extra);
   const rz=Math.max(Math.abs(sample(.36,0)[2])*.98,Math.abs(sample(y,0)[2])+extra);
   pos.push(v<.72?Math.sin(a)*rx:p[0]+Math.sin(a)*extra,y,v<.72?Math.cos(a)*rz:p[2]+Math.cos(a)*extra);}}
  for(let i=0;i<rows;i++)for(let j=0;j<n;j++){const a=i*(n+1)+j,b=a+n+1;idx.push(a,b,a+1,b,b+1,a+1);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();add(g,red).name='Low neckline flared royal robe';
  const collar=new T.MeshStandardMaterial({color:0xffeee0,roughness:.8,side:T.DoubleSide});
  const collarPos=[],collarIdx=[];
  for(let i=0;i<=n;i++){const a=i/n*Math.PI*2;for(const dy of [0,-.035]){const y=top(a)+dy,p=sample(y,a);collarPos.push(p[0]+.043*Math.sin(a),y,p[2]+.043*Math.cos(a));}if(i<n){const k=i*2;collarIdx.push(k,k+1,k+2,k+1,k+3,k+2);}}
  const cg=new T.BufferGeometry();cg.setAttribute('position',new T.Float32BufferAttribute(collarPos,3));cg.setIndex(collarIdx);cg.computeVertexNormals();add(cg,collar).name='White low V collar';
  const belt=add(new T.TorusGeometry(1,.032,8,n),black);belt.rotation.x=Math.PI/2;belt.position.y=.40;belt.scale.set(Math.abs(sample(.40,Math.PI/2)[0])+.095,Math.abs(sample(.40,0)[2])+.095,1);
  ell(root,jade,0,.40,sample(.40,0)[2]+.125,.11,.047,.027);
  ell(root,gold,0,.52,sample(.52,0)[2]+.077,.115,.095,.023);ell(root,red,0,.52,sample(.52,0)[2]+.092,.095,.076,.018);
  // Sleeves follow shoulder bones, leaving the rounded paws exposed.
  for(const name of ['L arm skin','R arm skin']){const source=model.getObjectByName(name);if(!source?.isSkinnedMesh)continue;
   rings([[-.015,.135,.13,0],[-.06,.172,.153,0],[-.16,.183,.165,0],[-.23,.162,.15,0],[-.23,.137,.128,0]],red,'Draped shoulder sleeve',{source,bone:0});}
 }else if(id==='royal-shoes'){
  // New shoe geometry, not a copy of the foot skin: rounded toe box, open cuff and flat separate outsole.
  for(const name of ['L leg skin','R leg skin']){
   const source=model.getObjectByName(name);if(!source?.isSkinnedMesh)throw Error('Royal shoes require articulated feet');
   const ankle=source.skeleton.bones[2],ankleY=source.skeleton.bones[1].position.y+ankle.position.y;
   const y=ankleY;const soleMat=mat(0x100e13);
   rings([[y-.112,.001,.001,.06],[y-.112,.132,.205,.065],[y-.095,.144,.215,.065],[y-.075,.144,.215,.065],[y-.073,.131,.202,.065],[y-.073,.001,.001,.06]],soleMat,'Separate flat outsole '+name,{source,bone:2});
   rings([[y-.081,.139,.207,.065],[y-.045,.144,.209,.062],[y+.005,.137,.181,.045],[y+.048,.122,.128,.020],[y+.063,.117,.108,.010],[y+.063,.098,.091,.010],[y+.025,.098,.09,.01]],black,'Sculpted black shoe upper '+name,{source,bone:2});
   rings([[y-.077,.145,.216,.065],[y-.068,.145,.216,.065]],gold,'Fine gold welt '+name,{source,bone:2});
  }
 }
 else throw Error('Unknown royal item');
 model.add(root);return root;
}
export function stepRoyalItem(T,root,dt,eligible,model){
 if(!root)return;
 const p=stepRoyalFanIdle(root.userData.state,dt,{equipped:root.visible,stationary:eligible,blocked:!eligible});
 if(root.userData.lastOpen!==p.open){root.userData.fan.setOpen(p.open);root.userData.lastOpen=p.open;}
 if(!p.active)return;
 const left=model.getObjectByName('L arm'),right=model.getObjectByName('R arm');
 const ls=left?.getObjectByName('Shoulder'),le=left?.getObjectByName('Elbow'),lw=left?.getObjectByName('Wrist');
 const rs=right?.getObjectByName('Shoulder'),re=right?.getObjectByName('Elbow');
 if(!ls||!le||!lw||!rs||!re)return;
 ls.rotation.x=T.MathUtils.lerp(ls.rotation.x,-1.35,p.raise);ls.rotation.z=T.MathUtils.lerp(ls.rotation.z,.38,p.raise);
 le.rotation.x=T.MathUtils.lerp(le.rotation.x,-.72,p.raise);
 lw.rotation.x=T.MathUtils.lerp(lw.rotation.x,-.25+.32*p.wave,p.raise);
 rs.rotation.x=T.MathUtils.lerp(rs.rotation.x,-1.15,p.opposite);rs.rotation.z=T.MathUtils.lerp(rs.rotation.z,-.38,p.opposite);re.rotation.x=T.MathUtils.lerp(re.rotation.x,-.65,p.opposite);
}
