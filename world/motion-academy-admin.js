// Motion Academy exterior. Independent from the released fashion shop and game state.
export function motionAcademyDoor(spec){
 const {x,z,d}=spec;
 return {id:'motion-academy',x,z:z+d/2+.51,front:{x,z:z+d/2+2.1},heading:Math.PI,side:1,pickWidth:3.5,pickHeight:3.9,pickBase:.15,labelY:3.65};
}
export function buildMotionAcademy(T,{square,winter=true,compact=false}={}){
 const x=square.x+12.2,z=square.z-11.1,w=13,d=10,front=d/2,root=new T.Group(),obstacles=[];
 root.name='WITH MOTION ACADEMY';root.position.set(x,0,z);
 const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.72,...extra});
 const m={cream:mat(0xf5e8d7),stone:mat(0xc9b9ae),blue:mat(winter?0x3b466d:0x395a67),roof:mat(winter?0x655c8e:0x476f72),gold:mat(0xe1bb76,{metalness:.45,roughness:.34}),glass:mat(0xbfcff5,{emissive:0x8796e6,emissiveIntensity:.45,roughness:.28}),snow:mat(winter?0xf1f6ff:0x638a76),glow:mat(0xe5ccff,{emissive:0xc29aff,emissiveIntensity:.85})};
 const boxGeo=new T.BoxGeometry(1,1,1),batches=new Map(),dummy=new T.Object3D();
 function box(k,x,y,z,w,h,d,rz=0){if(!batches.has(k))batches.set(k,[]);batches.get(k).push([x,y,z,w,h,d,rz]);}
 function mesh(g,k,x,y,z){const o=new T.Mesh(g,m[k]);o.position.set(x,y,z);root.add(o);return o;}
 box('stone',0,.18,0,w+.55,.36,d+.55);box('cream',0,2.95,0,w,5.55,d);
 box('blue',0,5.62,0,w+.65,.36,d+.65);box('gold',0,5.85,0,w+.8,.12,d+.8);
 const bw=w/2+.55,bd=d/2+.55,tw=bw-1.25,td=bd-1.25,g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute([-bw,0,-bd,bw,0,-bd,bw,0,bd,-bw,0,bd,-tw,1.2,-td,tw,1.2,-td,tw,1.2,td,-tw,1.2,td],3));g.setIndex([0,4,5,0,5,1,1,5,6,1,6,2,2,6,7,2,7,3,3,7,4,3,4,0,4,7,6,4,6,5]);g.computeVertexNormals();const roof=mesh(g,'roof',0,5.9,0);roof.castShadow=true;roof.receiveShadow=true;
 box('snow',0,7.13,0,tw*2+.1,.12,td*2+.1);
 box('blue',0,6.23,front+.22,6.2,.8,.45);const p=new T.Shape();p.moveTo(-3.25,0);p.lineTo(0,1.53);p.lineTo(3.25,0);p.closePath();mesh(new T.ExtrudeGeometry(p,{depth:.38,bevelEnabled:false}),'roof',0,6.55,front-.10);
 for(const side of [-1,1])box('gold',side*1.65,7.34,front+.24,3.58,.095,.15,-side*.44);
 const emblem=mesh(new T.TorusGeometry(.38,.065,8,compact?20:32),'gold',0,7.15,front+.32),star=new T.Shape();for(let i=0;i<10;i++){const a=Math.PI/2+i*Math.PI/5,r=i%2?.13:.30;i?star.lineTo(Math.cos(a)*r,Math.sin(a)*r):star.moveTo(Math.cos(a)*r,Math.sin(a)*r);}star.closePath();mesh(new T.ShapeGeometry(star),'glow',0,7.15,front+.35);
 function texture(width,height,paint){const c=document.createElement('canvas');c.width=width;c.height=height;const ctx=c.getContext('2d');if(!ctx)return null;paint(ctx);const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return tex;}
 const signTex=texture(1024,256,c=>{c.fillStyle='#31344e';c.fillRect(0,0,1024,256);c.strokeStyle='#e8c886';c.lineWidth=8;c.strokeRect(12,12,1000,232);c.fillStyle='#ffe6ab';c.textAlign='center';c.textBaseline='middle';c.font='bold 80px Georgia,serif';c.fillText('MOTION ACADEMY',512,100,940);c.font='36px sans-serif';c.fillText('WITH  ·  모션 아카데미',512,187,940);});
 const motionTex=texture(256,256,c=>{c.strokeStyle='#fff1cb';c.fillStyle='#fff1cb';c.lineWidth=11;c.lineCap='round';c.lineJoin='round';c.beginPath();c.arc(137,62,17,0,Math.PI*2);c.fill();c.beginPath();c.moveTo(129,89);c.lineTo(108,140);c.lineTo(65,181);c.moveTo(108,140);c.lineTo(165,174);c.lineTo(194,151);c.moveTo(123,101);c.lineTo(77,93);c.lineTo(55,58);c.moveTo(123,101);c.lineTo(174,106);c.lineTo(201,72);c.stroke();c.strokeStyle='#e2c4ff';c.lineWidth=4;for(let k=0;k<3;k++){c.beginPath();c.moveTo(37,143+k*13);c.quadraticCurveTo(58,135+k*13,76,138+k*13);c.stroke();}});
 function panel(tex,w,h,x,y,z,transparent=false){if(!tex)return;const o=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,transparent,depthWrite:!transparent,toneMapped:false}));o.position.set(x,y,z);root.add(o);}
 for(const side of [-1,1]){const wx=side*4.15;box('blue',wx,2.54,front+.07,3.55,3.40,.16);box('glass',wx,2.54,front+.18,3.24,3.10,.07);for(const dx of [-1.67,0,1.67])box('gold',wx+dx,2.54,front+.25,.075,3.36,.085);for(const y of [.86,4.22])box('gold',wx,y,front+.26,3.45,.075,.10);panel(motionTex,2.4,2.4,wx,2.54,front+.32,true);}
 for(const dx of [-6,-2.15,2.15,6]){box('stone',dx,.52,front+.23,.54,.70,.52);box('cream',dx,2.79,front+.23,.35,3.9,.42);box('gold',dx,4.82,front+.23,.59,.15,.52);}
 box('blue',0,2.10,front+.16,3.5,3.90,.23);for(const dx of [-.79,.79]){box('glass',dx,2.24,front+.31,1.40,3.05,.08);box('gold',dx,2.02,front+.39,.08,3.62,.08);}for(const dx of [-.17,.17])box('gold',dx,1.82,front+.43,.075,.43,.12);
 box('stone',0,.13,front+.55,4.6,.25,1.05);box('stone',0,.065,front+1.20,4.9,.13,.34);
 box('blue',0,5.04,front+.80,6.65,.80,.20);panel(signTex,6.48,.72,0,5.04,front+.92);
 box('roof',0,4.02,front+.38,5.7,.17,.74);box('gold',0,3.94,front+.76,5.85,.10,.12);
 for(const side of [-1,1])for(const dz of [-2.65,1.55]){const xx=side*(w/2+.08);box('blue',xx,2.8,dz,.14,2.75,2.55);box('glass',xx+side*.08,2.8,dz,.07,2.5,2.30);for(const off of [-1.2,1.2])box('gold',xx+side*.13,2.8,dz+off,.10,2.6,.075);}
 for(const dx of [-4,0,4]){box('blue',dx,2.8,-d/2-.07,2.5,2.6,.13);box('glass',dx,2.8,-d/2-.15,2.3,2.4,.06);}
 for(const [k,rows] of batches){const b=new T.InstancedMesh(boxGeo,m[k],rows.length);b.castShadow=!compact;b.receiveShadow=true;rows.forEach(([x,y,z,w,h,d,rz],i)=>{dummy.position.set(x,y,z);dummy.rotation.set(0,0,rz);dummy.scale.set(w,h,d);dummy.updateMatrix();b.setMatrixAt(i,dummy.matrix);});b.instanceMatrix.needsUpdate=true;b.computeBoundingSphere();root.add(b);}
 for(let dx=-5.7;dx<=5.8;dx+=1.9)for(let dz=-4.1;dz<=4.2;dz+=1.65){const xx=x+dx,zz=z+dz,edge=Math.abs(dx)>4.7||Math.abs(dz)>3.3;obstacles.push({x:xx,z:zz,r:1.28,h:8.2,cameraSpheres:edge?[{x:xx,y:2.4,z:zz,r:1.55},{x:xx,y:5.1,z:zz,r:1.65},{x:xx,y:7.1,z:zz,r:1.2}]:[]});}
 root.updateMatrixWorld(true);
 const spec={x,z,w,d,h:8.2};return {root,obstacles,spec,door:motionAcademyDoor(spec)};
}
