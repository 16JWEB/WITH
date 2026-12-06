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
// Concept 02: a rounded, smiling elderly star wizard with an embroidered velvet cloak.
export function buildMeadowWizard(T,{compact=false,spawn,obstacles=[],roads=[],limit=108,heightAt=()=>0,position=null}={}){
 const at=position||wizardAnchor(spawn,obstacles,roads,limit),baseY=heightAt(at.x,at.z)||0,yaw=Math.atan2((spawn?.x??0)-at.x,(spawn?.z??106)-at.z);
 const root=new T.Group();root.name='별빛 마법사 산타 · 시안 2';root.position.set(at.x,baseY+.018,at.z);root.rotation.y=yaw;
 const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.76,...extra});
 const m={skin:mat(0xffdfc4),blush:mat(0xf4a299),eye:mat(0x51302b),mouth:mat(0x883a3a),tongue:mat(0xf8908b),beard:mat(0xfff6e9),fur:mat(0xfff5e2),red:mat(0x9d1738),wine:mat(0x57152e),velvet:mat(0xbe2947),ivory:mat(0xf5d79f),boot:mat(0x493025),gold:mat(0xf3c568,{metalness:.48,roughness:.34}),gem:mat(0x72cfff,{metalness:.18,roughness:.22,emissive:0x2279b3,emissiveIntensity:.26}),wood:mat(0xa66b35),starLight:new T.MeshBasicMaterial({color:0xffe49a,toneMapped:false})};
 const sphere=new T.SphereGeometry(1,compact?16:28,compact?12:20),cyl=new T.CylinderGeometry(1,1,1,compact?16:28);
 function mesh(p,g,k,x=0,y=0,z=0){const o=new T.Mesh(g,m[k]);o.position.set(x,y,z);p.add(o);return o;}
 function oval(p,k,x,y,z,sx,sy,sz,rz=0){const o=mesh(p,sphere,k,x,y,z);o.scale.set(sx,sy,sz);o.rotation.z=rz;return o;}
 function lathe(p,k,points,zscale=1){const o=mesh(p,new T.LatheGeometry(points.map(q=>new T.Vector2(...q)),compact?24:44),k);o.scale.z=zscale;return o;}
 function tube(p,k,pts,r){return mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(q=>new T.Vector3(...q))),compact?12:24,r,compact?6:9,false),k);}
 function box(p,k,x,y,z,w,h,d){return mesh(p,new T.BoxGeometry(w,h,d),k,x,y,z);}
 const starShape=new T.Shape();for(let i=0;i<10;i++){const a=Math.PI/2+i*Math.PI/5,r=i%2?.43:1;const x=Math.cos(a)*r,y=Math.sin(a)*r;i?starShape.lineTo(x,y):starShape.moveTo(x,y);}starShape.closePath();
 const starGeo=new T.ExtrudeGeometry(starShape,{depth:.15,bevelEnabled:true,bevelSize:.055,bevelThickness:.045,bevelSegments:1,steps:1});
 function star(p,k,x,y,z,r,rot=0){const o=mesh(p,starGeo,k,x,y,z);o.scale.setScalar(r);o.rotation.z=rot;return o;}
 // Chibi proportions: low, full robe and short rounded boots, large head.
 const body=new T.Group();root.add(body);
 for(const d of [-1,1]){oval(body,'boot',d*.23,.15,.12,.23,.15,.32);oval(body,'gold',d*.23,.052,.13,.232,.052,.322);}
 lathe(body,'ivory',[[0,.25],[.43,.25],[.49,.35],[.43,.68],[.35,1.15],[.29,1.35],[0,1.35]],.83);
 // Split velvet cloak, open ivory front, broad shoulder mantle. Surface coordinates also drive embroidery.
 const segments=compact?28:48,rows=compact?13:22;
 function cloakPoint(u,v,offset=0){const ang=.25+u*(Math.PI*2-.50),r=.35+.42*v**1.18+(.025*Math.cos(ang*7)*v),y=1.30-1.02*v;return [Math.sin(ang)*(r+offset),y,Math.cos(ang)*(r*.76+offset)];}
 function clothSurface(k,point,n=segments,nr=rows){const pos=[],ind=[];for(let j=0;j<=nr;j++)for(let i=0;i<=n;i++)pos.push(...point(i/n,j/n));for(let j=0;j<nr;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i,b=a+n+1;ind.push(a,a+1,b,b,a+1,b+1);}const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(ind);geo.computeVertexNormals();const o=mesh(body,geo,k);o.material.side=T.DoubleSide;return o;}
 clothSurface('red',cloakPoint);clothSurface('wine',(u,v)=>cloakPoint(u,v,-.025));
 const edgePts=(v,off)=>Array.from({length:33},(_,i)=>cloakPoint(i/32,v,off));
 tube(body,'gold',edgePts(.93,.02),.022);
 tube(body,'fur',edgePts(1,.025),.087);
 for(const u of [0,1]){tube(body,'gold',Array.from({length:15},(_,i)=>cloakPoint(u,i/14,.025)),.035);tube(body,'ivory',Array.from({length:15},(_,i)=>cloakPoint(u+(u===0?.018:-.018),i/14,.024)),.043);}
 // Embroidered stars and curling gold vines follow the cloak, not floating in front.
 for(const u of [.055,.105,.19,.30,.43,.57,.70,.81,.895,.945]){
  const p=cloakPoint(u,.77,.039),o=star(body,'gold',...p,.047,(u-.5)*.8);o.rotation.y=.25+u*(Math.PI*2-.5);
 }
 for(const side of [0,1]){const p=[];for(let i=0;i<=32;i++){const t=i/32,v=.35+t*.51,u=side===0?.062+.015*Math.sin(t*12):.938-.015*Math.sin(t*12);p.push(cloakPoint(u,v,.035));}tube(body,'gold',p,.009);}
 function mantlePoint(u,v){const a=u*2*Math.PI,r=.30+.29*v;return [Math.sin(a)*r,1.34-.20*v+.018*Math.cos(a*2),Math.cos(a)*r*.82];}
 clothSurface('velvet',mantlePoint,segments,8);tube(body,'gold',Array.from({length:41},(_,i)=>mantlePoint(i/40,1)),.026);
 for(const d of [-1,1]){oval(body,'velvet',d*.48,1.03,.025,.18,.25,.19,-d*.43);oval(body,'fur',d*.58,.94,.15,.16,.12,.17);oval(body,'boot',d*.61,.96,.26,.137,.137,.12);}
 const clasp=box(body,'gold',0,1.16,.43,.18,.18,.075);clasp.rotation.z=Math.PI/4;
 const jewel=mesh(body,new T.OctahedronGeometry(.105,0),'gem',0,1.16,.495);jewel.scale.set(.8,1.25,.64);
 for(const d of [-1,1]){tube(body,'gold',[[0,1.09,.46],[d*.17,.96,.45],[d*.31,.98,.40]],.012);star(body,'gold',d*.15,.77,.38,.055);}
 // Soft elderly face. No brown fringe, goatee or open pupil eyes.
 const head=new T.Group();head.position.set(0,1.71,0);body.add(head);
 oval(head,'skin',0,.025,0,.59,.50,.50);
 for(const d of [-1,1]){oval(head,'skin',d*.55,-.03,.03,.12,.14,.12);oval(head,'beard',d*.46,.17,.08,.15,.24,.21,d*.26);}
 const beardGeo=new T.SphereGeometry(1,compact?28:48,compact?18:30),bp=beardGeo.attributes.position;
 for(let i=0;i<bp.count;i++){const x=bp.getX(i),y=bp.getY(i),z=bp.getZ(i),lower=Math.max(0,-y),a=Math.atan2(x,z),ridge=(.022*Math.cos(9*a+lower*.8)+.006*Math.cos(23*a))*Math.max(0,z)*(1-y*y);bp.setXYZ(i,x*(.54-.15*lower),y*.38-.30,z*.285+.27+ridge);}bp.needsUpdate=true;beardGeo.computeVertexNormals();mesh(head,beardGeo,'beard');
 for(const d of [-1,1]){
  oval(head,'beard',d*.39,-.24,.20,.19,.23,.22,d*.23);
  oval(head,'blush',d*.34,-.047,.438,.104,.055,.024);
  for(let j=0;j<3;j++)oval(head,'blush',d*.34+(j-1)*.043,-.032,.465,.011,.027,.009,-.35);
  tube(head,'eye',[[d*.10,.092,.496],[d*.18,.143,.487],[d*.25,.15,.462],[d*.32,.097,.436]],.024);
  tube(head,'beard',[[d*.10,.245,.454],[d*.20,.276,.435],[d*.30,.239,.398]],.042);
  const must=oval(head,'beard',d*.148,-.115,.523,.19,.075,.085,-d*.23);
 }
 oval(head,'skin',0,-.027,.509,.080,.055,.057);
 oval(head,'mouth',0,-.159,.544,.062,.040,.023);oval(head,'tongue',0,-.176,.560,.034,.015,.009);
 // Broad, flowing pointed hat, gold piping and embroidery, as in concept 02.
 const hat=new T.Group();hat.position.set(0,.38,-.035);hat.rotation.z=-.11;head.add(hat);
 const brimGeo=new T.LatheGeometry([new T.Vector2(.36,.035),new T.Vector2(.55,.028),new T.Vector2(.80,-.035),new T.Vector2(.88,-.065),new T.Vector2(.88,-.035),new T.Vector2(.78,.014),new T.Vector2(.55,.077),new T.Vector2(.36,.06)],compact?32:56);
 const brim=mesh(hat,brimGeo,'red');brim.scale.z=.87;m.red.side=T.DoubleSide;
 const ring=mesh(hat,new T.TorusGeometry(.88,.023,compact?6:10,compact?40:64),'gold',0,-.045,0);ring.rotation.x=Math.PI/2;ring.scale.y=.87;
 const profile=[[0,.025],[.52,.025],[.51,.14],[.46,.34],[.36,.53],[.24,.72],[.13,.84],[.055,.89],[0,.90]];
 const cap=new T.LatheGeometry(profile.map(q=>new T.Vector2(...q)),compact?28:48),cp=cap.attributes.position;
 for(let i=0;i<cp.count;i++){const y=cp.getY(i);cp.setXYZ(i,cp.getX(i)+.55*y*y,y-.13*Math.pow(Math.max(0,(y-.65)/.25),2),cp.getZ(i)*.86-.08*y*y);}cp.needsUpdate=true;cap.computeVertexNormals();mesh(hat,cap,'red');
 const bandPts=[];for(let i=0;i<=40;i++){const a=i*Math.PI*2/40;bandPts.push([Math.sin(a)*.505+.018,.16,Math.cos(a)*.435]);}tube(hat,'gold',bandPts,.015);
 star(hat,'gold',.045,.30,.422,.18,.08);
 for(const d of [-1,1]){for(let j=0;j<3;j++){const a=d*(.50+j*.35),o=star(hat,'gold',Math.sin(a)*.49,.19+j*.018,Math.cos(a)*.421,.039);o.rotation.y=a;} }
 oval(hat,'fur',.45,.77,-.067,.14,.14,.14);
 // Golden staff with a luminous star nested in two concentric rings.
 const staff=new T.Group();staff.position.set(.71,.024,.29);staff.rotation.z=-.055;root.add(staff);
 const shaft=mesh(staff,cyl,'wood',0,1.15,0);shaft.scale.set(.049,2.3,.049);
 for(const [y,r,h] of [[.07,.078,.13],[.23,.064,.12],[1.0,.068,.13],[2.15,.095,.18],[2.30,.11,.08]]){const band=mesh(staff,cyl,'gold',0,y,0);band.scale.set(r,h,r);}
 const hoop=mesh(staff,new T.TorusGeometry(.265,.026,compact?8:12,compact?28:44),'gold',0,2.56,0);
 const inner=mesh(staff,new T.TorusGeometry(.208,.014,8,compact?24:36),'gold',0,2.56,0);
 const crest=star(staff,'gold',0,2.56,.035,.197);const glow=star(staff,'starLight',0,2.56,.075,.126);
 const sparkGroup=new T.Group();staff.add(sparkGroup);const sparkGeo=new T.OctahedronGeometry(.028,0);for(let i=0;i<(compact?5:9);i++)mesh(sparkGroup,sparkGeo,'starLight');
 // Keep a small magic book as the quest prop, without obscuring the cloak.
 const book=new T.Group();book.position.set(-.56,.83,.28);book.rotation.z=.24;body.add(book);
 box(book,'ivory',0,0,0,.24,.28,.065);for(const z of [-.043,.043])box(book,'wine',0,0,z,.27,.31,.022);star(book,'gold',0,0,.06,.053);
 root.traverse(o=>{if(o.isMesh){o.castShadow=!compact&&o.material!==m.starLight;o.receiveShadow=true;}});
 const near=p=>nearWizard(p,at);
 function update(t,p){if(!Number.isFinite(t))return;body.scale.y=1+.006*Math.sin(t*1.6);head.rotation.x=.012+.015*Math.sin(t);const delta=near(p)?Math.atan2(p.x-at.x,p.z-at.z)-yaw:0;head.rotation.y=Math.max(-.28,Math.min(.28,Math.atan2(Math.sin(delta),Math.cos(delta))))*.60;inner.rotation.y=.35*Math.sin(t*.8);glow.scale.setScalar(.126*(1+.06*Math.sin(t*2.6)));for(const [i,o] of sparkGroup.children.entries()){const a=t*.65+i*2.39996;o.position.set(Math.cos(a)*(.32+.035*Math.sin(i)),2.56+.27*Math.sin(a*1.4+i),Math.sin(a)*.16);o.scale.setScalar(.7+.3*Math.sin(t*2+i)**2);}}
 return {root,...at,label:{x:at.x,y:baseY+3.30,z:at.z},near,update,obstacles:[{x:at.x,z:at.z,r:1.02,h:3.25,cameraSpheres:[{x:at.x,y:baseY+.72,z:at.z,r:.79},{x:at.x,y:baseY+1.7,z:at.z,r:.65},{x:at.x,y:baseY+2.16,z:at.z,r:.86},{x:at.x,y:baseY+2.75,z:at.z,r:.42}]}]};
}
