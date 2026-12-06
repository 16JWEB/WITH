// Shared cottage arcade. Seasonal decoration is visual only; gameplay and collision remain identical.
export const ARCADE_LAYOUT=Object.freeze({x:-10.88,z:9.15,heading:Math.PI/2,width:2.84,height:3.88,back:-.76,front:1.17});
const rows=['QWERTYUIOP','ASDFGHJKL','ZXCVBNM'];
export function arcadeObstacles(p=ARCADE_LAYOUT){
 return [-.87,0,.87].map(d=>({x:p.x+.19,z:p.z+d,r:1.14,h:3.55,cameraSpheres:[.53,1.47,2.39,3.22].map(y=>({x:p.x+.03,y,z:p.z+d,r:.77}))}));
}
// Axis-aligned because the cabinet is exactly perpendicular to the X wall.
export function arcadeBounds(p=ARCADE_LAYOUT){return {min:[p.x+p.back,0,p.z-p.width/2],max:[p.x+p.front,p.height,p.z+p.width/2]};}
export function arcadeCameraLimit(origin,dx,dy,dz,wanted,bounds=arcadeBounds()){
 let lo=0,hi=wanted;const pos=[origin.x,origin.y,origin.z],dir=[dx,dy,dz];
 for(let i=0;i<3;i++){const a=bounds.min[i]-.12,b=bounds.max[i]+.12;
  if(Math.abs(dir[i])<1e-8){if(pos[i]<a||pos[i]>b)return wanted;continue;}
  let u=(a-pos[i])/dir[i],v=(b-pos[i])/dir[i];if(u>v)[u,v]=[v,u];lo=Math.max(lo,u);hi=Math.min(hi,v);if(lo>hi)return wanted;}
 return Math.max(.18,lo-.15);
}
export function buildAbcArcade(T,{compact=false,winter=true,adminLayout=false}={}){
 const p=adminLayout?{...ARCADE_LAYOUT,z:-9.15}:ARCADE_LAYOUT,root=new T.Group();root.name=winter?'Winter · ABC Song wooden arcade':'Meadow · ABC Song wooden arcade';root.position.set(p.x,0,p.z);root.rotation.y=p.heading;
 const seg=compact?3:6,curve=compact?6:12;
 const mat=(color,roughness=.72)=>new T.MeshStandardMaterial({color,roughness});
 const oak=mat(0xb8793d),honey=mat(0xd9a361),cream=mat(0xffdf9e),dark=mat(0x70432b),red=mat(winter?0x9f3734:0x557f86),key=mat(0xffe7b8,.52),green=mat(0x477a35),berry=mat(0xad292b,.58),ribbon=mat(winter?0xc4312e:0xd6a347,.62);
 function mesh(g,m,parent,x=0,y=0,z=0){const a=new T.Mesh(g,m);a.position.set(x,y,z);parent.add(a);return a;}
 function group(parent,x=0,y=0,z=0){const a=new T.Group();a.position.set(x,y,z);parent.add(a);return a;}
 function roundShape(w,h,r){const s=new T.Shape(),x=-w/2,y=-h/2;r=Math.min(r,w/2,h/2);
 s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);s.lineTo(x+w,y+h-r);s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);s.lineTo(x+r,y+h);s.quadraticCurveTo(x,y+h,x,y+h-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);return s;}
 function extrude(s,d,b=.025){const g=new T.ExtrudeGeometry(s,{depth:d-2*b,bevelEnabled:true,bevelSize:b,bevelThickness:b,bevelSegments:seg,curveSegments:curve,steps:1});g.translate(0,0,-(d-2*b)/2);return g;}
 function plate(parent,w,h,d,r,m,x,y,z,b=.025){return mesh(extrude(roundShape(w-2*b,h-2*b,r),d,b),m,parent,x,y,z);}
 function shape(points){const s=new T.Shape();s.moveTo(...points[0]);for(const v of points.slice(1))s.lineTo(...v);s.closePath();return s;}
 // Tapered, beveled wooden cabinet: monitor recess and projecting control shelf.
 const profile=new T.Shape();profile.moveTo(.64,.12);profile.lineTo(-.58,.12);
 profile.quadraticCurveTo(-.76,.12,-.79,.34);profile.lineTo(-.79,1.24);
 profile.quadraticCurveTo(-.79,1.35,-.93,1.42);profile.quadraticCurveTo(-.99,1.48,-.94,1.58);
 profile.quadraticCurveTo(-.89,1.66,-.69,1.74);profile.lineTo(-.40,2.90);
 profile.quadraticCurveTo(-.38,3.10,-.24,3.10);profile.lineTo(.54,3.10);
 profile.quadraticCurveTo(.68,3.10,.69,2.92);profile.closePath();
 const shell=mesh(extrude(profile,2.52,.052),oak,root);shell.rotation.y=Math.PI/2;
 for(const side of [-1,1]){
  const panel=mesh(extrude(profile,.13,.025),honey,root,side*1.31,0,0);panel.rotation.y=Math.PI/2;
  const inlay=plate(root,.85,1.20,.05,.12,red,side*1.39,.88,.02,.015);inlay.rotation.y=side*Math.PI/2;
 }
 plate(root,2.78,.23,1.43,.075,dark,0,.115,.02);
 plate(root,2.66,1.04,.10,.11,dark,0,.76,.83);
 plate(root,2.49,.88,.09,.09,cream,0,.76,.895);
 // Draw textures once on construction. No remote resources, animation or extra lights.
 function picture(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');draw(g,w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=2;return t;}
 // Subtle repeatable oak grain, painted once and shared by three materials.
 const grain=picture(256,256,(g,w,h)=>{
  g.fillStyle='#f3dfc8';g.fillRect(0,0,w,h);
  for(let i=0;i<34;i++){const y=(i*7.53)%h;g.strokeStyle=i%5===0?'#bf997e':'#ddc4a8';g.globalAlpha=i%5===0?.30:.24;g.lineWidth=i%5===0?1.1:.7;
   g.beginPath();g.moveTo(-5,y);for(let x=0;x<=260;x+=8)g.lineTo(x,y+Math.sin(x*Math.PI/128+i*.43)*(1.2+i%3));g.stroke();}
  g.globalAlpha=1;
 });grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.repeat.set(.60,.55);
 for(const wood of [oak,honey,dark]){wood.map=grain;wood.needsUpdate=true;}
 function label(g,s,x,y,size,color='#734022'){g.fillStyle=color;g.font='bold '+size+'px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(s,x,y);}
 function artwork(parent,w,h,texture,x,y,z){return mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:texture,transparent:true,toneMapped:false}),parent,x,y,z);}
 const snow=picture(128,128,(g)=>{if(!winter){label(g,'♪',64,64,90,'#fff1c9');return;}g.strokeStyle='#ffdfac';g.lineWidth=5;g.lineCap='round';
  for(let j=0;j<6;j++){const a=j*Math.PI/3,x=Math.cos(a),y=Math.sin(a);g.beginPath();g.moveTo(64,64);g.lineTo(64+43*x,64+43*y);
  for(const s of [-1,1]){g.moveTo(64+28*x,64+28*y);g.lineTo(64+18*x+s*13*y,64+18*y-s*13*x);}g.stroke();}});
 for(const side of [-1,1]){const a=artwork(root,.54,.54,snow,side*1.418,.90,.02);a.rotation.y=side*Math.PI/2;}
 const front=picture(512,192,(g,w,h)=>{g.strokeStyle='#a05232';g.lineWidth=5;g.strokeRect(10,10,w-20,h-20);g.fillStyle='#a76532';g.beginPath();g.ellipse(w/2,105,33,29,0,0,Math.PI*2);g.ellipse(w/2-16,66,12,31,-.22,0,Math.PI*2);g.ellipse(w/2+16,66,12,31,.22,0,Math.PI*2);g.fill();for(const side of [-1,1]){g.strokeStyle='#a76532';g.lineWidth=5;g.beginPath();g.moveTo(w/2+side*58,133);g.quadraticCurveTo(w/2+side*105,135,w/2+side*146,68);g.stroke();for(let j=0;j<4;j++){g.beginPath();g.ellipse(w/2+side*(77+j*18),120-j*13,7,15,side*.68,0,Math.PI*2);g.fill();}}});
 artwork(root,2.29,.75,front,0,.76,.946);
 const display=group(root,0,2.28,.63);display.rotation.x=-.22;
 plate(display,2.46,1.40,.17,.13,dark,0,0,0);
 plate(display,2.29,1.23,.10,.11,honey,0,0,.10);
 plate(display,2.12,1.08,.05,.10,dark,0,0,.16);
 const screen=picture(512,256,(g,w,h)=>{const bg=g.createLinearGradient(0,0,0,h);bg.addColorStop(0,'#4ea8eb');bg.addColorStop(1,'#dbf7ff');g.fillStyle=bg;g.fillRect(0,0,w,h);
 for(let i=0;i<5;i++){g.beginPath();g.strokeStyle=['#ec8f81','#ffbe6d','#ffdf7c','#93cb91','#81a6e0'][i];g.lineWidth=9;g.arc(256,140,118-i*10,Math.PI,2*Math.PI);g.stroke();}
 for(let i=0;i<3;i++){g.fillStyle='#fff9e9';g.beginPath();g.ellipse(53+i*178,46+(i%2)*9,25,11,0,0,Math.PI*2);g.fill();}
 g.fillStyle='#9bc78a';g.beginPath();g.moveTo(0,205);g.quadraticCurveTo(92,135,178,200);g.quadraticCurveTo(350,149,512,201);g.lineTo(512,256);g.lineTo(0,256);g.fill();
 ['A','B','C'].forEach((v,i)=>{g.strokeStyle='#fff5df';g.lineWidth=8;g.font='bold 80px sans-serif';g.textAlign='center';g.textBaseline='middle';g.strokeText(v,166+i*90,111);label(g,v,166+i*90,111,80,['#e56b5d','#f0ba45','#528ed0'][i]);});
 // Snowy evergreens and a small bear mascot from the reference's cheerful winter screen.
 for(const [x,y,s] of [[49,184,.8],[104,179,.62],[449,185,.9],[485,167,.67]]){
  g.fillStyle='#477f57';for(let j=0;j<3;j++){g.beginPath();g.moveTo(x,y-(70-j*19)*s);g.lineTo(x-(20+j*6)*s,y-(38-j*16)*s);g.lineTo(x+(20+j*6)*s,y-(38-j*16)*s);g.closePath();g.fill();}
  if(winter){g.fillStyle='#fff5e3';g.beginPath();g.moveTo(x,y-70*s);g.lineTo(x-11*s,y-51*s);g.lineTo(x+11*s,y-51*s);g.closePath();g.fill();}}
 g.fillStyle='#b87843';for(const [x,y,r] of [[61,179,11],[89,179,11],[75,196,24]]){g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();}
 g.fillStyle='#eac18c';g.beginPath();g.ellipse(75,204,13,10,0,0,Math.PI*2);g.fill();g.fillStyle='#69432b';for(const x of [67,83]){g.beginPath();g.arc(x,194,2.6,0,Math.PI*2);g.fill();}g.beginPath();g.arc(75,202,3,0,Math.PI*2);g.fill();
 g.fillStyle='#fff0ce';g.fillRect(126,165,260,70);label(g,'Type the letters!',256,181,22);label(g,'A _ _',256,214,34,'#a94b35');label(g,'♫',58,145,39,'#fff2b4');label(g,'♪',455,96,35,'#fff2b4');});
 artwork(display,2.03,1.00,screen,0,0,.19);
 const control=group(root,0,1.58,.68);control.rotation.x=.29;
 const tray=plate(control,2.76,.89,.20,.12,cream,0,0,0);tray.rotation.x=-Math.PI/2;
 const deck=plate(control,2.57,.76,.06,.09,red,0,.115,0);deck.rotation.x=-Math.PI/2;
 const keyGeo=extrude(roundShape(.137,.120,.031),.084,.016);keyGeo.rotateX(-Math.PI/2);
 const keys=new T.InstancedMesh(keyGeo,key,26),dummy=new T.Object3D();const letters=[];let n=0;
 rows.forEach((row,j)=>[...row].forEach((ch,i)=>{const x=(i-(row.length-1)/2)*.183,z=-.23+j*.177;dummy.position.set(x,.191,z);dummy.updateMatrix();keys.setMatrixAt(n++,dummy.matrix);letters.push({ch,x,z});}));
 keys.instanceMatrix.needsUpdate=true;keys.computeBoundingSphere();control.add(keys);
 const keyText=picture(1024,512,(g,w,h)=>{for(const a of letters)label(g,a.ch,w*(a.x/2.30+.5),h*(a.z/.90+.5),53,'#69402c');});
 const legends=artwork(control,2.30,.90,keyText,0,.236,0);legends.rotation.x=-Math.PI/2;
 for(const [x,m] of [[-1.13,ribbon],[1.13,green]]){const a=plate(control,.27,.33,.10,.07,m,x,.197,.11,.018);a.rotation.x=-Math.PI/2;}
 const btn=picture(256,64,(g)=>{label(g,'♫',13,32,27,'#fff8da');g.fillStyle='#fff8da';g.beginPath();g.moveTo(235,20);g.lineTo(249,32);g.lineTo(235,44);g.fill();});
 const symbols=artwork(control,2.40,.42,btn,0,.252,.11);symbols.rotation.x=-Math.PI/2;
 const crown=group(root,0,3.13,.43);
 function arch(w,h){const s=new T.Shape(),x=w/2,y=h/2;s.moveTo(-x+.16,-y);s.lineTo(x-.16,-y);s.quadraticCurveTo(x,-y,x,-y+.16);s.lineTo(x,-.04);s.quadraticCurveTo(x,.20,x-.30,.20);s.quadraticCurveTo(x-.39,y,.55,y);s.lineTo(-.55,y);s.quadraticCurveTo(-x+.39,y,-x+.30,.20);s.quadraticCurveTo(-x,.20,-x,-.04);s.lineTo(-x,-y+.16);s.quadraticCurveTo(-x,-y,-x+.16,-y);return s;}
 mesh(extrude(arch(2.59,.68),.26,.045),honey,crown);
 mesh(extrude(arch(2.40,.54),.09,.025),cream,crown,0,0,.15);
 const marquee=picture(512,144,(g)=>{label(g,'ABC Song',256,47,55);label(g,'Typing Practice',256,105,31);label(g,'♫',41,75,43,'#a93c30');label(g,'♫',471,75,43,'#a93c30');});
 artwork(crown,2.32,.51,marquee,0,0,.207);
 // Seasonal sculpted holly berries and ribbon; no festive geometry in meadow.
 if(winter){
 const sphere=new T.SphereGeometry(1,compact?10:16,compact?7:12);
 const leafShape=new T.Shape();leafShape.moveTo(-.20,0);leafShape.quadraticCurveTo(-.15,.10,-.075,.07);leafShape.lineTo(-.03,.13);leafShape.lineTo(.035,.075);leafShape.lineTo(.11,.10);leafShape.lineTo(.20,0);leafShape.lineTo(.10,-.08);leafShape.lineTo(.03,-.06);leafShape.lineTo(-.04,-.12);leafShape.quadraticCurveTo(-.17,-.10,-.20,0);
 const leafGeo=extrude(leafShape,.052,.012),bowShape=new T.Shape();bowShape.moveTo(0,0);bowShape.quadraticCurveTo(.13,.19,.36,.19);bowShape.quadraticCurveTo(.51,.15,.43,-.02);bowShape.quadraticCurveTo(.41,-.18,.25,-.12);bowShape.quadraticCurveTo(.11,-.08,0,0);
 const bowGeo=extrude(bowShape,.105,.028);
 function oval(m,x,y,z,sx,sy,sz,angle=0){const a=mesh(sphere,m,root,x,y,z);a.scale.set(sx,sy,sz);a.rotation.z=angle;return a;}
 for(const side of [-1,1]){for(let i=0;i<3;i++){const a=mesh(leafGeo,green,root,side*(.38+i*.17),3.51+(i%2)*.09,.47);a.rotation.z=side*(.55-i*.46);}
 for(let i=0;i<2;i++)oval(berry,side*(.36+i*.105),3.51+i*.075,.55,.075,.075,.068);
 const bow=mesh(bowGeo,ribbon,root,side*.05,3.62,.51);bow.scale.x=side;bow.rotation.z=side*.07;
 const tail=mesh(extrude(shape([[-.07,.13],[.07,.13],[.12,-.19],[.01,-.13],[-.09,-.20]]),.055,.014),ribbon,root,side*.17,3.47,.53);tail.rotation.z=side*.32;
 }
 oval(ribbon,0,3.63,.55,.135,.145,.115);
 }
 const bounds=arcadeBounds(p),target=mesh(new T.BoxGeometry(p.width,p.height,p.front-p.back),new T.MeshBasicMaterial({visible:false}),root,0,p.height/2,(p.front+p.back)/2);
 root.updateMatrixWorld(true);
 return {root,target,bounds,label:{x:p.x+.52,y:p.height+.20,z:p.z},obstacles:arcadeObstacles(p),front:{x:p.x+2.65,z:p.z,heading:-Math.PI/2},keyCount:n,cameraLimit:(o,dx,dy,dz,w)=>arcadeCameraLimit(o,dx,dy,dz,w,bounds)};
}
