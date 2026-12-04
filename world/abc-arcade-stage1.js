// Admin-only cottage arcade stage 1. No game, storage or reward side effects.
export const ARCADE_LAYOUT=Object.freeze({x:-10.88,z:9.15,heading:Math.PI/2,width:2.84,height:3.83,back:-.74,front:1.08});
const rows=['QWERTYUIOP','ASDFGHJKL','ZXCVBNM'];
export function arcadeObstacles(){
 const p=ARCADE_LAYOUT;
 return [-.87,0,.87].map(d=>({x:p.x+.14,z:p.z+d,r:1.04,h:3.55,cameraSpheres:[.53,1.47,2.39,3.22].map(y=>({x:p.x+.03,y,z:p.z+d,r:.77}))}));
}
export function buildAbcArcade(T,{compact=false}={}){
 const p=ARCADE_LAYOUT,root=new T.Group();root.name='Admin · ABC Song wooden arcade stage 1';root.position.set(p.x,0,p.z);root.rotation.y=p.heading;
 const seg=compact?3:5,curve=compact?5:9;
 const mat=(color,roughness=.72)=>new T.MeshStandardMaterial({color,roughness});
 const oak=mat(0xb8793d),honey=mat(0xd9a361),cream=mat(0xffdf9e),dark=mat(0x70432b),red=mat(0x9f3734),key=mat(0xffe7b8,.52),green=mat(0x477a35),berry=mat(0xad292b,.58),ribbon=mat(0xc4312e,.62);
 function mesh(g,m,parent,x=0,y=0,z=0){const a=new T.Mesh(g,m);a.position.set(x,y,z);parent.add(a);return a;}
 function group(parent,x=0,y=0,z=0){const a=new T.Group();a.position.set(x,y,z);parent.add(a);return a;}
 function roundShape(w,h,r){const s=new T.Shape(),x=-w/2,y=-h/2;r=Math.min(r,w/2,h/2);
 s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);s.lineTo(x+w,y+h-r);s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);s.lineTo(x+r,y+h);s.quadraticCurveTo(x,y+h,x,y+h-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);return s;}
 function extrude(s,d,b=.025){const g=new T.ExtrudeGeometry(s,{depth:d-2*b,bevelEnabled:true,bevelSize:b,bevelThickness:b,bevelSegments:seg,curveSegments:curve,steps:1});g.translate(0,0,-(d-2*b)/2);return g;}
 function plate(parent,w,h,d,r,m,x,y,z,b=.025){return mesh(extrude(roundShape(w-2*b,h-2*b,r),d,b),m,parent,x,y,z);}
 function shape(points){const s=new T.Shape();s.moveTo(...points[0]);for(const v of points.slice(1))s.lineTo(...v);s.closePath();return s;}
 // Tapered, beveled wooden cabinet: monitor recess and projecting control shelf.
 const profile=shape([[.68,.12],[-.66,.12],[-.81,.35],[-.81,1.31],[-.96,1.43],[-.96,1.59],[-.69,1.73],[-.39,2.93],[-.37,3.10],[.60,3.10],[.69,2.94]]);
 const shell=mesh(extrude(profile,2.52,.035),oak,root);shell.rotation.y=Math.PI/2;
 for(const side of [-1,1]){
  const panel=mesh(extrude(profile,.13,.025),honey,root,side*1.31,0,0);panel.rotation.y=Math.PI/2;
  const inlay=plate(root,.85,1.20,.05,.12,red,side*1.39,.88,.02,.015);inlay.rotation.y=side*Math.PI/2;
 }
 plate(root,2.78,.23,1.43,.075,dark,0,.115,.02);
 plate(root,2.66,1.04,.10,.11,dark,0,.76,.83);
 plate(root,2.49,.88,.09,.09,cream,0,.76,.895);
 // Draw textures once on construction. No remote resources, animation or extra lights.
 function picture(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');draw(g,w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=2;return t;}
 function label(g,s,x,y,size,color='#734022'){g.fillStyle=color;g.font='bold '+size+'px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(s,x,y);}
 function artwork(parent,w,h,texture,x,y,z){return mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:texture,transparent:true,toneMapped:false}),parent,x,y,z);}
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
 g.fillStyle='#fff0ce';g.fillRect(126,165,260,70);label(g,'Type the letters!',256,181,22);label(g,'A _ _',256,214,34,'#a94b35');label(g,'♫',58,145,39,'#fff2b4');label(g,'♪',455,96,35,'#fff2b4');});
 artwork(display,2.03,1.00,screen,0,0,.19);
 const control=group(root,0,1.58,.68);control.rotation.x=.29;
 const tray=plate(control,2.76,.89,.20,.12,cream,0,0,0);tray.rotation.x=-Math.PI/2;
 const deck=plate(control,2.57,.76,.06,.09,red,0,.115,0);deck.rotation.x=-Math.PI/2;
 const keyGeo=extrude(roundShape(.164,.144,.036),.09,.018);keyGeo.rotateX(-Math.PI/2);
 const keys=new T.InstancedMesh(keyGeo,key,26),dummy=new T.Object3D();const letters=[];let n=0;
 rows.forEach((row,j)=>[...row].forEach((ch,i)=>{const x=(i-(row.length-1)/2)*.183,z=-.23+j*.177;dummy.position.set(x,.195,z);dummy.updateMatrix();keys.setMatrixAt(n++,dummy.matrix);letters.push({ch,x,z});}));
 keys.instanceMatrix.needsUpdate=true;keys.computeBoundingSphere();control.add(keys);
 const keyText=picture(512,256,(g,w,h)=>{for(const a of letters)label(g,a.ch,w*(a.x/2.30+.5),h*(a.z/.90+.5),32,'#69402c');});
 const legends=artwork(control,2.30,.90,keyText,0,.244,0);legends.rotation.x=-Math.PI/2;
 for(const [x,m] of [[-1.13,ribbon],[1.13,green]]){const a=plate(control,.27,.33,.10,.07,m,x,.197,.11,.018);a.rotation.x=-Math.PI/2;}
 const btn=picture(256,64,(g)=>{label(g,'♫',13,32,27,'#fff8da');g.fillStyle='#fff8da';g.beginPath();g.moveTo(235,20);g.lineTo(249,32);g.lineTo(235,44);g.fill();});
 const symbols=artwork(control,2.40,.42,btn,0,.252,.11);symbols.rotation.x=-Math.PI/2;
 const crown=group(root,0,3.13,.43);
 plate(crown,2.68,.77,.26,.27,honey,0,0,0,.045);
 plate(crown,2.45,.59,.09,.21,cream,0,0,.15,.025);
 const marquee=picture(512,144,(g)=>{label(g,'ABC Song',256,47,55);label(g,'Typing Practice',256,105,31);label(g,'♫',41,75,43,'#a93c30');label(g,'♫',471,75,43,'#a93c30');});
 artwork(crown,2.32,.51,marquee,0,0,.207);
 // Sculpted holly berries and ribbon; shared sphere geometry.
 const sphere=new T.SphereGeometry(1,compact?10:16,compact?7:12);
 function oval(m,x,y,z,sx,sy,sz,angle=0){const a=mesh(sphere,m,root,x,y,z);a.scale.set(sx,sy,sz);a.rotation.z=angle;return a;}
 for(const side of [-1,1]){for(let i=0;i<3;i++)oval(green,side*(.30+i*.18),3.52+(i%2)*.08,.43,.22,.095,.065,side*(.58-i*.42));for(let i=0;i<2;i++)oval(berry,side*(.32+i*.11),3.51+i*.075,.53,.075,.075,.068);
 oval(ribbon,side*.24,3.64,.47,.30,.17,.10,-side*.26);oval(ribbon,side*.12,3.49,.49,.09,.19,.055,side*.40);}
 oval(ribbon,0,3.63,.55,.135,.145,.115);
 return {root,obstacles:arcadeObstacles(),front:{x:p.x+2.6,z:p.z,heading:-Math.PI/2},keyCount:n};
}
