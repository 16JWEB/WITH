// Santa's second quest. Completed-round counters are read from the existing wallet.
export const SANTA_TARGET=5;
export const SANTA_GAMES=Object.freeze([['drop-the-beat','DROP THE BEAT'],['word-catch','워드 캐치'],['word-alchemist','워드 알케미스트'],['word-matching','워드 매칭']]);
export function createSantaQuest({admin=false,canAccess,canTest=()=>false,storage=()=>localStorage,readGame}){
 const key='WITH.'+(admin?'admin.':'')+'world.santa-poly.v1',testKey=key+'.test-complete',valid=['none','accepted','received','learned'];
 let state='none',counts=null,pending=null;
 function read(){try{const v=storage().getItem(key);return v===null?'none':valid.includes(v)?v:null;}catch{return null;}}
 function change(from,to){if(!canAccess()||read()!==from)return false;try{storage().setItem(key,to);state=to;return true;}catch{return false;}}
 state=read();
 function testReady(){try{return admin&&canTest()&&canAccess()&&read()==='accepted'&&storage().getItem(testKey)==='1';}catch{return false;}}
 function completeForTest(){if(!admin||!canTest()||!canAccess()||read()!=='accepted')return false;try{storage().setItem(testKey,'1');return true;}catch{return false;}}
 // Separate from the legacy count simulation: test completion grants no ordinary
 // inventory reward, enters the normal learned state and is guarded at mutation time.
 function finishForTest(){
  if(!admin||!canTest()||!canAccess())return false;
  const current=read();if(current===null)return false;if(current==='learned')return true;
  try{storage().setItem(key,'learned');state='learned';}catch{return false;}
  try{storage().removeItem(testKey);}catch{}
  return true;
 }
 async function refresh(){if(!canAccess())return null;if(pending)return pending;pending=(async()=>{try{const r=await Promise.all(SANTA_GAMES.map(([id])=>readGame(id)));counts=r.every(v=>v?.ok&&Number.isSafeInteger(v.count)&&v.count>=0)?r.map(v=>v.count):null;return counts;}catch{counts=null;return null;}finally{pending=null;}})();return pending;}
 return {key,get state(){return canAccess()?read():null;},get learned(){return canAccess()&&read()==='learned';},get counts(){return testReady()?SANTA_GAMES.map(()=>SANTA_TARGET):counts?.slice()??null;},get ready(){return testReady()||!!counts&&counts.every(n=>n>=SANTA_TARGET);},completeForTest,finishForTest,refresh,accept:()=>change('none','accepted'),async claim(){if(testReady()){const ok=change('accepted','received');if(ok)try{storage().removeItem(testKey);}catch{}return ok;}const c=await refresh();return !!c&&c.every(n=>n>=SANTA_TARGET)&&change('accepted','received');},learn:()=>change('received','learned')};
}
// Angular, irregular rock: the support height follows the actual lowest vertex.
// Rotation is in world space, not reset when the player changes facing.
export function createRockForm(T,{player}){
 const root=new T.Group();root.name='Polymorph · rough rock';root.visible=false;player.add(root);
 const geo=new T.IcosahedronGeometry(.68,0),pos=geo.attributes.position,vertices=[];
 for(let j=0;j<pos.count;j++){const x=pos.getX(j),y=pos.getY(j),z=pos.getZ(j);const k=1+.17*Math.sin(x*8+y*5-z*7)+.08*Math.cos(y*12+z*5);const v=new T.Vector3(x*k*1.13,y*k*.85,z*k*.93);pos.setXYZ(j,v.x,v.y,v.z);vertices.push(v);}
 geo.computeVertexNormals();geo.computeBoundingSphere();
 const color=[];for(let j=0;j<pos.count;j+=3){const n=.74+.20*(.5+.5*Math.sin(j*7.13));for(let k=0;k<3;k++)color.push(n*.82,n*.78,n*.72);}geo.setAttribute('color',new T.Float32BufferAttribute(color,3));
 const rock=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:1,metalness:0}));rock.castShadow=true;rock.receiveShadow=true;root.add(rock);
 const orientation=new T.Quaternion(),inverse=new T.Quaternion(),delta=new T.Quaternion(),axis=new T.Vector3(),tmp=new T.Vector3(),previous=new T.Vector3();let phase=0,active=false;
 function place(hop=0){player.getWorldQuaternion(inverse).invert();rock.quaternion.copy(inverse).multiply(orientation).normalize();let low=Infinity;for(const v of vertices)low=Math.min(low,tmp.copy(v).applyQuaternion(orientation).y);rock.position.y=-low+hop;}
 function set(on){active=!!on;root.visible=active;if(active){orientation.identity();phase=0;previous.copy(player.position);place();}}
 function update(){if(!active)return;const dx=player.position.x-previous.x,dz=player.position.z-previous.z;previous.copy(player.position);const d=Math.hypot(dx,dz);if(d>.00001&&d<2){axis.set(dz/d,0,-dx/d);const before=phase;phase+=d/.60;const pulse=x=>x+.15*Math.sin(x*5);delta.setFromAxisAngle(axis,pulse(phase)-pulse(before));orientation.premultiply(delta).normalize();}const bump=d>.00001&&d<2?.035*Math.pow(Math.max(0,Math.sin(phase*5)),7):0;place(bump);}
 return {set,update,get active(){return active;},root};
}

 // Hidden transformation pool. Persist unlock only after the reveal completes.
 export function createMysteryForm(T,{player,rock,key,storage=()=>localStorage,random=Math.random}){
 const colors=[0xe94b58,0xffcf42,0xf48cb7,0x915bc8,0xfff3df,0xf58245];
 const pool=[{id:'rock',unlock:0},{id:'tulip',unlock:10}];
 const saveKey=key+'.mystery.v1';let progress={count:0,unlocked:0};
 try{const v=JSON.parse(storage().getItem(saveKey));if(v&&Number.isSafeInteger(v.count)&&v.count>=0)progress={count:v.count,unlocked:v.unlocked===10?10:0};}catch{}
 function save(){try{storage().setItem(saveKey,JSON.stringify(progress));}catch{}}
 const root=new T.Group();root.visible=false;player.add(root);
 const green=new T.MeshStandardMaterial({color:0x4c9244,roughness:.84,side:T.DoubleSide});
 const petals=new T.MeshStandardMaterial({color:colors[0],roughness:.84,side:T.DoubleSide});
 const stem=new T.Mesh(new T.CylinderGeometry(.018,.024,.58,8),green);stem.position.y=.29;root.add(stem);
 function surface(rows,cols,fn,mat){const v=[],idx=[];for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){v.push(...fn(i/rows,j/cols));}for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){const a=i*(cols+1)+j,b=a+cols+1;idx.push(a,b,a+1,a+1,b,b+1);}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(idx);g.computeVertexNormals();const m=new T.Mesh(g,mat);m.castShadow=true;root.add(m);}
 for(let k=0;k<2;k++){const a=k*2.85+.6,dx=Math.cos(a),dz=Math.sin(a);surface(8,4,(t,u)=>{const w=.092*Math.pow(Math.sin(Math.PI*t),.85),v=u*2-1,d=.31*t*t;return [dx*d-dz*w*v,.08+k*.09+.43*t-.1*t*t+.028*(1-v*v)*Math.sin(Math.PI*t),dz*d+dx*w*v];},green);}
 for(let k=0;k<6;k++){const a=k*Math.PI/3,ca=Math.cos(a),sa=Math.sin(a),inner=k%2;surface(7,6,(t,u)=>{const v=u*2-1,w=(.035+.087*Math.sin(Math.PI*t*.78))*Math.pow(Math.max(.005,1-t*.98),.40),radius=.042+.111*Math.sin(t*Math.PI*.61)-.029*t*t+(inner?.008:0),r=radius-.025*v*v*Math.sin(Math.PI*t);return [ca*r-sa*w*v,.535+.235*t+.045*(1-v*v)*t*t+(inner?.014:0),sa*r+ca*w*v];},petals);}
 const glow=new T.Group();glow.visible=false;player.add(glow);
 const gm=new T.MeshBasicMaterial({color:0xffd45c,transparent:true,opacity:.85,depthWrite:false,blending:T.AdditiveBlending});
 const rayCore=new T.MeshBasicMaterial({color:0xfff4b5,transparent:true,opacity:.95,depthWrite:false,blending:T.AdditiveBlending});
 const rays=[],rayGeometry=new T.SphereGeometry(1,8,6),up=new T.Vector3(0,1,0);
 const center=new T.Vector3(0,.25,0);
 for(let i=0;i<24;i++){
  const a=i*2.3999632297,y=.12+.84*((i*.61803398875)%1),horizontal=Math.sqrt(1-y*y);
  const direction=new T.Vector3(Math.cos(a)*horizontal,y,Math.sin(a)*horizontal);
  const ray=new T.Group(),halo=new T.Mesh(rayGeometry,gm),core=new T.Mesh(rayGeometry,rayCore);
  halo.scale.set(.045,1,.045);core.scale.set(.015,.94,.015);
  ray.add(halo,core);ray.quaternion.setFromUnitVectors(up,direction);glow.add(ray);
  rays.push({ray,direction,phase:i/24,speed:1.15+(i%5)*.085});
 }
 // Ground-anchored gold smoke burst: soft procedural billboards, pooled once.
 const burst=new T.Group();burst.visible=false;(player.parent||player).add(burst);
 const smokeSize=64,smokePixels=new Uint8Array(smokeSize*smokeSize*4);
 for(let y=0;y<smokeSize;y++)for(let x=0;x<smokeSize;x++){
  const u=(x+.5)/smokeSize*2-1,v=(y+.5)/smokeSize*2-1,r=Math.hypot(u,v);
  const edge=Math.max(0,1-r*r),cloud=.68+.16*Math.sin(u*9+v*4)+.12*Math.cos(v*12-u*5);
  const i=(y*smokeSize+x)*4;smokePixels[i]=255;smokePixels[i+1]=255;smokePixels[i+2]=255;
  smokePixels[i+3]=Math.round(255*Math.min(1,Math.pow(edge,1.65)*Math.max(0,cloud)));
 }
 const smokeTexture=new T.DataTexture(smokePixels,smokeSize,smokeSize,T.RGBAFormat);
 smokeTexture.minFilter=T.LinearFilter;smokeTexture.magFilter=T.LinearFilter;smokeTexture.needsUpdate=true;
 const puffs=[];
 for(let i=0;i<18;i++){
  const material=new T.SpriteMaterial({map:smokeTexture,color:[0xffcb55,0xe5a83b,0xffe5a0][i%3],transparent:true,opacity:0,depthWrite:false});
  const sprite=new T.Sprite(material);burst.add(sprite);
  puffs.push({sprite,material,angle:i*2.3999632297,spread:.55+(i%5)*.17,lift:.52+(i%4)*.19,delay:(i%3)*.035,spin:(i%2?1:-1)*(.35+(i%4)*.12)});
 }
 const flashMaterial=new T.SpriteMaterial({map:smokeTexture,color:0xffe18a,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending});
 const flash=new T.Sprite(flashMaterial);burst.add(flash);
 let burstAge=-1;
 function paintBurst(t){
  if(t>=1.45){burst.visible=false;burstAge=-1;return;}
  const flashP=Math.min(1,t/.3);flashMaterial.opacity=.85*(1-flashP);flash.position.set(0,.09+flashP*.2,0);flash.scale.setScalar(.55+flashP*1.8);
  for(const {sprite,material,angle,spread,lift,delay,spin} of puffs){
   const p=Math.max(0,Math.min(1,(t-delay)/1.3)),expand=1-Math.pow(1-p,3);
   const radius=.08+spread*expand,scale=.24+.88*expand;
   sprite.position.set(Math.cos(angle)*radius,.10+lift*expand,Math.sin(angle)*radius);
   sprite.scale.set(scale,scale*.92,1);material.rotation=angle+spin*p;
   material.opacity=t<delay?0:.76*(1-p)*(1-p);
  }
 }
 function startBurst(){
  if(burst.parent!==player)burst.position.copy(player.position);else burst.position.set(0,0,0);
  burstAge=0;burst.visible=true;paintBurst(0);
 }
 function stopBurst(){burstAge=-1;burst.visible=false;}
 let active=false,form='rock',elapsed=0,reveal=false;
 function show(id){form=id;rock.set(id==='rock');root.visible=id==='tulip';if(root.visible)petals.color.setHex(colors[Math.floor(random()*colors.length)]);}
 function paintGathering(t){
  glow.visible=true;
  const intensity=.78+.14*Math.sin(t*8);
  gm.opacity=intensity*.72;rayCore.opacity=intensity;
  for(const {ray,direction,phase,speed} of rays){
   const p=(t*speed+phase)%1,outer=2.35,inner=.06;
   const radius=outer+(inner-outer)*p;
   const halfLength=Math.min(.38+.14*(1-p),Math.max(.015,radius-inner));
   ray.position.copy(center).addScaledVector(direction,radius);
   ray.scale.set(1,halfLength,1);
   ray.visible=true;
  }
 }
 function set(on){active=!!on;stopBurst();glow.visible=false;root.visible=false;rock.set(false);elapsed=0;reveal=false;if(!active)return;progress.count=Math.min(Number.MAX_SAFE_INTEGER,progress.count+1);reveal=progress.count>=10&&progress.unlocked<10;save();const available=pool.filter(x=>x.unlock<=progress.unlocked);show(reveal?'rock':available[Math.floor(random()*available.length)].id);if(reveal)paintGathering(0);}
 function update(dt){if(!active)return;const step=Math.max(0,dt||0);elapsed+=step;if(burstAge>=0){burstAge+=step;paintBurst(burstAge);}if(reveal&&elapsed>=5){reveal=false;glow.visible=false;show('tulip');progress.unlocked=10;save();startBurst();}else if(reveal){paintGathering(elapsed);}if(form==='rock')rock.update();else root.rotation.z=.045*Math.sin(elapsed*3);}
 // Recast in place without resetting an in-progress first unlock animation.
 function reroll(){if(!active||reveal)return false;set(true);return true;}
 return {set,reroll,update,get previewRoot(){return form==='rock'?rock.root:root;},get form(){return form;}};
 }

// Follow-up must be accepted from Santa after learning polymorph; legacy completed records remain valid.
export function createDiscipleQuest({santaQuest,canAccess,storage=()=>localStorage}){
 const key=santaQuest.key+'.disciple.v1';
 function state(){if(!canAccess())return null;const p=santaQuest.state;if(p!=='learned')return p===null?null:'new';try{const v=storage().getItem(key);return v==='met'?'done':v==='accepted'?'active':v===null?'available':null;}catch{return null;}}
 function accept(){if(state()!=='available')return false;try{storage().setItem(key,'accepted');return true;}catch{return false;}}
 function meet(){const s=state();if(s==='done')return {ok:true,first:false};if(s!=='active')return {ok:false,first:false};try{storage().setItem(key,'met');return {ok:true,first:true};}catch{return {ok:false,first:false};}}
 return {key,get state(){return state();},accept,meet};
}
