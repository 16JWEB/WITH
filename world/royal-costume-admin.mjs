import {createRoyalFanMesh,createRoyalFanIdle,stepRoyalFanIdle} from './royal-fan-prototype.mjs';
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
 if(id==='royal-fan'){
  const wrist=model.getObjectByName('L arm')?.getObjectByName('Wrist');if(!wrist)throw Error('Royal fan wrist unavailable');
  const fan=createRoyalFanMesh(T,{compact});root.add(fan.root);root.position.set(-.035,-.07,.06);
  fan.root.rotation.set(.2,.5,-.45);root.userData.fan=fan;root.userData.state=createRoyalFanIdle();wrist.add(root);return root;
 }
 if(id==='royal-hat'){ell(root,black,0,1.99,-.06,.49,.19,.44);ell(root,black,0,2.12,-.12,.34,.21,.32);for(const sign of [-1,1])ell(root,black,sign*.16,2.33,-.22,.075,.22,.10);}
 else if(id==='royal-robe'){
  const pos=[],idx=[],rows=20,n=compact?32:48;
  for(let i=0;i<=rows;i++){const y=.17+i/rows*.73;for(let j=0;j<=n;j++){const a=j/n*Math.PI*2,p=sample(y,a),extra=.045+.15*(1-i/rows);pos.push(p[0]+Math.sin(a)*extra,y,p[2]+Math.cos(a)*extra);}}
  for(let i=0;i<rows;i++)for(let j=0;j<n;j++){const a=i*(n+1)+j,b=a+n+1;idx.push(a,b,a+1,b,b+1,a+1);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();add(g,red);
  const belt=add(new T.TorusGeometry(1,.045,8,n),black);belt.rotation.x=Math.PI/2;belt.position.y=.52;belt.scale.set(Math.abs(sample(.52,Math.PI/2)[0])+.06,Math.abs(sample(.52,0)[2])+.06,1);
  ell(root,jade,0,.52,sample(.52,0)[2]+.10,.11,.055,.025);ell(root,gold,0,.78,sample(.78,0)[2]+.07,.16,.16,.025);ell(root,red,0,.78,sample(.78,0)[2]+.09,.13,.13,.02);
 }else if(id==='royal-shoes'){for(const sign of [-1,1])ell(root,black,sign*.245,.13,.09,.17,.13,.23);}
 else throw Error('Unknown royal item');
 model.add(root);return root;
}
export function stepRoyalItem(T,root,dt,eligible,model){
 if(!root)return;
 const p=stepRoyalFanIdle(root.userData.state,dt,{equipped:root.visible,stationary:eligible,blocked:!eligible});
 root.userData.fan.setOpen(p.open);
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
