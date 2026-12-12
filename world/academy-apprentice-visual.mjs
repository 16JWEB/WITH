// Temporary low-poly human NPC. Replace only this visual builder with a future GLB;
// quest/shop/dialog and world positioning remain in index.html.
export function buildApprenticeVisual(T,{room,x,z}){
 const root=new T.Group();root.name='Santa apprentice · replaceable human visual';root.position.set(x,0,z);root.rotation.y=-.55;room.root.add(root);
 const model=new T.Group();model.name='Apprentice visual pivot';root.add(model);
 const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.75,...extra});
 const skin=mat(0xe8b59c),hair=mat(0x452b29),hairLight=mat(0x785044),lav=mat(0xac91d8),purple=mat(0x6d509d),cream=mat(0xf4e9dc),black=mat(0x292738),gold=mat(0xe8c277,{metalness:.35}),eye=mat(0x36283b),lip=mat(0xb96874),white=mat(0xffffff),glow=mat(0xc5a6ff,{emissive:0x9870e8,emissiveIntensity:1.1});
 const sphere=new T.SphereGeometry(1,16,12),cube=new T.BoxGeometry(1,1,1);
 function mesh(parent,geo,m,x,y,z,sx=1,sy=1,sz=1){const o=new T.Mesh(geo,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=false;parent.add(o);return o;}
 const ball=(p,m,x,y,z,a,b,c)=>mesh(p,sphere,m,x,y,z,a,b,c);
 const box=(p,m,x,y,z,a,b,c)=>mesh(p,cube,m,x,y,z,a,b,c);
 function limb(p,m,a,b,r1,r2){const v=new T.Vector3(...b).sub(new T.Vector3(...a)),mid=new T.Vector3(...a).addScaledVector(v,.5);const o=mesh(p,new T.CylinderGeometry(r2,r1,v.length(),12),m,mid.x,mid.y,mid.z);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());return o;}
 // Adult stylized proportions: two legs, waist, shoulders, human face and ponytail.
 ball(model,black,0,1.18,0,.29,.23,.20);
 ball(model,lav,0,1.52,0,.34,.38,.21);
 ball(model,lav,0,1.77,-.06,.28,.15,.18);
 box(model,cream,0,1.48,.207,.035,.55,.025);
 ball(model,skin,0,1.89,0,.105,.17,.105);
 const head=new T.Group();head.position.set(0,2.15,0);model.add(head);
 ball(head,hair,0,.04,-.075,.305,.345,.275);
 ball(head,skin,0,0,.04,.252,.29,.238);
 ball(head,hair,0,.19,.025,.28,.15,.255);
 for(const d of [-1,1]){
  ball(head,hair,d*.228,.055,.025,.07,.23,.10);
  ball(head,skin,d*.255,-.012,0,.055,.08,.045);
  ball(head,gold,d*.265,-.08,.02,.026,.032,.026);
  ball(head,white,d*.09,.02,.25,.058,.039,.018);
  ball(head,eye,d*.09,.02,.264,.029,.035,.01);
  const brow=ball(head,hair,d*.09,.084,.239,.059,.012,.012);brow.rotation.z=d*-.08;
 }
 ball(head,skin,0,-.04,.272,.035,.05,.035);
 ball(head,lip,0,-.135,.239,.054,.014,.014);
 const pony=new T.Group();pony.position.set(0,.15,-.26);head.add(pony);
 ball(pony,gold,0,0,0,.10,.06,.09);ball(pony,hair,0,-.19,-.1,.13,.26,.12);ball(pony,hairLight,.035,-.39,-.065,.10,.17,.095);
 // Small tilted wizard hat; short cape does not cover legs or arms.
 const hat=new T.Group();hat.position.set(.055,.31,-.015);hat.rotation.z=-.15;head.add(hat);
 mesh(hat,new T.CylinderGeometry(.35,.35,.055,24),purple,0,0,0);
 mesh(hat,new T.ConeGeometry(.23,.40,20),purple,0,.20,0);
 mesh(hat,new T.CylinderGeometry(.224,.24,.045,20),gold,0,.065,0);
 const cape=mesh(model,new T.CylinderGeometry(.30,.39,.55,20,1,true,Math.PI/2,Math.PI),purple,0,1.48,-.08);cape.material.side=T.DoubleSide;
 const arms=[],legs=[];
 for(const d of [-1,1]){
  const arm=new T.Group();arm.position.set(d*.32,1.72,0);model.add(arm);arms.push(arm);
  limb(arm,lav,[0,0,0],[d*.11,-.32,0],.10,.085);limb(arm,skin,[d*.11,-.32,0],[d*.10,-.57,.04],.071,.055);ball(arm,skin,d*.10,-.59,.04,.065,.087,.062);
  const leg=new T.Group();leg.position.set(d*.145,1.14,0);model.add(leg);legs.push(leg);
  limb(leg,black,[0,0,0],[d*.025,-.34,0],.132,.105);
  limb(leg,skin,[d*.025,-.33,0],[d*.025,-.73,.01],.091,.067);
  limb(leg,purple,[d*.025,-.67,0],[d*.025,-1.00,0],.095,.103);
  ball(leg,purple,d*.025,-1.045,.065,.115,.095,.19);box(leg,gold,d*.025,-.78,.087,.13,.035,.02);
 }
 const pouch=ball(model,purple,.28,1.22,.10,.105,.14,.07);pouch.rotation.z=-.25;ball(model,gold,.28,1.23,.165,.03,.03,.02);
 // Compact study nook on the enlarged academy only. Front is unobstructed.
 let crystal=null;
 if(room.academyInterior){
  const space=new T.Group();space.position.set(x,0,z);room.root.add(space);
  mesh(space,new T.CylinderGeometry(3.8,3.8,.025,48),mat(0xcbb3e8),0,.015,0);
  const ring=mesh(space,new T.TorusGeometry(3.6,.025,8,48),gold,0,.035,0);ring.rotation.x=-Math.PI/2;
  const inner=mesh(space,new T.TorusGeometry(1.25,.018,8,32),glow,0,.038,0);inner.rotation.x=-Math.PI/2;
  // Bookshelf and potion stand behind the NPC, outside the approach path.
  box(space,purple,0,1.40,-3.8,4.2,2.8,.65);
  for(let y=.4;y<2.7;y+=.8){box(space,gold,0,y,-3.36,4.1,.07,.42);for(let j=0;j<7;j++){const h=.35+(j%3)*.12;box(space,[lav,cream,purple][j%3],-1.65+j*.53,y+h/2+.05,-3.32,.32,h,.28);}}
  box(space,purple,2.5,.65,-1.8,1.25,1.3,1.0);box(space,cream,2.5,1.35,-1.8,1.45,.14,1.15);
  crystal=mesh(space,new T.OctahedronGeometry(.24),glow,2.5,1.85,-1.8);
  for(const d of [-1,1]){ball(space,d<0?lav:gold,2.5+d*.45,1.56,-1.75,.11,.17,.11);box(space,gold,2.5+d*.45,1.72,-1.75,.11,.06,.11);}
  box(space,purple,-2.5,.75,-1.5,.16,1.5,.16);box(space,gold,-2.5,1.47,-1.5,.9,.10,.65);
  for(const d of [-1,1]){const page=box(space,cream,-2.5+d*.22,1.56,-1.5,.43,.045,.56);page.rotation.z=d*-.15;}
  for(let i=0;i<5;i++)room.obstacles.push({x:x-1.8+i*.9,z:z-3.8,r:.52,h:2.8});
  room.obstacles.push({x:x+2.5,z:z-1.8,r:.72,h:1.5},{x:x-2.5,z:z-1.5,r:.5,h:1.6});
 }
 function update(t){const beat=t*2.6;model.position.y=.015*(1+Math.sin(beat*2));model.rotation.z=.022*Math.sin(beat);head.rotation.y=.09*Math.sin(t*.8);pony.rotation.x=.10*Math.sin(beat);arms[0].rotation.z=.17+.10*Math.sin(beat);arms[1].rotation.z=-.17-.10*Math.sin(beat);arms[0].rotation.x=.11*Math.sin(beat);arms[1].rotation.x=-.11*Math.sin(beat);if(crystal){crystal.rotation.y=t*.8;crystal.position.y=1.85+.09*Math.sin(t*1.8);}}
 return {root,update};
}
