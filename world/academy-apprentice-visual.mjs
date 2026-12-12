// Stylized street-mage interim human NPC. Replace only this visual builder with a future GLB;
// quest/shop/dialog and world positioning remain in index.html.
export function buildApprenticeVisual(T,{room,x,z}){
 const root=new T.Group();root.name='Santa apprentice · replaceable human visual';root.position.set(x,0,z);root.rotation.y=-.55;room.root.add(root);
 const model=new T.Group();model.name='Apprentice visual pivot';root.add(model);
 const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.75,...extra});
 const skin=mat(0xf4c9bc),hair=mat(0x56345f),hairLight=mat(0xb374b1),lav=mat(0xac91d8),purple=mat(0x6d509d),cream=mat(0xf4e9dc),black=mat(0x171525),cloth=mat(0x222033),fold=mat(0x353047),gold=mat(0xe8c277,{metalness:.35}),eye=mat(0x311c3d),iris=mat(0xa94483),lip=mat(0xb76c83),white=mat(0xfff5ef),glow=mat(0xc5a6ff,{emissive:0x9870e8,emissiveIntensity:1.1}),sigilMat=mat(0xbceaff,{emissive:0x79b5ff,emissiveIntensity:1.5}),pinkGlow=mat(0xffb6f1,{emissive:0xff56bc,emissiveIntensity:1.4});
 const sphere=new T.SphereGeometry(1,24,18),cube=new T.BoxGeometry(1,1,1);
 function mesh(parent,geo,m,x,y,z,sx=1,sy=1,sz=1){const o=new T.Mesh(geo,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=false;parent.add(o);return o;}
 const ball=(p,m,x,y,z,a,b,c)=>mesh(p,sphere,m,x,y,z,a,b,c);
 const box=(p,m,x,y,z,a,b,c)=>mesh(p,cube,m,x,y,z,a,b,c);
 function limb(p,m,a,b,r1,r2){const v=new T.Vector3(...b).sub(new T.Vector3(...a)),mid=new T.Vector3(...a).addScaledVector(v,.5);const o=mesh(p,new T.CylinderGeometry(r2,r1,v.length(),20),m,mid.x,mid.y,mid.z);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());return o;}
 // Closed elliptical lofts make continuous clothing silhouettes, rather than stacked primitive spheres.
 function loft(p,m,rows,n=32){const verts=[],idx=[];for(const [y,cx,cz,rx,rz] of rows)for(let i=0;i<n;i++){const a=2*Math.PI*i/n;verts.push(cx+rx*Math.cos(a),y,cz+rz*Math.sin(a));}
  for(let j=0;j<rows.length-1;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n,c=a+n,d=b+n;idx.push(a,c,b,b,c,d);}
  idx.push(...Array.from({length:n-2},(_,i)=>[0,i+1,i+2]).flat());const k=(rows.length-1)*n;idx.push(...Array.from({length:n-2},(_,i)=>[k,k+i+2,k+i+1]).flat());
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setIndex(idx);g.computeVertexNormals();return mesh(p,g,m,0,0,0);
 }
 function stroke(p,m,pts,r=.012){const curve=new T.CatmullRomCurve3(pts.map(a=>new T.Vector3(...a)));return mesh(p,new T.TubeGeometry(curve,Math.max(8,pts.length*5),r,6,false),m,0,0,0);}
 function strand(p,m,pts,widths,depth=.55){const rows=pts.map((a,i)=>[a[1],a[0],a[2],widths[i],Math.max(.006,widths[i]*depth)]).sort((a,b)=>a[0]-b[0]);return loft(p,m,rows,12);}
 // Loose oversized black hoodie with shoulders, dropped hem, cuffs, subtle folds and a pocket.
 loft(model,cloth,[[1.22,0,0,.34,.19],[1.29,0,0,.40,.245],[1.45,0,.01,.39,.25],[1.68,0,.015,.36,.24],[1.88,0,0,.37,.22],[2.01,0,0,.31,.18],[2.07,0,0,.17,.14]]);
 loft(model,black,[[1.22,0,0,.34,.19],[1.25,0,0,.395,.24],[1.30,0,0,.39,.24]]);
 ball(model,fold,0,1.39,.213,.24,.095,.037);
 for(const d of [-1,1]){stroke(model,black,[[d*.31,1.30,.14],[d*.27,1.48,.19],[d*.28,1.62,.19]],.012);stroke(model,fold,[[d*.16,1.29,.23],[d*.22,1.34,.23],[d*.25,1.4,.21]],.009);stroke(model,cream,[[d*.075,2.02,.19],[d*.085,1.92,.23],[d*.11,1.81,.24]],.012);}
 // Chest magic seal: a luminous circle, star and arc marks.
 const chest=new T.Group();chest.position.set(0,1.68,.254);model.add(chest);
 mesh(chest,new T.TorusGeometry(.112,.009,8,40),sigilMat,0,0,0);
 const star=[];for(let i=0;i<=5;i++){const a=Math.PI/2+i*4*Math.PI/5;star.push([.112*Math.cos(a),.112*Math.sin(a),.004]);}stroke(chest,sigilMat,star,.009);
 for(let i=0;i<8;i++){const a=i*Math.PI/4;stroke(chest,sigilMat,[[.12*Math.cos(a),.12*Math.sin(a),0],[.15*Math.cos(a),.15*Math.sin(a),0]],.007);}
 // Human facial proportions, a softly tapered chin, shaped eyes and lashes.
 ball(model,skin,0,2.09,0,.105,.16,.10);mesh(model,new T.CylinderGeometry(.115,.115,.06,24),black,0,2.115,0);
 const head=new T.Group();head.position.set(0,2.43,.025);model.add(head);
 loft(head,skin,[[-.235,0,.045,.035,.045],[-.206,0,.048,.11,.12],[-.15,0,.04,.17,.17],[-.07,0,.015,.205,.205],[.035,0,0,.213,.214],[.14,0,-.008,.197,.19],[.22,0,-.02,.13,.13],[.25,0,-.02,.025,.03]]);
 ball(head,hair,0,.105,-.06,.236,.235,.21);
 for(const d of [-1,1]){
  const eyes=new T.Group();eyes.position.set(d*.092,-.008,.191);eyes.rotation.y=d*.16;head.add(eyes);
  ball(eyes,eye,0,0,0,.073,.042,.025);ball(eyes,white,0,-.005,.012,.064,.030,.018);
  ball(eyes,iris,0,-.004,.027,.034,.031,.013);ball(eyes,eye,0,-.004,.038,.015,.022,.006);ball(eyes,white,-.012,.013,.043,.010,.010,.005);ball(eyes,white,.013,-.015,.041,.005,.005,.003);
  stroke(eyes,eye,[[-.065,.012,.008],[-.027,.031,.025],[.027,.031,.025],[.071,.012,.005]],.008);
  stroke(eyes,eye,[[d*.057,.014,.01],[d*.082,.027,.005]],.006);
  stroke(head,hair,[[d*.045,.075,.209],[d*.095,.09,.201],[d*.15,.067,.181]],.009);
  ball(head,mat(0xe5a0ab),d*.145,-.075,.168,.041,.016,.012);
 }
 ball(head,skin,0,-.061,.223,.022,.038,.025);
 stroke(head,lip,[[-.047,-.134,.179],[0,-.145,.192],[.047,-.134,.179]],.008);
 // Deep hood shell with open front, a pointed top and double cloth trim.
 const hood=new T.Group();head.add(hood);const hVerts=[],hIdx=[],hn=48,hr=22,opening=.86;
 for(let j=0;j<=hr;j++){const a=opening+(Math.PI-opening)*j/hr;for(let i=0;i<=hn;i++){const v=2*Math.PI*i/hn,sy=Math.sin(v)*Math.sin(a),peak=Math.max(0,sy)**7*.085;hVerts.push(.305*Math.cos(v)*Math.sin(a),.025+.31*sy+peak,-.018+.326*Math.cos(a));}}
 for(let j=0;j<hr;j++)for(let i=0;i<hn;i++){const a=j*(hn+1)+i,b=a+1,c=a+hn+1;hIdx.push(a,b,c,b,c+1,c);}
 const hg=new T.BufferGeometry();hg.setAttribute('position',new T.Float32BufferAttribute(hVerts,3));hg.setIndex(hIdx);hg.computeVertexNormals();
 const hoodMat=mat(0x201d30,{side:T.DoubleSide});mesh(hood,hg,hoodMat,0,0,0);
 const rim=[];for(let i=0;i<=32;i++){const v=2*Math.PI*i/32,sy=Math.sin(v)*Math.sin(opening);rim.push([.305*Math.cos(v)*Math.sin(opening),.025+.31*sy+Math.max(0,sy)**7*.085,-.018+.326*Math.cos(opening)]);}stroke(hood,fold,rim,.017);
 // Bangs and layered long mauve hair, in front of the hood and down to the hips.
 const bangs=[[-.145,-.095,.17],[-.075,-.07,.205],[.015,-.055,.222],[.09,-.035,.205],[.153,-.06,.18]];
 bangs.forEach(([x,y,z],i)=>strand(head,i%2?hairLight:hair,[[x,y+.10,z],[x*.8,.16,z+.01],[x*.55,.235,.12]],[.006,.045,.065],.45));
 const longHair=new T.Group();model.add(longHair);
 for(const d of [-1,1])for(let i=0;i<5;i++){const a=.22+i*.036,b=.30+i*.043,c=.34+i*.048;
  strand(longHair,i%3===1?hairLight:hair,[[d*(c+.035),1.10+i*.035,-.12+i*.045],[d*c,1.40,-.12+i*.045],[d*b,1.77,-.12+i*.055],[d*a,2.14,-.08+i*.045],[d*(.16+i*.018),2.48,-.05+i*.019]],[.008,.045,.05,.048,.035],.65);
 }
 // Relaxed baggy joggers, ankle cuffs and black lace-up boots.
 const arms=[],legs=[];
 for(const d of [-1,1]){
  const leg=new T.Group();leg.position.set(d*.19,0,0);model.add(leg);legs.push(leg);
  loft(leg,black,[[.34,d*.025,0,.105,.115],[.41,d*.035,0,.16,.14],[.53,d*.05,0,.19,.175],[.65,d*.04,.015,.16,.17],[.80,d*.035,0,.195,.19],[1.00,0,0,.19,.195],[1.23,-d*.015,0,.18,.19],[1.33,-d*.018,0,.165,.17]]);
  for(let i=0;i<3;i++)stroke(leg,fold,[[d*.12,.45+i*.15,.13],[0,.48+i*.15,.17],[d*-.11,.51+i*.15,.12]],.012);
  loft(leg,fold,[[.30,d*.025,0,.098,.115],[.35,d*.025,0,.11,.12],[.40,d*.025,0,.12,.13]]);
  limb(leg,skin,[d*.025,.26,0],[d*.025,.36,0],.081,.08);
  loft(leg,black,[[.055,d*.025,.055,.132,.22],[.11,d*.025,.05,.135,.22],[.20,d*.025,.02,.115,.15],[.31,d*.025,0,.105,.11]]);
  ball(leg,black,d*.025,.105,.13,.13,.085,.19);
  loft(leg,fold,[[.015,d*.025,.055,.132,.22],[.05,d*.025,.055,.14,.23],[.075,d*.025,.055,.135,.22]]);
  for(let i=0;i<4;i++)stroke(leg,cream,[[d*.025-.042,.16+i*.035,.126],[d*.025+.042,.18+i*.035,.126]],.006);
  // Sleeve is bent at the elbow, with layered cuffs and an open hand.
  const arm=new T.Group();arm.position.set(d*.30,1.94,0);model.add(arm);arms.push(arm);
  limb(arm,cloth,[0,0,0],[d*.19,-.34,.035],.14,.155);ball(arm,cloth,d*.19,-.34,.035,.15,.15,.15);
  limb(arm,cloth,[d*.19,-.34,.035],[d*.27,-.10,.19],.15,.11);
  limb(arm,fold,[d*.245,-.17,.15],[d*.27,-.10,.19],.12,.11);
  ball(arm,skin,d*.29,-.035,.22,.082,.105,.044);
  for(let i=0;i<4;i++){const fx=d*.29+(i-1.5)*.032;limb(arm,skin,[fx,.012,.22],[fx+d*.013,.075+(i===1||i===2?.015:0),.235],.018,.014);}
  ball(arm,skin,d*.21,-.025,.23,.027,.062,.027);
 }
 // Hand magic, held slightly above the palms; no actual gameplay or collision changes.
 const handOrbs=arms.map((arm,i)=>{const d=i?1:-1,g=new T.Group();g.position.set(d*.29,.23,.23);arm.add(g);ball(g,pinkGlow,0,0,0,.055,.055,.055);const a=mesh(g,new T.TorusGeometry(.12,.008,6,24),pinkGlow,0,0,0);a.rotation.x=.25;return g;});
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
 function update(t){const beat=t*2.6;model.position.y=.012*(1+Math.sin(beat*2));model.rotation.z=.022*Math.sin(beat);head.rotation.y=.045*Math.sin(t*.8);longHair.rotation.z=.012*Math.sin(beat);arms[0].rotation.z=.12+.09*Math.sin(beat);arms[1].rotation.z=-.12-.09*Math.sin(beat);arms[0].rotation.x=.08*Math.sin(beat);arms[1].rotation.x=-.08*Math.sin(beat);handOrbs.forEach((o,i)=>{o.position.y=.23+.035*Math.sin(beat+i);o.rotation.y=t*.8+i;const pulse=.92+.10*Math.sin(t*3+i);o.scale.setScalar(pulse);});if(crystal){crystal.rotation.y=t*.8;crystal.position.y=1.85+.09*Math.sin(t*1.8);}}
 return {root,update};
}
