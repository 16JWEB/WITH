// Traveling Santa wizard. Model, interaction and collision share the resolved spawn-side anchor.
export const WIZARD=Object.freeze({x:5.2,z:100,radius:3.3,label:Object.freeze({x:5.2,y:3.6,z:100})});
export function nearWizard(p,at=WIZARD){return !!p&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&Math.hypot(p.x-at.x,p.z-at.z)<=at.radius;}
export const WIZARD_POSITION_KEY='WITH.admin.meadow.santa-position.v1';
export function validWizardPosition(p,{spawn={x:0,z:106},obstacles=[],roads=[],limit=108,walkable=()=>true}={}){
 if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.z))return false;
 const {x,z}=p;
 return Math.abs(x)<limit-1.6&&Math.abs(z)<limit-1.6&&Math.hypot(x-spawn.x,z-spawn.z)>3.2&&walkable(p)&&!roads.some(r=>Math.abs(x-r.x)<r.w/2+1.1&&Math.abs(z-r.z)<r.d/2+1.1)&&!obstacles.some(o=>Number.isFinite(o.x)&&Number.isFinite(o.z)&&Math.hypot(x-o.x,z-o.z)<(o.r||0)+1.10);
}
export function resolveWizardPosition(saved,checkpoint,options){
 for(const p of [saved,checkpoint])if(validWizardPosition(p,options))return {x:Math.round(p.x*1000)/1000,z:Math.round(p.z*1000)/1000,radius:3.3};
 return null;
}
export function wizardAnchor(spawn,obstacles=[],roads=[],limit=108){
 const start=spawn||{x:0,z:106},clear=(x,z)=>Math.abs(x)<limit-1.6&&Math.abs(z)<limit-1.6&&Math.hypot(x-start.x,z-start.z)>3.2&&!roads.some(r=>Math.abs(x-r.x)<r.w/2+1.1&&Math.abs(z-r.z)<r.d/2+1.1)&&!obstacles.some(o=>Number.isFinite(o.x)&&Number.isFinite(o.z)&&Math.hypot(x-o.x,z-o.z)<(o.r||0)+1.05);
 // The procedural meadow's ordinary trees have a .66-radius collision footprint.
 const trees=obstacles.filter(o=>Math.abs(o.r-.66)<.001&&o.h>=3.4&&o.h<=5.4&&o.z<start.z-1&&o.z>start.z-38&&Math.abs(o.x-start.x)<26).sort((a,b)=>Math.hypot(a.x-start.x,a.z-start.z)-Math.hypot(b.x-start.x,b.z-start.z));
 for(const tree of trees){const side=Math.sign(tree.x-start.x)||1;for(const [dx,dz] of [[-side*1.9,1.1],[0,2.25],[side*1.9,1.1],[-side*2.2,0],[0,-2.25]]){const x=tree.x+dx,z=tree.z+dz;if(clear(x,z))return {x,z,radius:3.3};}}
 for(let dz=5;dz<=25;dz+=2)for(const x of [5,-5,7,-7,9,-9])if(clear(start.x+x,start.z-dz))return {x:start.x+x,z:start.z-dz,radius:3.3};
 return {x:WIZARD.x,z:WIZARD.z,radius:WIZARD.radius};
}
export function buildMeadowWizard(T,{compact=false,spawn,obstacles=[],roads=[],limit=108,heightAt=()=>0,position=null}={}){
 const at=position||wizardAnchor(spawn,obstacles,roads,limit),baseY=heightAt(at.x,at.z)||0,yaw=Math.atan2((spawn?.x??0)-at.x,(spawn?.z??106)-at.z);
 const root=new T.Group();root.name='여행하는 마법사 산타';root.position.set(at.x,baseY+.018,at.z);root.rotation.y=yaw;
 const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.72,...extra});
 const m={skin:mat(0xffdfba),pink:mat(0xefada1),eye:mat(0x392b36,{roughness:.22}),white:mat(0xfff9f0),fur:mat(0xfff3e5),red:mat(0xb8283d),wine:mat(0x821d35),cloth:mat(0xc93948),boot:mat(0x402b35),gold:mat(0xf2c36d,{metalness:.56,roughness:.31}),wood:mat(0x835337),gem:mat(0xffd99d,{emissive:0xff9d38,emissiveIntensity:.32,roughness:.25}),sack:mat(0xc28b55),page:mat(0xffedbd)};
 const sphere=new T.SphereGeometry(1,compact?20:32,compact?14:24),cyl=new T.CylinderGeometry(1,1,1,compact?16:24);
 function mesh(p,g,k,x,y,z){const o=new T.Mesh(g,m[k]);o.position.set(x,y,z);p.add(o);return o;}
 function oval(p,k,x,y,z,sx,sy,sz,rz=0){const o=mesh(p,sphere,k,x,y,z);o.scale.set(sx,sy,sz);o.rotation.z=rz;return o;}
 function lathe(p,k,points,x,y,z,scaleZ=1){const o=mesh(p,new T.LatheGeometry(points.map(q=>new T.Vector2(...q)),compact?24:40),k,x,y,z);o.scale.z=scaleZ;return o;}
 function tube(p,k,pts,r){const curve=new T.CatmullRomCurve3(pts.map(q=>new T.Vector3(...q)));return mesh(p,new T.TubeGeometry(curve,compact?12:20,r,compact?6:9,false),k,0,0,0);}
 // Upright boots and full-length velvet coat; no seated cushion.
 const body=new T.Group();root.add(body);
 for(const d of [-1,1]){oval(body,'boot',d*.25,.16,.12,.22,.16,.32);oval(body,'wine',d*.24,.33,-.015,.19,.20,.21);}
 lathe(body,'red',[[0,.30],[.47,.30],[.57,.36],[.56,.51],[.50,.83],[.43,1.10],[.38,1.30],[.23,1.39],[0,1.39]],0,0,0,.79);
 lathe(body,'fur',[[.40,.29],[.51,.30],[.56,.35],[.56,.41],[.50,.45],[.43,.44]],0,0,0,.81);
 oval(body,'fur',0,1.31,0,.40,.11,.32);oval(body,'boot',0,.83,0,.51,.065,.405);
 const buckle=mesh(body,new T.BoxGeometry(.20,.16,.065),'gold',0,.83,.412);mesh(body,new T.BoxGeometry(.116,.079,.072),'boot',0,.83,.449);
 for(const y of [1.03,1.18])oval(body,'gold',0,y,.34,.048,.048,.023);
 // Two slim ivory front seams keep the velvet coat readable at a distance.
 for(const d of [-1,1])tube(body,'fur',[[d*.065,.45,.438],[d*.065,.60,.414],[d*.065,.75,.405]],.022);
 // Arms are sculpted as sleeves and mittens, one holding the standing staff.
 oval(body,'cloth',-.44,1.08,.045,.17,.31,.18,-.32);oval(body,'fur',-.53,.88,.14,.17,.10,.16);oval(body,'skin',-.56,.80,.16,.135,.135,.135);
 oval(body,'cloth',.46,1.13,.04,.18,.28,.18,.48);oval(body,'cloth',.63,1.03,.16,.17,.16,.16,-.25);oval(body,'fur',.71,1.05,.20,.10,.16,.16);oval(body,'skin',.78,1.07,.20,.14,.13,.13);
 const head=new T.Group();head.position.set(0,1.72,0);body.add(head);
 oval(head,'skin',0,.015,0,.54,.49,.47);
 for(const d of [-1,1]){oval(head,'skin',d*.51,-.02,.015,.105,.14,.115);oval(head,'pink',d*.56,-.025,.078,.052,.079,.047);}
 // Sculpted flowing beard as one continuous mesh with a tapered rounded tip.
 const beardGeo=new T.SphereGeometry(1,compact?28:48,compact?20:32),bp=beardGeo.attributes.position;
 for(let i=0;i<bp.count;i++){const y=bp.getY(i),x=bp.getX(i),z=bp.getZ(i),lower=Math.max(0,-y),front=Math.max(0,z),ripple=.018*Math.cos(8*Math.atan2(x,z)+y*2.1)*front*(1-y*y);bp.setXYZ(i,x*(.46-.16*lower)+.024*lower*lower,y*.46-.34,z*(.27+.025*lower)+.255+ripple);}beardGeo.computeVertexNormals();mesh(head,beardGeo,'white',0,0,0);
 for(const d of [-1,1]){
  oval(head,'white',d*.39,-.12,.13,.105,.25,.18,d*.15);
  oval(head,'pink',d*.33,-.025,.414,.085,.048,.019);
  oval(head,'eye',d*.187,.108,.429,.064,.083,.034);
  oval(head,'white',d*.187-.018,.137,.459,.019,.023,.010);
  oval(head,'white',d*.187+.016,.085,.458,.009,.011,.006);
  tube(head,'white',[[d*.09,.235,.425],[d*.18,.268,.421],[d*.28,.238,.396]],.027);
  const moustache=oval(head,'white',d*.117,-.092,.482,.15,.055,.065,-d*.22);
 }
 oval(head,'pink',0,-.007,.477,.078,.064,.056);
 tube(head,'eye',[[-.075,-.177,.510],[0,-.207,.524],[.075,-.177,.510]],.013);
 // Sweeping tall wizard cap, smooth curved cloth with an ivory brim and golden stars.
 const hat=new T.Group();hat.position.set(0,.38,-.03);hat.rotation.z=-.09;head.add(hat);
 lathe(hat,'fur',[[.34,-.04],[.49,-.045],[.57,-.005],[.59,.047],[.56,.105],[.43,.13]],0,0,0,.88);
 const profile=[[0,.045],[.49,.045],[.48,.16],[.42,.36],[.33,.55],[.21,.75],[.10,.91],[.025,1.02],[0,1.06]];
 const cap=new T.LatheGeometry(profile.map(q=>new T.Vector2(...q)),compact?28:48),cp=cap.attributes.position;
 for(let i=0;i<cp.count;i++){const y=cp.getY(i);cp.setX(i,cp.getX(i)+.32*y*y);cp.setZ(i,cp.getZ(i)*.86-.10*y*y);}cp.needsUpdate=true;cap.computeVertexNormals();mesh(hat,cap,'red',0,0,0);
 lathe(hat,'wine',[[.478,.13],[.479,.17],[.464,.23],[.446,.26]],0,0,0,.88);
 oval(hat,'fur',.35,1.055,-.11,.12,.12,.12);
 const star=new T.Shape();for(let i=0;i<10;i++){const a=Math.PI/2+i*Math.PI/5,r=i%2?.055:.12,x=Math.cos(a)*r,y=Math.sin(a)*r;i?star.lineTo(x,y):star.moveTo(x,y);}star.closePath();
 const starGeo=new T.ExtrudeGeometry(star,{depth:.018,bevelEnabled:true,bevelSize:.009,bevelThickness:.009,bevelSegments:1,steps:1});
 mesh(hat,starGeo,'gold',.03,.29,.39);for(const d of [-1,1]){const o=mesh(hat,starGeo,'gold',d*.24,.19,.30);o.scale.setScalar(.45);o.rotation.y=d*.45;}
 // Staff is held at the right mitten, topped with a star and faceted warm crystal.
 const staff=new T.Group();staff.position.set(.80,.025,.20);root.add(staff);
 const shaft=mesh(staff,cyl,'wood',0,1.20,0);shaft.scale.set(.045,2.40,.045);
 for(const y of [.12,1.04,2.28]){const ring=mesh(staff,cyl,'gold',0,y,0);ring.scale.set(.066,.10,.066);}
 const hoop=mesh(staff,new T.TorusGeometry(.23,.029,compact?8:12,compact?24:36),'gold',0,2.52,0);
 const gem=mesh(staff,new T.OctahedronGeometry(.135,0),'gem',0,2.52,0);gem.scale.y=1.36;
 const crest=mesh(staff,starGeo,'gold',0,2.52,.15);crest.scale.setScalar(1.08);
 // Small shoulder bag and spellbook, not a seat or ground cushion.
 oval(body,'sack',-.34,.75,-.31,.33,.39,.24,-.20);
 const book=new T.Group();book.position.set(-.52,.81,.22);book.rotation.set(.05,.12,.30);body.add(book);
 mesh(book,new T.BoxGeometry(.29,.35,.075),'page',0,0,0);
 for(const z of [-.05,.05])mesh(book,new T.BoxGeometry(.32,.38,.025),'wine',0,0,z);
 mesh(book,new T.BoxGeometry(.035,.38,.12),'gold',-.15,0,0);
 const badge=mesh(book,starGeo,'gold',0,0,.068);badge.scale.setScalar(.55);
 root.traverse(o=>{if(o.isMesh){o.castShadow=!compact;o.receiveShadow=true;}});
 const near=p=>nearWizard(p,at);
 function update(t,p){if(!Number.isFinite(t))return;body.scale.y=1+.007*Math.sin(t*1.8);head.rotation.x=.018+.018*Math.sin(t*1.2);const delta=near(p)?Math.atan2(p.x-at.x,p.z-at.z)-yaw:0;head.rotation.y=Math.max(-.40,Math.min(.40,Math.atan2(Math.sin(delta),Math.cos(delta))))*.65;gem.rotation.y=t*.42;crest.rotation.y=.12*Math.sin(t*.9);}
 return {root,...at,label:{x:at.x,y:baseY+3.38,z:at.z},near,update,obstacles:[{x:at.x,z:at.z,r:1.02,h:3.25,cameraSpheres:[{x:at.x,y:baseY+.75,z:at.z,r:.72},{x:at.x,y:baseY+1.75,z:at.z,r:.63},{x:at.x,y:baseY+2.55,z:at.z,r:.46}]}]};
}
