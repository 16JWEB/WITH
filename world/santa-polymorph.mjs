// Santa's second quest. Completed-round counters are read from the existing wallet.
export const SANTA_GAMES=Object.freeze([['drop-the-beat','DROP THE BEAT'],['word-catch','워드 캐치'],['word-alchemist','워드 알케미스트'],['word-matching','워드 매칭']]);
export function createSantaQuest({admin=false,canAccess,storage=()=>localStorage,readGame}){
 const key='WITH.'+(admin?'admin.':'')+'world.santa-poly.v1',valid=['none','accepted','received','learned'];
 let state='none',counts=null,pending=null;
 function read(){try{const v=storage().getItem(key);return v===null?'none':valid.includes(v)?v:null;}catch{return null;}}
 function change(from,to){if(!canAccess()||read()!==from)return false;try{storage().setItem(key,to);state=to;return true;}catch{return false;}}
 state=read();
 async function refresh(){if(!canAccess())return null;if(pending)return pending;pending=(async()=>{try{const r=await Promise.all(SANTA_GAMES.map(([id])=>readGame(id)));counts=r.every(v=>v?.ok&&Number.isSafeInteger(v.count)&&v.count>=0)?r.map(v=>v.count):null;return counts;}catch{counts=null;return null;}finally{pending=null;}})();return pending;}
 return {key,get state(){return canAccess()?read():null;},get learned(){return canAccess()&&read()==='learned';},get counts(){return counts?.slice()??null;},get ready(){return !!counts&&counts.every(n=>n>=10);},refresh,accept:()=>change('none','accepted'),async claim(){const c=await refresh();return !!c&&c.every(n=>n>=10)&&change('accepted','received');},learn:()=>change('received','learned')};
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
