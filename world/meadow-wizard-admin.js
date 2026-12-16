// Traveling Santa wizard. Model, interaction and collision share the resolved spawn-side anchor.
export const WIZARD=Object.freeze({x:5.2,z:100,radius:3.3,label:Object.freeze({x:5.2,y:3.6,z:100})});
export function nearWizard(p,at=WIZARD){return !!p&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&Math.hypot(p.x-at.x,p.z-at.z)<=at.radius;}
// Current Academy NPC stands 2.66 world units in academy-apprentice-visual.mjs.
const SANTA_STANDING_HEIGHT=2.96; // Approximately 11% taller; retain the approved body scale.
const SANTA_HOVER_BASE=.105, SANTA_HOVER_AMPLITUDE=.030;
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
// Public arrival: keep the wizard near the first stretch of the south path, not a distant random tree.
export function publicWizardAnchor(options){
 const {spawn,obstacles=[],roads=[],limit=108}=options;
 const trees=obstacles.filter(o=>Math.abs(o.r-.66)<.001&&o.h>=3.4&&o.h<=5.4&&o.z<spawn.z&&Math.hypot(o.x-spawn.x,o.z-spawn.z)<20);
 const clear=p=>validWizardPosition(p,options)&&!obstacles.some(o=>{
  if(!Number.isFinite(o.x)||!Number.isFinite(o.z))return false;
  // Keep the approach from the main path open.
  const qx=Math.max(Math.min(0,p.x),Math.min(Math.max(0,p.x),o.x));
  return Math.hypot(o.x-qx,o.z-p.z)<(o.r||0)+.65;
 });
 const candidates=[];
 for(const dz of [9,11,13,7,15])for(const dx of [4.35,4.8,5.3,-4.35,-4.8,-5.3]){
  const p={x:spawn.x+dx,z:spawn.z-dz,radius:3.3};
  if(clear(p))candidates.push(p);
 }
 const score=p=>Math.hypot(p.x-spawn.x,p.z-spawn.z)+.35*Math.min(7,...trees.map(t=>Math.abs(Math.hypot(t.x-p.x,t.z-p.z)-2.1)));
 candidates.sort((a,b)=>score(a)-score(b));
 return candidates[0]||wizardAnchor(spawn,obstacles,roads,limit);
}
// Concept 02: a rounded, smiling elderly star wizard with an embroidered velvet cloak.
export function buildMeadowWizard(T,{compact=false,spawn,obstacles=[],roads=[],limit=108,heightAt=()=>0,position=null,loadApproved=false}={}){
 const at=position||wizardAnchor(spawn,obstacles,roads,limit),baseY=heightAt(at.x,at.z)||0,yaw=Math.atan2((spawn?.x??0)-at.x,(spawn?.z??106)-at.z);
 const root=new T.Group();root.name='별빛 마법사 산타 · 입체 머리카락과 레이어드 로브';root.position.set(at.x,baseY+.018,at.z);root.rotation.y=yaw;
 const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.76,...extra});
 const m={skin:mat(0xffdfc4),blush:mat(0xf4a299),eye:mat(0x51302b),mouth:mat(0x883a3a),tongue:mat(0xf8908b),beard:mat(0xfff6e9),hair:mat(0xfff2e6),hairShade:mat(0xece0d4),fur:mat(0xfff5e2),red:mat(0xa51c3b),wine:mat(0x61152f),velvet:mat(0xb82645),ivory:mat(0xffe7ba),boot:mat(0x493025),gold:mat(0xf3c568,{metalness:.48,roughness:.34}),gem:mat(0x72cfff,{metalness:.18,roughness:.22,emissive:0x2279b3,emissiveIntensity:.26}),wood:mat(0xa66b35),starLight:new T.MeshBasicMaterial({color:0xffe49a,toneMapped:false})};
 const sphere=new T.SphereGeometry(1,compact?16:28,compact?12:20),cyl=new T.CylinderGeometry(1,1,1,compact?16:28);
 function mesh(p,g,k,x=0,y=0,z=0){const o=new T.Mesh(g,m[k]);o.position.set(x,y,z);p.add(o);return o;}
 function oval(p,k,x,y,z,sx,sy,sz,rz=0){const o=mesh(p,sphere,k,x,y,z);o.scale.set(sx,sy,sz);o.rotation.z=rz;return o;}
 function lathe(p,k,points,zscale=1){const o=mesh(p,new T.LatheGeometry(points.map(q=>new T.Vector2(...q)),compact?24:44),k);o.scale.z=zscale;return o;}
 function tube(p,k,pts,r){return mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(q=>new T.Vector3(...q))),compact?12:24,r,compact?6:9,false),k);}
 function box(p,k,x,y,z,w,h,d){return mesh(p,new T.BoxGeometry(w,h,d),k,x,y,z);}
 const starShape=new T.Shape();for(let i=0;i<10;i++){const a=Math.PI/2+i*Math.PI/5,r=i%2?.43:1;const x=Math.cos(a)*r,y=Math.sin(a)*r;i?starShape.lineTo(x,y):starShape.moveTo(x,y);}starShape.closePath();
 const starGeo=new T.ExtrudeGeometry(starShape,{depth:.15,bevelEnabled:true,bevelSize:.055,bevelThickness:.045,bevelSegments:1,steps:1});
 function star(p,k,x,y,z,r,rot=0){const o=mesh(p,starGeo,k,x,y,z);o.scale.setScalar(r);o.rotation.z=rot;return o;}
 // Layered robe. A closed red foundation prevents exposed skin or ivory on the back and sides.
 const body=new T.Group();root.add(body);
 for(const d of [-1,1]){oval(body,'boot',d*.235,.155,.14,.232,.155,.31);oval(body,'gold',d*.235,.055,.14,.234,.049,.312);}
 lathe(body,'red',[[0,.21],[.65,.21],[.72,.26],[.69,.43],[.55,.76],[.46,1.08],[.38,1.30],[0,1.32]],.78).name='Closed red robe foundation';
 const segments=compact?32:56,rows=compact?14:24;
 function cloakPoint(u,v,offset=0){const gap=.145+.34*v,ang=gap+u*(Math.PI*2-2*gap),r=.405+.36*v**1.08+.019*Math.cos(ang*8)*v;return [Math.sin(ang)*(r+offset),1.325-1.075*v,Math.cos(ang)*(r*.79+offset)];}
 function clothSurface(k,point,n=segments,nr=rows,reverse=false,name='Cloth'){const pos=[],ind=[];for(let j=0;j<=nr;j++)for(let i=0;i<=n;i++)pos.push(...point(i/n,j/n));for(let j=0;j<nr;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i,b=a+n+1;if(reverse)ind.push(a,a+1,b,b,a+1,b+1);else ind.push(a,b,a+1,b,b+1,a+1);}const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(ind);geo.computeVertexNormals();const o=mesh(body,geo,k);o.name=name;return o;}
 function shell(k,lining,point,n=segments,nr=rows,name='Robe'){
  clothSurface(k,(u,v)=>point(u,v,0),n,nr,false,name+' exterior');
  clothSurface(lining,(u,v)=>point(u,v,-.026),n,nr,true,name+' lining');
  for(const u of [0,1])clothSurface(k,(t,v)=>point(u,v,-.026*t),2,nr,u===0,name+' seam');
  for(const v of [0,1])clothSurface(k,(u,t)=>point(u,v,-.026*t),n,2,v===1,name+' binding');
 }
 shell('red','wine',cloakPoint,segments,rows,'Velvet outer robe');
 const across=(point,v,off=0,n=40)=>Array.from({length:n+1},(_,i)=>point(i/n,v,off));
 const along=(point,u,off=0,n=20)=>Array.from({length:n+1},(_,i)=>point(u,i/n,off));
 function trim(point,v,r){tube(body,'fur',across(point,v,.012),r);for(let i=0;i<(compact?20:36);i++){const p=point(i/(compact?19:35),v,.018),o=oval(body,'fur',...p,r*.91,r*.82,r*.88,.18*Math.sin(i*1.8));o.name='Soft bound fur hem';}}
 trim(cloakPoint,.985,.068);tube(body,'gold',across(cloakPoint,.88,.022),.016);
 for(const u of [0,1]){tube(body,'ivory',along(cloakPoint,u,.017),.045);tube(body,'gold',along(cloakPoint,u===0?.012:.988,.042),.018);}
 // Stars and scrolling stitch motifs are attached to the cloth surface on every side.
 function embroidery(point,u,v,r){const p=point(u,v,.032),o=star(body,'gold',...p,r);const q=point(Math.min(1,u+.001),v,.032);o.rotation.y=Math.atan2(-(q[2]-p[2]),q[0]-p[0]);return o;}
 for(let j=0;j<12;j++){const u=.045+j*.91/11;embroidery(cloakPoint,u,.68+(j%2)*.09,.052+(j%3)*.012);const pts=[];for(let i=0;i<=16;i++){const t=i/16;pts.push(cloakPoint(u+.015*Math.sin(t*2*Math.PI),.81+.048*Math.sin(t*Math.PI*2),.028));}tube(body,'gold',pts,.009);}
 for(const side of [0,1]){const pts=[];for(let i=0;i<=36;i++){const t=i/36,u=side===0?.044+.018*Math.sin(t*18):.956-.018*Math.sin(t*18);pts.push(cloakPoint(u,.31+.53*t,.03));}tube(body,'gold',pts,.011);}
 // Cream front panel only: its radius follows the red foundation, remaining inside the opening.
 function panelPoint(u,v,offset=0){const a=(u-.5)*(.23+.63*v),r=.414+.36*v**1.08;return [Math.sin(a)*(r+offset),1.325-1.075*v,Math.cos(a)*(r*.79+offset)+.016];}
 clothSurface('ivory',panelPoint,24,rows,false,'Ivory front panel');
 for(const u of [0,1])tube(body,'gold',along(panelPoint,u,.014),.013);
 tube(body,'gold',across(panelPoint,.96,.015),.014);
 const frontStar=panelPoint(.5,.75,.024);star(body,'gold',...frontStar,.09);
 // Shoulder cape drapes down the back and sides, with its own thick cream edging.
 function mantlePoint(u,v,offset=0){const gap=.16+.16*v,a=gap+u*(Math.PI*2-2*gap),r=.322+.305*v;return [Math.sin(a)*(r+offset),1.405-(.32+.09*(1-Math.cos(a)))*v,Math.cos(a)*(r*.83+offset)];}
 shell('velvet','wine',mantlePoint,segments,12,'Draped shoulder mantle');
 trim(mantlePoint,.98,.060);tube(body,'gold',across(mantlePoint,.78,.026),.014);
 for(let j=0;j<10;j++)embroidery(mantlePoint,.06+j*.88/9,.57,.041);
 for(const u of [0,1])tube(body,'gold',along(mantlePoint,u,.025),.019);
 oval(body,'fur',0,1.34,0,.342,.092,.285);
 for(const d of [-1,1]){oval(body,'velvet',d*.46,1.05,.08,.18,.25,.19,-d*.48);oval(body,'velvet',d*.55,.94,.18,.17,.17,.18,-d*.32);oval(body,'fur',d*.60,.94,.26,.14,.125,.126);oval(body,'boot',d*.635,.96,.32,.132,.127,.115);}
 const clasp=box(body,'gold',0,1.18,.435,.18,.18,.075);clasp.rotation.z=Math.PI/4;
 const jewel=mesh(body,new T.OctahedronGeometry(.105,0),'gem',0,1.18,.49);jewel.scale.set(.8,1.25,.64);
 for(const d of [-1,1])tube(body,'gold',[[0,1.13,.45],[d*.17,1.02,.447],[d*.30,1.04,.40]],.014);
 // Soft elderly face. No brown fringe, goatee or open pupil eyes.
 const head=new T.Group();head.position.set(0,1.71,0);body.add(head);
 oval(head,'skin',0,.025,0,.59,.50,.50);
 // Continuous scalp, from the top through the nape. A high front hairline preserves the face.
 const hairRows=compact?16:25,hairCols=compact?36:64,hp=[],hi=[];
 for(let j=0;j<=hairRows;j++)for(let i=0;i<=hairCols;i++){
  const phi=i/hairCols*Math.PI*2,front=Math.max(0,Math.cos(phi)),edge=2.19-1.25*front**3,theta=.002+(edge-.002)*j/hairRows;
  const wave=1+.017*Math.sin(phi*12+theta*3)*Math.sin(theta)**2;
  hp.push(.625*wave*Math.sin(theta)*Math.sin(phi),.025+.535*wave*Math.cos(theta),.545*wave*Math.sin(theta)*Math.cos(phi));
 }
 for(let j=0;j<hairRows;j++)for(let i=0;i<hairCols;i++){const a=j*(hairCols+1)+i,b=a+hairCols+1;hi.push(a,b,a+1,b,b+1,a+1);}
 const hairGeo=new T.BufferGeometry();hairGeo.setAttribute('position',new T.Float32BufferAttribute(hp,3));hairGeo.setIndex(hi);hairGeo.computeVertexNormals();mesh(head,hairGeo,'hair').name='Continuous white scalp and nape';
 // Swept, sculpted locks wrap around the sides and rear instead of isolated balls.
 const lockGeo=new T.SphereGeometry(1,compact?16:28,compact?12:20),lp=lockGeo.attributes.position;
 for(let i=0;i<lp.count;i++){const x=lp.getX(i),y=lp.getY(i),z=lp.getZ(i),a=Math.atan2(x,z),rib=.035*Math.cos(a*7+y*2)*(1-y*y);lp.setXYZ(i,x*(1+rib)+.17*y*y,y,z*(1+rib));}lp.needsUpdate=true;lockGeo.computeVertexNormals();
 for(let layer=0;layer<3;layer++){
  const n=compact?10:15;
  for(let i=0;i<n;i++){const a=.82+(Math.PI*2-1.64)*(i/(n-1)),r=[.48,.56,.49][layer],y=[.24,.015,-.18][layer];const o=mesh(head,lockGeo,layer===2?'hairShade':'hair',Math.sin(a)*r,y+.024*Math.cos(a*3),Math.cos(a)*r*.90);o.scale.set(.158,.16+layer*.015,.112);o.rotation.y=a;o.rotation.z=.62*Math.sin(a)+.28;o.name='Swept white hair lock';}
 }
 for(const d of [-1,1]){
  // Front fringe and sideburns. Ears sit above the hair edge and remain visible.
  const fringe=mesh(head,lockGeo,'hair',d*.30,.32,.379);fringe.scale.set(.19,.11,.095);fringe.rotation.z=-d*.48;
  const side=mesh(head,lockGeo,'hair',d*.49,.12,.225);side.scale.set(.125,.19,.13);side.rotation.z=d*.27;
  oval(head,'skin',d*.575,-.028,.155,.105,.12,.11);oval(head,'blush',d*.60,-.025,.242,.050,.072,.023);
 }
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
 // Retain the original staff as a fallback if the prop cannot load.
 const staff=new T.Group();staff.position.set(.71,.024,.29);staff.rotation.z=-.055;root.add(staff);
 const shaft=mesh(staff,cyl,'wood',0,1.15,0);shaft.scale.set(.049,2.3,.049);
 for(const [y,r,h] of [[.07,.078,.13],[.23,.064,.12],[1.0,.068,.13],[2.15,.095,.18],[2.30,.11,.08]]){const band=mesh(staff,cyl,'gold',0,y,0);band.scale.set(r,h,r);}
 const hoop=mesh(staff,new T.TorusGeometry(.265,.026,compact?8:12,compact?28:44),'gold',0,2.56,0);
 const inner=mesh(staff,new T.TorusGeometry(.208,.014,8,compact?24:36),'gold',0,2.56,0);
 const crest=star(staff,'gold',0,2.56,.035,.197);const glow=star(staff,'starLight',0,2.56,.075,.126);
 const sparkGroup=new T.Group();staff.add(sparkGroup);const sparkGeo=new T.OctahedronGeometry(.028,0);for(let i=0;i<(compact?5:9);i++)mesh(sparkGroup,sparkGeo,'starLight');
 const oldStaffMeshes=staff.children.filter(o=>o.isMesh);
 // Keep a small magic book as the quest prop, without obscuring the cloak.
 const book=new T.Group();book.position.set(-.56,.83,.28);book.rotation.z=.24;body.add(book);
 box(book,'ivory',0,0,0,.24,.28,.065);for(const z of [-.043,.043])box(book,'wine',0,0,z,.27,.31,.022);star(book,'gold',0,0,.06,.053);
 root.traverse(o=>{if(o.isMesh){o.castShadow=!compact&&o.material!==m.starLight;o.receiveShadow=true;}});
 // The approved outdoor NPC appearance loads without blocking world startup.
 const ready=loadApproved?loadSantaAppearance(T,root,body,staff).catch(error=>{
  root.userData.santaAppearance='fallback';console.warn('Approved Santa appearance unavailable',error);return false;
 }):Promise.resolve(false);
 // The independent decorative prop is loaded only for the approved Santa.
 const staffReady=ready.then(async approved=>{
  if(!approved)return false;
  try{
   const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
   const asset=new URL('./assets/polaris-lantern-a.glb',import.meta.url);
   const {scene}=await new GLTFLoader().loadAsync(asset.href);
   scene.name='북극성 등불 · A';
   scene.scale.setScalar(.955);
   scene.traverse(o=>{
    if(!o.isMesh)return;
    o.castShadow=false;o.receiveShadow=false;
    for(const material of [o.material].flat()){
     // The Meadow has no environment cubemap: retain readable gold without making it glow.
     if(material.name==='Burnished gold'||material.name==='Gold recess'){
      material.metalness*=.66;
     }
    }
   });
   staff.add(scene);
   staff.position.x-=.105;
   for(const mesh of oldStaffMeshes)mesh.visible=false;
   root.userData.santaStaff='polaris-a';
   return true;
  }catch(error){console.warn('Polaris staff unavailable; keeping the original',error);return false;}
 });
 // Soft fixed floor shadow makes the hover readable without enabling self-shadow.
 const hoverShadow=new T.Mesh(new T.PlaneGeometry(1.72,1.28),new T.ShaderMaterial({
  transparent:true,depthWrite:false,toneMapped:false,
  vertexShader:'varying vec2 p;void main(){p=uv*2.0-1.0;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:'varying vec2 p;void main(){float r=length(p);float a=.24*(1.0-smoothstep(.12,1.0,r));gl_FragColor=vec4(.13,.085,.10,a);}'
 }));
 hoverShadow.name='산타 공중부양 바닥 음영';hoverShadow.rotation.x=-Math.PI/2;hoverShadow.visible=false;root.add(hoverShadow);
 const label={x:at.x,y:baseY+3.30,z:at.z};
 const near=p=>nearWizard(p,at);
 function update(t,p){if(!Number.isFinite(t))return;
  const approved=root.userData.santaAppearance==='upright-v2';
  const lift=approved?SANTA_HOVER_BASE+SANTA_HOVER_AMPLITUDE*Math.sin(t*1.6):0;
  root.position.y=baseY+.018+lift;
  hoverShadow.visible=approved;hoverShadow.position.y=.018-lift;
  label.y=baseY+3.30+lift;
  body.scale.y=1+.006*Math.sin(t*1.6);head.rotation.x=.012+.015*Math.sin(t);const delta=near(p)?Math.atan2(p.x-at.x,p.z-at.z)-yaw:0;head.rotation.y=Math.max(-.28,Math.min(.28,Math.atan2(Math.sin(delta),Math.cos(delta))))*.60;inner.rotation.y=.35*Math.sin(t*.8);glow.scale.setScalar(.126*(1+.06*Math.sin(t*2.6)));for(const [i,o] of sparkGroup.children.entries()){const a=t*.65+i*2.39996;o.position.set(Math.cos(a)*(.32+.035*Math.sin(i)),2.56+.27*Math.sin(a*1.4+i),Math.sin(a)*.16);o.scale.setScalar(.7+.3*Math.sin(t*2+i)**2);}}
 return {root,ready,staffReady,...at,label,near,update,obstacles:[{x:at.x,z:at.z,r:1.02,h:3.25,cameraSpheres:[{x:at.x,y:baseY+.72,z:at.z,r:.79},{x:at.x,y:baseY+1.7,z:at.z,r:.65},{x:at.x,y:baseY+2.16,z:at.z,r:.86},{x:at.x,y:baseY+2.75,z:at.z,r:.42}]}]};
}

export function placeSantaAppearance(T,root,formerBody,staff,appearance){
 const bounds=new T.Box3().setFromObject(appearance,true);
 const size=bounds.getSize(new T.Vector3());
 if(!Number.isFinite(size.y)||size.y<.5||size.y>4)throw new Error('Santa height out of bounds');
 let faces=0;
 appearance.traverse(mesh=>{
  if(!mesh.isMesh)return;
  faces+=(mesh.geometry.index?.count??mesh.geometry.getAttribute('position').count)/3;
  mesh.castShadow=false;mesh.receiveShadow=false;
  for(const material of [mesh.material].flat()){
   material.metalness=0;material.roughness=.83;
   // Texture-tinted fill reveals coat/face detail without changing Meadow lighting.
   if(material.map&&material.emissive){
    material.emissiveMap=material.map;material.emissive.setHex(0xf3e7dd);material.emissiveIntensity=.22;
   }
  }
 });
 if(!faces||faces>23000)throw new Error('Santa runtime triangle budget exceeded');
 const scale=SANTA_STANDING_HEIGHT/size.y;
 const fit=new T.Group();
 fit.name='별빛 마법사 산타 · 세운 자세 V2';
 fit.scale.setScalar(scale);
 fit.position.set(-(bounds.min.x+bounds.max.x)*.5*scale,-bounds.min.y*scale,0);
 fit.add(appearance);root.add(fit);
 formerBody.visible=false;
 staff.position.set(.68,.024,.22);
 root.userData.santaAppearance='upright-v2';
 return true;
}
async function loadSantaAppearance(T,root,body,staff){
 const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
 const url=new URL('./assets/winter-mage-santa-npc-v2.glb',import.meta.url);
 const gltf=await new GLTFLoader().loadAsync(url.href);
 return placeSantaAppearance(T,root,body,staff,gltf.scene);
}
