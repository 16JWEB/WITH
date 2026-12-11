// Santa's second quest. Completed-round counters are read from the existing wallet.
export const SANTA_GAMES=Object.freeze([['drop-the-beat','DROP THE BEAT'],['word-catch','워드 캐치'],['word-alchemist','워드 알케미스트'],['word-matching','워드 매칭']]);
export function createSantaQuest({admin=false,canAccess,canTest=()=>false,storage=()=>localStorage,readGame}){
 const key='WITH.'+(admin?'admin.':'')+'world.santa-poly.v1',testKey=key+'.test-complete',valid=['none','accepted','received','learned'];
 let state='none',counts=null,pending=null;
 function read(){try{const v=storage().getItem(key);return v===null?'none':valid.includes(v)?v:null;}catch{return null;}}
 function change(from,to){if(!canAccess()||read()!==from)return false;try{storage().setItem(key,to);state=to;return true;}catch{return false;}}
 state=read();
 function testReady(){try{return admin&&canTest()&&canAccess()&&read()==='accepted'&&storage().getItem(testKey)==='1';}catch{return false;}}
 function completeForTest(){if(!admin||!canTest()||!canAccess()||read()!=='accepted')return false;try{storage().setItem(testKey,'1');return true;}catch{return false;}}
 async function refresh(){if(!canAccess())return null;if(pending)return pending;pending=(async()=>{try{const r=await Promise.all(SANTA_GAMES.map(([id])=>readGame(id)));counts=r.every(v=>v?.ok&&Number.isSafeInteger(v.count)&&v.count>=0)?r.map(v=>v.count):null;return counts;}catch{counts=null;return null;}finally{pending=null;}})();return pending;}
 return {key,get state(){return canAccess()?read():null;},get learned(){return canAccess()&&read()==='learned';},get counts(){return testReady()?SANTA_GAMES.map(()=>10):counts?.slice()??null;},get ready(){return testReady()||!!counts&&counts.every(n=>n>=10);},completeForTest,refresh,accept:()=>change('none','accepted'),async claim(){if(testReady()){const ok=change('accepted','received');if(ok)try{storage().removeItem(testKey);}catch{}return ok;}const c=await refresh();return !!c&&c.every(n=>n>=10)&&change('accepted','received');},learn:()=>change('received','learned')};
}
// Angular rock disguise; compact limbs emerge only during movement.
export function createRockForm(T,{player}){
 const root=new T.Group();root.name='Polymorph · rough rock';root.visible=false;player.add(root);
 const geo=new T.IcosahedronGeometry(.68,0),pos=geo.attributes.position,vertices=[];
 for(let j=0;j<pos.count;j++){const x=pos.getX(j),y=pos.getY(j),z=pos.getZ(j);const k=1+.17*Math.sin(x*8+y*5-z*7)+.08*Math.cos(y*12+z*5);const v=new T.Vector3(x*k*1.13,y*k*.85,z*k*.93);pos.setXYZ(j,v.x,v.y,v.z);vertices.push(v);}
 geo.computeVertexNormals();geo.computeBoundingSphere();
 const color=[];for(let j=0;j<pos.count;j+=3){const n=.74+.20*(.5+.5*Math.sin(j*7.13));for(let k=0;k<3;k++)color.push(n*.82,n*.78,n*.72);}geo.setAttribute('color',new T.Float32BufferAttribute(color,3));
 const rock=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:1,metalness:0}));rock.castShadow=true;rock.receiveShadow=true;root.add(rock);
 const body=new T.Group();root.add(body);const stoneMat=new T.MeshStandardMaterial({color:0x8d8981,roughness:1,flatShading:true});
 function pebble(parent,x,y,z,sx,sy,sz){const m=new T.Mesh(new T.IcosahedronGeometry(1,0),stoneMat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=true;parent.add(m);return m;}
 pebble(body,0,.29,0,.25,.30,.20);
 const limbs=[];for(const sign of [-1,1]){const arm=new T.Group(),leg=new T.Group();arm.position.set(sign*.22,.43,0);leg.position.set(sign*.13,.22,0);body.add(arm,leg);pebble(arm,sign*.065,-.10,0,.085,.17,.085);pebble(leg,0,-.12,0,.09,.16,.09);pebble(leg,0,-.23,.045,.10,.065,.14);limbs.push({arm,leg,sign});}
 const previous=new T.Vector3();let phase=0,active=false,blend=0;const low=Math.min(...vertices.map(v=>v.y));
 function pose(){const a=phase*Math.PI*2,bounce=Math.abs(Math.sin(a))*.065*blend;body.visible=blend>.005;body.scale.setScalar(Math.max(.001,blend));body.position.y=bounce;rock.position.y=-low+.54*blend+bounce;rock.rotation.set(.055*Math.sin(a)*blend,0,.10*Math.cos(a)*blend);for(const {arm,leg,sign} of limbs){leg.rotation.x=Math.sin(a)*sign*.95*blend;arm.rotation.x=-Math.sin(a)*sign*.85*blend;arm.rotation.z=sign*.20;}}
 function set(on){active=!!on;root.visible=active;phase=blend=0;previous.copy(player.position);pose();}
 function update(dt=0,speed){if(!active)return;dt=Math.min(.05,Math.max(0,dt));const d=Math.hypot(player.position.x-previous.x,player.position.z-previous.z);previous.copy(player.position);const moving=Number.isFinite(speed)?speed>.08:dt>0&&d/dt>.08&&d<2;blend=T.MathUtils.clamp(blend+(moving?1/.18:-1/.15)*dt,0,1);if(moving)phase=(phase+dt*3.8)%1;pose();}

 return {set,update,get active(){return active;},root};
}

 // Hidden transformation pool. Persist unlock only after the reveal completes.
 export function createMysteryForm(T,{player,rock,key,storage=()=>localStorage,random=Math.random,onCue=()=>{}}){
 const colors=[0xe94b58,0xffcf42,0xf48cb7,0x915bc8,0xfff3df,0xf58245];
 const pool=[{id:'rock',unlock:0},{id:'tulip',unlock:10}];
 const saveKey=key+'.mystery.v1';let progress={count:0,unlocked:0};
 try{const v=JSON.parse(storage().getItem(saveKey));if(v&&Number.isSafeInteger(v.count)&&v.count>=0)progress={count:v.count,unlocked:v.unlocked===10?10:0};}catch{}
 function save(){try{storage().setItem(saveKey,JSON.stringify(progress));}catch{}}
 const root=new T.Group();root.visible=false;player.add(root);
 const green=new T.MeshStandardMaterial({color:0x4c9244,roughness:.84,side:T.DoubleSide});
 const petals=new T.MeshStandardMaterial({color:colors[0],roughness:.84,side:T.DoubleSide});
 const plant=new T.Group();root.add(plant);const leafPivots=[],flower=new T.Group();plant.add(flower);let surfaceParent=plant;
 const stem=new T.Mesh(new T.CylinderGeometry(.018,.024,.58,8),green);stem.position.y=.29;plant.add(stem);
 function surface(rows,cols,fn,mat){const v=[],idx=[];for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){v.push(...fn(i/rows,j/cols));}for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){const a=i*(cols+1)+j,b=a+cols+1;idx.push(a,b,a+1,a+1,b,b+1);}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(idx);g.computeVertexNormals();const m=new T.Mesh(g,mat);m.castShadow=true;surfaceParent.add(m);return m;}
 for(let k=0;k<2;k++){const pivot=new T.Group();pivot.position.y=.08+k*.09;plant.add(pivot);leafPivots.push(pivot);surfaceParent=pivot;const a=k*2.85+.6,dx=Math.cos(a),dz=Math.sin(a);surface(8,4,(t,u)=>{const w=.092*Math.pow(Math.sin(Math.PI*t),.85),v=u*2-1,d=.31*t*t;return [dx*d-dz*w*v,.43*t-.1*t*t+.028*(1-v*v)*Math.sin(Math.PI*t),dz*d+dx*w*v];},green);}
 flower.position.y=.535;surfaceParent=flower;for(let k=0;k<6;k++){const a=k*Math.PI/3,ca=Math.cos(a),sa=Math.sin(a),inner=k%2;surface(7,6,(t,u)=>{const v=u*2-1,w=(.035+.087*Math.sin(Math.PI*t*.78))*Math.pow(Math.max(.005,1-t*.98),.40),radius=.042+.111*Math.sin(t*Math.PI*.61)-.029*t*t+(inner?.008:0),r=radius-.025*v*v*Math.sin(Math.PI*t);return [ca*r-sa*w*v,.235*t+.045*(1-v*v)*t*t+(inner?.014:0),sa*r+ca*w*v];},petals);}
 const legs=new T.Group();root.add(legs);const feet=[];for(const sign of [-1,1]){const pivot=new T.Group();pivot.position.set(sign*.043,.24,0);legs.add(pivot);const thigh=new T.Mesh(new T.CylinderGeometry(.014,.017,.12,6),green);thigh.position.y=-.06;pivot.add(thigh);const knee=new T.Group();knee.position.y=-.12;pivot.add(knee);const shin=new T.Mesh(new T.CylinderGeometry(.012,.014,.12,6),green);shin.position.y=-.06;knee.add(shin);const toe=new T.Mesh(new T.SphereGeometry(.023,6,4),green);toe.position.set(0,-.12,.014);knee.add(toe);feet.push({pivot,knee,sign});}let runBlend=0,runPhase=0;
 function posePlant(dt,speed){const moving=speed>.08;runBlend=T.MathUtils.clamp(runBlend+(moving?1/.18:-1/.15)*dt,0,1);if(moving)runPhase=(runPhase+dt*4.2)%1;const a=runPhase*Math.PI*2;legs.visible=runBlend>.005;legs.scale.setScalar(Math.max(.001,runBlend));plant.position.y=.24*runBlend;plant.scale.y=1+.30*runBlend;plant.rotation.z=.12*Math.sin(a)*runBlend;flower.rotation.z=.16*Math.sin(a-.6)*runBlend;leafPivots.forEach((p,i)=>{p.rotation.z=.19*Math.sin(a-1.2+i*2)*runBlend;p.rotation.x=.13*Math.cos(a+i*2)*runBlend;});for(const {pivot,knee,sign} of feet){pivot.rotation.x=sign*Math.sin(a)*1.05*runBlend;knee.rotation.x=Math.max(0,-sign*Math.sin(a))*.8*runBlend;}}
 const glow=new T.Group();glow.visible=false;player.add(glow);const gm=new T.MeshBasicMaterial({color:0xffd45c,transparent:true,opacity:.8,depthWrite:false,blending:T.AdditiveBlending});const rays=[];
 for(let i=0;i<18;i++){const ray=new T.Mesh(new T.SphereGeometry(.055,6,4),gm);glow.add(ray);rays.push(ray);}
 let active=false,form='rock',elapsed=0,reveal=false;
 function show(id){runBlend=runPhase=0;posePlant(0,0);form=id;rock.set(id==='rock');root.visible=id==='tulip';if(root.visible)petals.color.setHex(colors[Math.floor(random()*colors.length)]);}
 function set(on){active=!!on;glow.visible=false;root.visible=false;rock.set(false);elapsed=0;reveal=false;if(!active)return;progress.count=Math.min(Number.MAX_SAFE_INTEGER,progress.count+1);reveal=progress.count>=10&&progress.unlocked<10;save();const available=pool.filter(x=>x.unlock<=progress.unlocked);show(reveal?'rock':available[Math.floor(random()*available.length)].id);onCue(form);}
 function update(dt,speed=0){if(!active)return;elapsed+=Math.max(0,dt||0);if(reveal&&elapsed>=5){reveal=false;glow.visible=false;show('tulip');onCue('reveal');progress.unlocked=10;save();}else if(reveal&&elapsed>=2){glow.visible=true;const t=elapsed-2;gm.opacity=.65+.25*Math.sin(t*7);rays.forEach((m,i)=>{const a=i*2.39996+t*2,r=.25+.55*((i/18+t*.5)%1);m.position.set(Math.cos(a)*r,.15+((i*.137+t*.55)%1)*1.1,Math.sin(a)*r);m.scale.setScalar(.7+.6*Math.sin(i+t*4)**2);});}if(form==='rock')rock.update(dt,speed);else posePlant(Math.min(.05,Math.max(0,dt||0)),speed);}
 return {set,update};
 }
