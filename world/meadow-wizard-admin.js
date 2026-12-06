// Traveling Santa wizard: seated model, separate from persistent quest state.
export const WIZARD=Object.freeze({x:0,z:2.65,radius:2.9,label:Object.freeze({x:0,y:2.80,z:2.65})});
export function nearWizard(p){return !!p&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&Math.hypot(p.x-WIZARD.x,p.z-WIZARD.z)<=WIZARD.radius;}
export function buildMeadowWizard(T,{compact=false}={}){
 const root=new T.Group();root.name='벚꽃 아래 여행하는 마법사 산타';root.position.set(WIZARD.x,.04,WIZARD.z);
 const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.76,...extra}),m={fur:mat(0xf5e5b9),inner:mat(0xe9b2af),dark:mat(0x493a40),cheek:mat(0xf0aba6),violet:mat(0xa92d40),lav:mat(0xfff1db),deep:mat(0x681d32),beard:mat(0xfff8eb),belt:mat(0x4d3130),sack:mat(0xb98656),gold:mat(0xd7ad65,{metalness:.35,roughness:.42}),wood:mat(0x86613f),gem:mat(0xbdd8ff,{emissive:0x7796d8,emissiveIntensity:.35}),cream:mat(0xfff2d7),cushion:mat(0x8aab91)};
 const sphere=new T.SphereGeometry(1,compact?12:20,compact?8:14),cyl=new T.CylinderGeometry(1,1,1,compact?16:28);
 function oval(p,k,x,y,z,sx,sy,sz,rz=0){const o=new T.Mesh(sphere,m[k]);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.rotation.z=rz;p.add(o);return o;}
 function mesh(p,g,k,x,y,z){const o=new T.Mesh(g,m[k]);o.position.set(x,y,z);p.add(o);return o;}
 // Low round cushion, seated body, relaxed paws, half-closed eyes.
 oval(root,'deep',0,.105,0,.81,.105,.65);oval(root,'cushion',0,.18,0,.76,.16,.60);
 const plush=new T.Group();root.add(plush);
 oval(plush,'violet',0,.61,-.04,.56,.54,.42);
 oval(plush,'deep',0,.31,-.04,.64,.19,.47);
 oval(plush,'lav',0,.86,.06,.51,.17,.43);
 oval(plush,'belt',0,.53,-.02,.57,.095,.43);
 oval(plush,'gold',0,.53,.413,.11,.082,.035);oval(plush,'belt',0,.53,.446,.067,.041,.018);
 for(const d of [-1,1])oval(plush,'lav',d*.43,.44,.28,.20,.095,.22);
 for(const d of [-1,1]){
  oval(plush,'fur',d*.32,.27,.34,.27,.16,.29);
  oval(plush,'violet',d*.47,.59,.11,.19,.29,.22,-d*.35);
  oval(plush,'fur',d*.40,.40,.35,.18,.15,.19);
 }
 oval(plush,'gold',0,.81,.46,.08,.08,.04);
 const head=new T.Group();head.position.set(0,1.17,0);plush.add(head);
 oval(head,'fur',0,0,0,.61,.51,.48);
 for(const d of [-1,1]){
  oval(head,'fur',d*.31,.46,-.08,.14,.39,.13,-d*.22);
  oval(head,'inner',d*.31,.46,.015,.073,.29,.04,-d*.22);
  oval(head,'dark',d*.22,.045,.437,.092,.025,.025);
  oval(head,'cheek',d*.36,-.105,.375,.105,.05,.04);
 }
 oval(head,'dark',0,-.085,.48,.042,.027,.025);
 oval(head,'dark',0,-.15,.47,.045,.018,.02);
 // Soft sculpted white beard and curved moustache, keeping eyes and nose exposed.
 oval(head,'beard',0,-.34,.34,.41,.30,.24);
 for(const [x,y,z,sx,sy,sz,rz] of [[-.28,-.23,.34,.19,.23,.16,-.27],[.28,-.23,.34,.19,.23,.16,.27],[-.18,-.42,.39,.21,.25,.18,-.16],[.18,-.42,.39,.21,.25,.18,.16],[0,-.49,.40,.19,.25,.19,0]])oval(head,'beard',x,y,z,sx,sy,sz,rz);
 for(const d of [-1,1]){oval(head,'beard',d*.17,-.13,.49,.19,.08,.08,d*.23);oval(head,'beard',d*.22,.15,.40,.125,.035,.042,-d*.08);}
 oval(head,'dark',0,-.19,.576,.037,.016,.012);
 // Burgundy wizard-Santa hat with ivory fur brim, star and soft pompom.
 const hat=new T.Group();hat.position.set(0,.46,-.035);hat.rotation.z=-.13;head.add(hat);
 oval(hat,'beard',0,.02,0,.74,.11,.58);
 for(let i=0;i<14;i++){const a=i*Math.PI*2/14;oval(hat,'beard',Math.cos(a)*.57,.038,Math.sin(a)*.43,.17,.095,.16);}
 const profile=[new T.Vector2(.46,.04),new T.Vector2(.43,.20),new T.Vector2(.33,.45),new T.Vector2(.19,.72),new T.Vector2(.045,.94),new T.Vector2(0,.99)];
 const cone=new T.LatheGeometry(profile,compact?20:32);const hatPos=cone.attributes.position;for(let i=0;i<hatPos.count;i++){const y=hatPos.getY(i);hatPos.setX(i,hatPos.getX(i)+.20*y*y);}hatPos.needsUpdate=true;cone.computeVertexNormals();mesh(hat,cone,'violet',0,0,0);oval(hat,'beard',.20,1.005,0,.14,.14,.14);
 const band=mesh(hat,cyl,'gold',0,.105,0);band.scale.set(.45,.10,.45);
 const star=new T.Shape();for(let i=0;i<10;i++){const q=Math.PI/2+i*Math.PI/5,r=i%2?.065:.14;const x=Math.cos(q)*r,y=Math.sin(q)*r;i?star.lineTo(x,y):star.moveTo(x,y);}star.closePath();
 mesh(hat,new T.ExtrudeGeometry(star,{depth:.025,bevelEnabled:false}),'gold',0,.22,.414);
 // Staff resting beside the seated wizard, tilted toward the tree.
 const staff=new T.Group();staff.position.set(.68,.09,-.09);staff.rotation.z=-.21;root.add(staff);
 const shaft=mesh(staff,cyl,'wood',0,.78,0);shaft.scale.set(.047,1.56,.047);
 const collar=mesh(staff,cyl,'gold',0,1.54,0);collar.scale.set(.09,.12,.09);
 const gem=mesh(staff,new T.OctahedronGeometry(.17,0),'gem',0,1.75,0);gem.scale.y=1.35;
 const hoop=mesh(staff,new T.TorusGeometry(.22,.024,8,compact?16:28),'gold',0,1.75,0);
 const staffStar=mesh(staff,new T.ExtrudeGeometry(star,{depth:.035,bevelEnabled:false}),'gold',0,1.75,.13);staffStar.scale.setScalar(1.2);
 // Gift sack rests behind the left side of the cushion, within the NPC footprint.
 const sack=new T.Group();sack.position.set(-.49,.12,-.34);root.add(sack);
 oval(sack,'sack',0,.28,0,.35,.34,.33);oval(sack,'sack',-.025,.60,0,.15,.15,.13,-.12);oval(sack,'gold',-.02,.53,0,.16,.042,.14);
 // The visible spellbook is a decorative representation of the persistent gift.
 const book=new T.Group();book.position.set(-.51,.36,.34);book.rotation.y=.2;root.add(book);
 mesh(book,new T.BoxGeometry(.32,.08,.42),'cream',0,0,0);
 for(const y of [-.052,.052])mesh(book,new T.BoxGeometry(.35,.025,.45),'deep',0,y,0);
 mesh(book,new T.BoxGeometry(.045,.12,.45),'gold',-.145,0,0);
 root.traverse(o=>{if(o.isMesh){o.castShadow=!compact;o.receiveShadow=true;}});
 function update(t,p){if(!Number.isFinite(t))return;plush.scale.y=1+.009*Math.sin(t*1.8);head.rotation.x=.035+.025*Math.sin(t*1.25);head.rotation.y=nearWizard(p)?Math.max(-.42,Math.min(.42,Math.atan2(p.x-WIZARD.x,p.z-WIZARD.z)))*.55:0;gem.rotation.y=t*.24;staffStar.rotation.y=.15*Math.sin(t*.9);}
 return {root,...WIZARD,near:nearWizard,update,obstacles:[{x:WIZARD.x,z:WIZARD.z,r:.84,h:2.8,cameraSpheres:[{x:WIZARD.x,y:.7,z:WIZARD.z,r:.65},{x:WIZARD.x,y:1.6,z:WIZARD.z,r:.65}]}]};
}
