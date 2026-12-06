// One welcome gift in each device-local world namespace.
export const CHRISTMAS_GIFT_PARTS=Object.freeze(['santa-hat','winter-scarf']);
export const GIFT_SPEC=Object.freeze({x:0,z:17.3,radius:3.1,label:Object.freeze({x:0,y:2.45,z:17.3})});
export function giftKey(admin){return admin?'WITH.admin.world.christmas-gift.v1':'WITH.world.christmas-gift.v1';}
export function createChristmasGiftStore({storage,admin=false,legacy=false,canAccess=()=>true}){
 const key=giftKey(admin),valid=v=>['pending','legacy','claimed'].includes(v);let state='pending',ready=false;
 try{if(canAccess()){const st=storage(),old=st.getItem(key);if(old===null){state=legacy?'legacy':'pending';st.setItem(key,state);ready=true;}else if(valid(old)){state=old;ready=true;}}}catch{}
 function read(){try{if(!canAccess())return false;const v=storage().getItem(key);if(valid(v)){state=v;ready=true;return true;}}catch{}return false;}
 function claim(){if(!read())return {ok:false,code:'storage'};if(state==='claimed')return {ok:true,duplicate:true};const wasLegacy=state==='legacy';try{storage().setItem(key,'claimed');state='claimed';return {ok:true,duplicate:false,legacy:wasLegacy};}catch{return {ok:false,code:'storage'};}}
 return {key,read,claim,get ready(){return ready;},get owned(){return ready&&state!=='pending';},get opened(){return ready&&state==='claimed';}};
}
export function nearChristmasGift(p){return !!p&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&Math.hypot(p.x-GIFT_SPEC.x,p.z-GIFT_SPEC.z)<=GIFT_SPEC.radius;}
export function buildChristmasGift(T,{compact=false,opened=false}={}){
 const root=new T.Group();root.name='WITH · 별빛 환영 선물상자';root.position.set(GIFT_SPEC.x,.045,GIFT_SPEC.z);
 const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.54,...extra}),blue=mat(0x315e89),ice=mat(0x82bace,{metalness:.12}),gold=mat(0xe8c273,{metalness:.5,roughness:.31}),inside=mat(0x132d49),shine=new T.MeshBasicMaterial({color:0xffe6a1,toneMapped:false}),spark=new T.MeshBasicMaterial({color:0xffe6ae,transparent:true,opacity:.9,depthWrite:false,toneMapped:false});
 const box=new T.BoxGeometry(1,1,1);
 function block(p,m,x,y,z,w,h,d){const o=new T.Mesh(box,m);o.position.set(x,y,z);o.scale.set(w,h,d);o.castShadow=!compact;o.receiveShadow=true;p.add(o);return o;}
 block(root,inside,0,.13,0,1.85,.23,1.55);
 for(const x of [-.88,.88])block(root,blue,x,.68,0,.14,1.13,1.56);
 for(const z of [-.72,.72])block(root,blue,0,.68,z,1.63,1.13,.14);
 for(const y of [.18,1.21]){for(const z of [-.79,.79])block(root,gold,0,y,z,1.95,.075,.07);for(const x of [-.96,.96])block(root,gold,x,y,0,.075,.075,1.65);}
 for(const x of [-.9,.9])for(const z of [-.74,.74])block(root,gold,x,.68,z,.095,1.08,.095);
 for(const z of [-.80,.80]){block(root,ice,0,.68,z,.30,1.02,.055);block(root,gold,0,.68,z,.065,1.02,.065);}
 for(const x of [-.96,.96]){block(root,ice,x,.68,0,.055,1.02,.30);block(root,gold,x,.68,0,.065,1.02,.065);}
 const lid=new T.Group();lid.position.set(0,1.25,-.82);root.add(lid);
 block(lid,blue,0,.11,.82,2.05,.22,1.77);block(lid,ice,0,.24,.82,.34,.055,1.78);block(lid,ice,0,.24,.82,2.05,.055,.32);
 for(const z of [-.065,1.705])block(lid,gold,0,.10,z,2.08,.10,.06);
 for(const x of [-1.01,1.01])block(lid,gold,x,.10,.82,.06,.10,1.77);
 const shape=new T.Shape();for(let i=0;i<10;i++){const a=Math.PI/2+i*Math.PI/5,r=i%2?.16:.34;i?shape.lineTo(Math.cos(a)*r,Math.sin(a)*r):shape.moveTo(Math.cos(a)*r,Math.sin(a)*r);}shape.closePath();
 const badge=new T.Mesh(new T.ExtrudeGeometry(shape,{depth:.055,bevelEnabled:true,bevelThickness:.015,bevelSize:.015,bevelSegments:1,steps:1}),gold);badge.position.set(0,.79,.84);root.add(badge);
 const gem=new T.Mesh(new T.OctahedronGeometry(.18,0),shine);gem.position.set(0,.79,.92);root.add(gem);
 const ribbon=new T.Group();ribbon.position.set(0,.35,.82);lid.add(ribbon);
 for(const d of [-1,1]){const loop=new T.Mesh(new T.TorusGeometry(.26,.075,compact?6:10,compact?16:24),ice);loop.position.set(d*.24,.09,0);loop.scale.set(1.1,.68,1);loop.rotation.z=d*.42;ribbon.add(loop);}
 ribbon.add(new T.Mesh(new T.SphereGeometry(.15,12,8),gold));
 const halo=new T.Mesh(new T.RingGeometry(1.13,1.24,48),new T.MeshBasicMaterial({color:0xffd992,transparent:true,opacity:.65,side:T.DoubleSide,depthWrite:false,toneMapped:false}));halo.rotation.x=-Math.PI/2;halo.position.y=.013;root.add(halo);
 const sparks=new T.Group();root.add(sparks);const sparkGeo=new T.OctahedronGeometry(.045,0);for(let i=0;i<(compact?8:14);i++)sparks.add(new T.Mesh(sparkGeo,spark));
 let start=opened?-1e6:null,isOpen=opened;lid.rotation.x=opened?-1.83:0;
 function open(){if(!isOpen){isOpen=true;start=null;}}
 function update(t){if(!Number.isFinite(t))return;if(isOpen&&start===null)start=t;const age=isOpen?Math.max(0,t-start):0;if(isOpen){const q=Math.min(1,age/.85);lid.rotation.x=-1.83*(1-(1-q)**3);}halo.visible=!isOpen||age<2;halo.material.opacity=isOpen?.65*Math.max(0,1-age/2):.46+.18*Math.sin(t*2);sparks.visible=!isOpen||age<2.2;if(!sparks.visible)return;for(const [i,p] of sparks.children.entries()){const a=t*.65+i*2.399963,r=isOpen?1+age*.55:1.12+.12*Math.sin(i*2);p.position.set(Math.cos(a)*r,.38+(i%5)*.27+(isOpen?age*.75:.12*Math.sin(t*2+i)),Math.sin(a)*r);p.rotation.y=t+i;p.scale.setScalar(isOpen?Math.max(.05,1-age/2.2):.65+.35*Math.sin(t*2+i)**2);}}
 return {root,...GIFT_SPEC,near:nearChristmasGift,open,update,obstacles:[{x:GIFT_SPEC.x,z:GIFT_SPEC.z,r:1.29,h:1.5,cameraSpheres:[{x:GIFT_SPEC.x,y:.75,z:GIFT_SPEC.z,r:1.15}]}]};
}
