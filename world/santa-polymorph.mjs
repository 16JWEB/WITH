import {ARM,LEG} from './rock-limbs-data.mjs?v=1';
// Santa's second quest. Completed-round counters are read from the existing wallet.
export const SANTA_TARGET=3;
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
 // Existing numeric unlock records are unchanged; the former tulip slot becomes walking rock.
 const pool=[{id:'rock',unlock:0},{id:'rock-limbs',unlock:10}];
 const saveKey=key+'.mystery.v1';let progress={count:0,unlocked:0};
 try{const v=JSON.parse(storage().getItem(saveKey));if(v&&Number.isSafeInteger(v.count)&&v.count>=0)progress={count:v.count,unlocked:v.unlocked===10?10:0};}catch{}
 function save(){try{storage().setItem(saveKey,JSON.stringify(progress));}catch{}}
 const root=new T.Group();root.name='Polymorph · small walking rock';root.visible=false;player.add(root);
 // Keep the original rock mesh unmodified. Load tiny separately authored indexed limb buffers.
 const stone=rock.root.children.find(n=>n.isMesh).clone();stone.name='Original rough stone';stone.rotation.set(0,0,0);
 stone.geometry.computeBoundingBox();const bounds=stone.geometry.boundingBox;
 const centerY=-bounds.min.y+.16;stone.position.set(0,centerY,0);root.add(stone);
 const limbMaterial=new T.MeshStandardMaterial({color:0x89827a,roughness:1,metalness:0});
 function authored(data){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(data.positions,3));g.setIndex(data.indices);g.computeVertexNormals();g.computeBoundingSphere();return g;}
 const armGeometry=authored(ARM),legGeometry=authored(LEG),arms=[],legs=[];
 for(const side of [-1,1]){
  const arm=new T.Group();arm.name=side<0?'Small left arm':'Small right arm';arm.position.set(side*Math.max(.35,Math.min(.59,bounds.max.x*.78)),centerY-.045,0);arm.rotation.z=side*.55;
  const a=new T.Mesh(armGeometry,limbMaterial);a.castShadow=true;arm.add(a);root.add(arm);arms.push(arm);
  const leg=new T.Group();leg.name=side<0?'Small left leg':'Small right leg';leg.position.set(side*.22,.18,.045);
  const l=new T.Mesh(legGeometry,limbMaterial);l.castShadow=true;leg.add(l);root.add(leg);legs.push(leg);
 }
 const previous=player.position.clone();let walkPhase=0,walkWeight=0;
 function resetWalk(){previous.copy(player.position);walkPhase=0;walkWeight=0;root.rotation.set(0,0,0);stone.position.y=centerY;for(let i=0;i<2;i++){arms[i].rotation.set(0,0,i===0?-.55:.55);legs[i].rotation.set(0,0,0);}}
 function walk(dt){const dx=player.position.x-previous.x,dz=player.position.z-previous.z,d=Math.hypot(dx,dz);previous.copy(player.position);
  const moving=d>.00001&&d<2;walkWeight+=(Number(moving)-walkWeight)*(1-Math.exp(-dt*14));if(moving)walkPhase+=d*15;
  const idle=.025*Math.sin(elapsed*2.6),bounce=.018*Math.abs(Math.sin(walkPhase))*walkWeight;stone.position.y=centerY+bounce;stone.rotation.z=.035*Math.sin(walkPhase)*walkWeight+idle;
  for(let i=0;i<2;i++){const swing=Math.sin(walkPhase+i*Math.PI)*walkWeight;arms[i].rotation.x=-swing*.34;arms[i].rotation.z=(i===0?-.55:.55)+idle;legs[i].rotation.x=swing*.42;}
 }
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
 function show(id){form=id;rock.set(id==='rock');root.visible=id==='rock-limbs';if(root.visible)resetWalk();}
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
 function update(dt){if(!active)return;const step=Math.max(0,dt||0);elapsed+=step;if(burstAge>=0){burstAge+=step;paintBurst(burstAge);}if(reveal&&elapsed>=5){reveal=false;glow.visible=false;show('rock-limbs');progress.unlocked=10;save();startBurst();}else if(reveal){paintGathering(elapsed);}if(form==='rock')rock.update();else walk(step);}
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
