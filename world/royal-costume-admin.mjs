import {createRoyalFanMesh,createRoyalFanIdle,stepRoyalFanIdle} from './royal-fan-prototype.mjs?v=12-gold';
export const ROYAL_ITEMS=Object.freeze([
 {id:'royal-hat',slot:'head',name:'임금님 익선관',icon:'👑',description:'둥근 검은 비단 관, 뒤쪽 날개와 금장 장식'},
 {id:'royal-robe',slot:'costume',name:'홍색 곤룡포',icon:'🧥',description:'홍색 곤룡포 상의와 옥대, 별도 갈색 바지 메시'},
 {id:'royal-shoes',slot:'feet',name:'왕실 목화',icon:'👞',description:'둥근 앞코, 독립 밑창과 입체적인 발목 입구의 검은 왕실 목화'},
 {id:'royal-fan',slot:'hands',name:'황금 사군자 접부채',icon:'🪭',description:'금빛 매화·난초·국화·대나무 · 10초 정지 후 얼굴에 살살 네 번 부채질'}
].map(Object.freeze));
// Goldwork embroidery: stitched silk ground, raised satin thread, scales and couched border.
export function royalDragonArtwork(T,compact=false){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=compact?512:768;
 const c=canvas.getContext('2d');c.scale(canvas.width/512,canvas.height/512);
 const gold=c.createLinearGradient(70,30,430,470);gold.addColorStop(0,'#fff5c0');gold.addColorStop(.25,'#c68a29');gold.addColorStop(.47,'#fce49a');gold.addColorStop(.68,'#b87822');gold.addColorStop(.86,'#ffe4a2');gold.addColorStop(1,'#d39835');
 c.lineCap='round';c.lineJoin='round';
 function path(w,draw,color=gold){c.beginPath();draw(c);c.strokeStyle=color;c.lineWidth=w;c.stroke();}
 function dot(x,y,r,color=gold){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill();}
 c.beginPath();c.arc(256,256,238,0,Math.PI*2);c.fillStyle='#701027';c.fill();
 c.save();c.clip();for(let y=18;y<494;y+=3){path(.65,p=>{p.moveTo(18,y);p.lineTo(494,y);},y%2?'#8d2033':'#590d23');}for(let x=18;x<494;x+=5)path(.5,p=>{p.moveTo(x,18);p.lineTo(x,494);},'#7c172d');c.restore();
 for(const [r,w] of [[234,10],[218,3],[202,2]]){path(w+2,p=>p.arc(256,256,r,0,Math.PI*2),'#573112');path(w,p=>p.arc(256,256,r,0,Math.PI*2));}
 for(let i=0;i<220;i++){const a=i*Math.PI/110;path(1.8,p=>{p.moveTo(256+230*Math.cos(a),256+230*Math.sin(a));p.lineTo(256+238*Math.cos(a+.012),256+238*Math.sin(a+.012));},i%3?'#f8df92':'#a66b25');}
 for(let i=0;i<48;i++){const a=i*Math.PI/24,x=256+226*Math.cos(a),y=256+226*Math.sin(a);path(3,p=>{p.moveTo(x-3*Math.sin(a),y+3*Math.cos(a));p.lineTo(x+3*Math.sin(a),y-3*Math.cos(a));});}
 // Coiling body and finer alternating gold thread strokes.
 const body=p=>{p.moveTo(304,145);p.bezierCurveTo(412,163,389,280,286,280);p.bezierCurveTo(166,280,146,185,217,183);p.bezierCurveTo(275,181,307,347,198,364);p.bezierCurveTo(153,373,117,340,137,314);};
 path(49,body,'#4c2713');path(44,body,'#96601f');path(39,body);path(12,body,'#bf8331');
 // Draw overlapping rows of individually outlined fish-scale stitches along the curved body.
 const curves=[[[304,145],[412,163],[389,280],[286,280]],[[286,280],[166,280],[146,185],[217,183]],[[217,183],[275,181],[307,347],[198,364]],[[198,364],[153,373],[117,340],[137,314]]];
 for(const points of curves){const [a,b,d,e]=points;const at=t=>a.map((x,i)=>(1-t)**3*x+3*(1-t)**2*t*b[i]+3*(1-t)*t*t*d[i]+t**3*e[i]);const length=Array.from({length:24},(_,i)=>{const p=at(i/24),q=at((i+1)/24);return Math.hypot(q[0]-p[0],q[1]-p[1]);}).reduce((x,y)=>x+y,0);const steps=Math.max(5,Math.round(length/10));for(let i=1;i<steps;i++){const t=i/steps,p=at(t),q=at(Math.min(1,t+.012)),theta=Math.atan2(q[1]-p[1],q[0]-p[0]);c.save();c.translate(...p);c.rotate(theta);for(const k of [-1,0,1]){const x=k===0?0:4,y=k*11;path(1.8,z=>{z.moveTo(x-5,y-6);z.quadraticCurveTo(x+7,y,x-5,y+6);},'#8c561c');path(.9,z=>{z.moveTo(x-4,y-5);z.quadraticCurveTo(x+6,y,x-4,y+5);},'#fff0ac');}c.restore();}}
 const scales=[[334,165],[354,186],[360,209],[350,235],[330,253],[303,266],[276,267],[247,261],[222,250],[199,227],[194,204],[220,199],[241,217],[252,242],[257,270],[249,300],[231,327],[205,345],[176,350],[151,336]];
 // The original centerline marks are superseded by the three scale rows above.
 // Dragon head, horns, whiskers and open jaw.
 c.beginPath();c.moveTo(303,145);c.bezierCurveTo(276,152,247,143,245,120);c.lineTo(219,110);c.lineTo(243,92);c.bezierCurveTo(270,75,314,90,326,111);c.lineTo(350,117);c.lineTo(328,137);c.closePath();c.fillStyle=gold;c.fill();c.strokeStyle='#955f22';c.lineWidth=3;c.stroke();
 path(8,p=>{p.moveTo(272,99);p.quadraticCurveTo(254,70,269,53);p.moveTo(292,96);p.quadraticCurveTo(310,66,306,51);p.moveTo(263,76);p.lineTo(248,66);p.moveTo(308,72);p.lineTo(323,62);});
 // Embroidered mane, brow, cheek, nostril and teeth give the face a defined silhouette.
 for(let i=0;i<9;i++){const x=286+i*4,y=94+Math.sin(i*.7)*6;path(4,p=>{p.moveTo(x,y+19);p.quadraticCurveTo(x+12,y-5,x+20,y-12);},i%2?'#b47827':'#ffe6a1');}
 path(5,p=>{p.moveTo(258,105);p.quadraticCurveTo(270,98,283,108);},'#704016');dot(271,114,8,'#5c2025');dot(269,112,3,'#fff9d6');dot(238,112,3,'#704016');
 path(3,p=>{p.moveTo(253,132);p.lineTo(251,141);p.lineTo(258,136);p.moveTo(262,132);p.lineTo(261,141);p.lineTo(267,135);},'#fff0bd');
 path(5,p=>{p.moveTo(245,129);p.quadraticCurveTo(209,136,181,112);p.moveTo(247,132);p.quadraticCurveTo(207,158,173,151);p.moveTo(283,143);p.quadraticCurveTo(281,167,263,173);});
 path(4,p=>{p.moveTo(244,127);p.lineTo(261,130);p.lineTo(254,137);},'#704322');
 // Four limbs, each with five curved claw strokes.
 for(const [x,y,dx,dy] of [[340,202,41,-27],[298,267,46,39],[246,243,-48,-28],[228,330,-38,42]]){
  const ex=x+dx,ey=y+dy;path(12,p=>{p.moveTo(x,y);p.quadraticCurveTo(x+dx*.3,y+dy*1.1,ex,ey);});
  for(let k=0;k<5;k++){const ang=Math.atan2(dy,dx)+(k-2)*.37;path(4,p=>{p.moveTo(ex,ey);p.quadraticCurveTo(ex+14*Math.cos(ang),ey+14*Math.sin(ang),ex+21*Math.cos(ang+.13),ey+21*Math.sin(ang+.13));});}
 }
 // Decorative clouds and pearl, kept within the circular embroidery.
 for(const [x,y] of [[126,166],[376,118],[379,327],[108,260],[302,394],[159,407]]){
  path(5,p=>{p.moveTo(x-24,y+9);p.bezierCurveTo(x-35,y-8,x-8,y-18,x-5,y-4);p.bezierCurveTo(x-4,y-24,x+24,y-22,x+20,y-4);p.bezierCurveTo(x+37,y-14,x+41,y+8,x+18,y+9);p.lineTo(x-24,y+9);});
 }
 dot(207,112,12,'#be3a2d');path(4,p=>p.arc(207,112,14,0,Math.PI*2));
 // Fine gold filament shading follows alternating stitch directions. Preserve the red silk and alpha.
 const pixels=c.getImageData(0,0,canvas.width,canvas.height),data=pixels.data,w=canvas.width,unit=w/512;
 for(let y=0;y<w;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4,r=data[i],g=data[i+1],b=data[i+2];if(data[i+3]<32||r<105||g<r*.55||b>g*.92)continue;const xx=x/unit,yy=y/unit,dir=(Math.floor(xx/13)+Math.floor(yy/17))%2?1:-1;const phase=(xx+dir*yy*.67)*Math.PI*2/2.5;const ridge=.76+.25*Math.pow(.5+.5*Math.cos(phase),2)+.14*Math.pow(.5+.5*Math.cos((yy-dir*xx*.22)*Math.PI*2/6.1),5);for(let k=0;k<3;k++)data[i+k]=Math.min(255,data[i+k]*ridge);}
 c.putImageData(pixels,0,0);
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=compact?1:4;return tex;
}

export function createRoyalItem(T,id,model,sample,compact=false){
 const root=new T.Group();root.name='Avatar · '+id;
 const mat=(color,metalness=0)=>new T.MeshStandardMaterial({color,metalness,roughness:.62,side:T.DoubleSide});
 const red=mat(0xa51b32),black=mat(0x211e24),gold=mat(0xd5aa55,.5),jade=mat(0x78a788);
 const add=(g,m,p=root)=>{const x=new T.Mesh(g,m);p.add(x);return x;};
 const ell=(p,m,x,y,z,sx,sy,sz)=>{const o=add(new T.SphereGeometry(1,compact?16:24,12),m,p);o.position.set(x,y,z);o.scale.set(sx,sy,sz);return o;};
 const n=compact?32:48;
 // Independent tailored rings; each row describes an elliptical cross section.
 function rings(rows,material,label,skinned=null){
  const pos=[],idx=[];for(const [y,rx,rz,cz] of rows)for(let j=0;j<=n;j++){const a=j/n*Math.PI*2;pos.push(rx*Math.sin(a),y,cz+rz*Math.cos(a));}
  for(let i=0;i<rows.length-1;i++)for(let j=0;j<n;j++){const a=i*(n+1)+j,b=a+n+1;idx.push(a,b,a+1,b,b+1,a+1);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
  let o;if(skinned){const {source,bone}=skinned,si=[],sw=[];for(let i=0;i<pos.length/3;i++){si.push(bone,0,0,0);sw.push(1,0,0,0);}g.setAttribute('skinIndex',new T.Uint16BufferAttribute(si,4));g.setAttribute('skinWeight',new T.Float32BufferAttribute(sw,4));o=new T.SkinnedMesh(g,material);o.position.copy(source.parent.position);o.quaternion.copy(source.parent.quaternion);o.scale.copy(source.parent.scale);o.bind(source.skeleton,source.bindMatrix);o.bindMode=source.bindMode;o.frustumCulled=false;root.add(o);}else{o=add(g,material);}
  o.name=label;return o;
 }
 if(id==='royal-fan'){
  const wrist=model.getObjectByName('L arm')?.getObjectByName('Wrist');if(!wrist)throw Error('Royal fan wrist unavailable');
  const fan=createRoyalFanMesh(T,{compact});root.add(fan.root);
  // Rest: folded blade points forward (+Z), slightly outward.
  const scale=2.3,contact=new T.Vector3(-.022,-.073,.041);
  const axis=new T.Vector3(-.10,.10,.99).normalize(),xAxis=new T.Vector3(0,0,1).cross(axis).normalize(),zAxis=xAxis.clone().cross(axis).normalize();
  const desired=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(xAxis,axis,zAxis));
  const neutral=new T.Quaternion().setFromEuler(new T.Euler(0,0,-22*Math.PI/180,'ZXY')).multiply(new T.Quaternion().setFromEuler(new T.Euler(-8*Math.PI/180,0,0)));
  fan.root.quaternion.copy(neutral.invert()).multiply(desired);fan.root.scale.setScalar(scale);
  root.position.copy(contact).sub(new T.Vector3(0,.032,0).multiplyScalar(scale).applyQuaternion(fan.root.quaternion));
  root.userData.nativeGripCenter=contact.toArray();root.userData.nativeGripAxis=new T.Vector3(0,1,0).applyQuaternion(fan.root.quaternion).toArray();root.userData.nativeGripRadius=.039;
  root.userData.bodySample=sample;root.userData.fan=fan;root.userData.state=createRoyalFanIdle();root.userData.lastOpen=-1;wrist.add(root);return root;
 }
 if(id==='royal-hat'){
  // V3: two stepped, rounded cloth crowns, without a projecting conical brim.
  const silk=new T.MeshPhysicalMaterial({color:0x18161c,roughness:.70,sheen:.25,sheenColor:new T.Color(0x77717d),side:T.DoubleSide});
  const binding=mat(0x302b33),thread=mat(0x08080b),bright=mat(0xffcf6a,.62);
  const baseY=1.83,rx=Math.abs(sample(baseY,Math.PI/2)[0])+.052,rz=Math.abs(sample(baseY,0)[2])+.052;
  const capRows=[[0,1,1],[.035,1.007,1.006],[.085,1.005,1.002],[.15,.984,.989],[.22,.94,.95],[.29,.86,.87],[.35,.74,.76],[.39,.61,.64],[.41,.44,.47],[.42,.22,.25],[.425,.001,.001]];
  rings(capRows.map(([dy,x,z])=>[baseY+dy,Math.max(rx*x,Math.abs(sample(Math.min(2.12,baseY+dy),Math.PI/2)[0])+.025),Math.max(rz*z,Math.abs(sample(Math.min(2.12,baseY+dy),0)[2])+.025),-.008]),silk,'Round lower silk crown');
  // Low-profile binding, following the crown edge instead of a brim.
  rings([[baseY-.019,rx*.998,rz*.998,-.008],[baseY+.007,rx*1.008,rz*1.008,-.008],[baseY+.046,rx*1.008,rz*1.008,-.008],[baseY+.052,rx,rz,-.008]],binding,'Rounded black hat binding');
  const crown=new T.Group();root.add(crown);
  ell(crown,silk,0,2.13,-.105,rx*.66,.26,rz*.70);
  // Rear upward wings: broad rounded blades with visible thickness, not cones.
  for(const side of [-1,1]){
   const wing=new T.Shape();wing.moveTo(-.075,-.095);wing.bezierCurveTo(-.145,.025,-.135,.19,-.045,.285);wing.quadraticCurveTo(.015,.342,.075,.268);wing.bezierCurveTo(.15,.17,.13,.035,.067,-.095);wing.closePath();
   const w=add(new T.ExtrudeGeometry(wing,{depth:.046,bevelEnabled:true,bevelSize:.013,bevelThickness:.012,bevelSegments:2,curveSegments:compact?12:20}),silk);
   w.name='Upright rear wing '+side;w.position.set(side*.245,2.20,-.33);w.rotation.z=-side*.18;w.rotation.y=side*.12;
   const seam=add(new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(-.04,-.055,.06),new T.Vector3(-.085,.10,.06),new T.Vector3(-.04,.24,.06)]),12,.005,5,false),binding,w);
  }
  // Fine center seam, and short gold braid only on the upper crown.
  const tube=(p,pts,r,m)=>add(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(v=>new T.Vector3(...v))),compact?12:20,r,6,false),m,p);
  tube(root,[[0,baseY+.05,rz*.999],[0,baseY+.15,rz*.99],[0,baseY+.27,rz*.89],[0,baseY+.37,rz*.69]],.005,thread);
  for(const side of [-1,1])for(let i=0;i<7;i++){
   const q=i/6,y=2.255+q*.105,z=-.105+rz*.70*Math.sqrt(Math.max(0,1-((y-2.13)/.26)**2));
   ell(root,bright,side*.025,y,z+.012,.020,.014,.012);
  }
  // Two separate curved gold side ornaments with traditional cloud scrolls.
  for(const side of [-1,1]){
   const plaque=new T.Group();root.add(plaque);plaque.position.set(side*rx*.79,2.02,rz*.50);plaque.rotation.y=side*.83;plaque.rotation.z=-side*.30;
   ell(plaque,gold,0,0,0,.118,.155,.025);ell(plaque,silk,0,0,.018,.100,.135,.020);
   const outer=[];for(let i=0;i<=24;i++){const a=i/24*Math.PI*2;outer.push([Math.sin(a)*.104,Math.cos(a)*.142,.037]);}tube(plaque,outer,.009,bright);
   for(const sign of [-1,1]){
    const pts=[];for(let i=0;i<=16;i++){const q=i/16,theta=q*Math.PI*2.15,r=.042*(1-q)+.005;pts.push([sign*(.040+Math.cos(theta)*r),sign*.035+Math.sin(theta)*r,.043]);}tube(plaque,pts,.009,gold);
   }
   ell(plaque,bright,0,0,.052,.030,.043,.016);
   for(const y of [-.098,.098])ell(plaque,bright,0,y,.042,.017,.021,.012);
  }
 }
 else if(id==='royal-robe'){
  // Separate render meshes, one existing purchased item: no receipt or slot migration.
  const upper=new T.Group();upper.name='Royal red upper with attached jade belt';root.add(upper);
  const trousers=new T.Group();trousers.name='Independent dark brown inner trousers';root.add(trousers);
  const skirt=new T.Group();skirt.name='Royal red outer skirt panels';root.add(skirt);
  const brown=mat(0x4b302c),brownShadow=mat(0x33221e),silk=new T.MeshPhysicalMaterial({color:0xa51b32,roughness:.56,sheen:.38,sheenColor:new T.Color(0xe98874),side:T.DoubleSide});
  const waist=.44,top=a=>.735-.145*Math.pow(Math.max(0,Math.cos(a)),6);
  const fit=(y,a,extra)=>{const p=sample(y,a);return [p[0]+Math.sin(a)*extra,y,p[2]+Math.cos(a)*extra];};
  function panel(parent,label,material,rows,cols,point){
   const pos=[],idx=[];
   for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++)pos.push(...point(i/rows,j/cols));
   for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){const a=i*(cols+1)+j,b=a+cols+1;idx.push(a,b,a+1,b,b+1,a+1);}
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();const mesh=add(g,material,parent);mesh.name=label;return mesh;
  }
  // Fitted red bodice stops below chin; no tall circular collar.
  panel(upper,'Tailored red upper',silk,16,n,(v,u)=>{const a=u*Math.PI*2;return fit(waist-.025+v*(top(a)-waist+.025),a,.050+.008*Math.sin(Math.PI*v));});
  const collar=new T.MeshStandardMaterial({color:0xffeee0,roughness:.8,side:T.DoubleSide});
  panel(upper,'Low ivory collar',collar,3,n,(v,u)=>{const a=u*Math.PI*2;return fit(top(a)-.031*v,a,.057);});
  // V12: purpose-built trousers. No cloned native paw/leg geometry.
  // A closed pelvis gusset joins the two trouser legs, including the underside.
  const hipRows=[[.085,0,0],[.096,.20,.19],[.125,.365,.32],[.18,.45,.405],[.24,.52,.47],[.32,.575,.53],[.40,.60,.55],[.435,.53,.49],[.45,0,0]];
  const hip= rings(hipRows.map(([y,x,z])=>[y,x,z,.01]),brown,'Closed tailored trouser pelvis and crotch');trousers.add(hip);
  const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
  for(const name of ['L leg skin','R leg skin']){
   const source=model.getObjectByName(name);if(!source?.isSkinnedMesh)continue;
   const knee=-source.skeleton.bones[1].position.y,ankle=knee-source.skeleton.bones[2].position.y;
   // Round, slightly baggy fabric; narrower gathered ankle, integrated cuff and closed lower surface.
   const profile=[[.025,.001,.001],[.0,.136,.134],[-.035,.183,.169],[-.085,.192,.177],[-.145,.185,.170],[-.20,.168,.155],[-.25,.149,.140],[-.282,.139,.133],[-.305,.133,.129],[-.316,.131,.127],[-.319,.001,.001]];
   const S=compact?24:36,R=profile.length,positions=[],skinIndex=[],skinWeight=[],indices=[],colors=[];
   const c1=new T.Color(0x50352c),c2=new T.Color(0x39251f);
   for(let i=0;i<R;i++){
    const [y,rx,rz]=profile[i];
    for(let j=0;j<=S;j++){
     const angle=j/S*Math.PI*2,fold=.012*Math.sin(angle*5+.25)*Math.sin(Math.PI*i/(R-1)),px=Math.sin(angle)*Math.max(.001,rx+fold),pz=.012+Math.cos(angle)*Math.max(.001,rz+fold);
     positions.push(px,y,pz);
     const depth=-y,k=ease((depth-knee+.085)/.17),w=ease((depth-ankle+.055)/.11);
     skinIndex.push(0,1,2,0);skinWeight.push(1-k,k*(1-w),k*w,0);
     const shade=i>=8?1:.15+.24*(1+Math.cos(angle*5))*.5;
     const color=c1.clone().lerp(c2,shade);colors.push(color.r,color.g,color.b);
     if(i<R-1&&j<S){const a=i*(S+1)+j,b=a+S+1;indices.push(a,a+1,b,a+1,b+1,b);}
    }
   }
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(skinIndex,4));geo.setAttribute('skinWeight',new T.Float32BufferAttribute(skinWeight,4));geo.setIndex(indices);geo.computeVertexNormals();geo.computeBoundingSphere();
   const cloth=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.9,side:T.DoubleSide});
   const leg=new T.SkinnedMesh(geo,cloth);leg.name='New tailored baggy trouser leg '+name;leg.position.copy(source.parent.position);leg.quaternion.copy(source.parent.quaternion);leg.scale.copy(source.parent.scale);leg.bind(source.skeleton,source.bindMatrix);leg.bindMode=source.bindMode;leg.frustumCulled=false;trousers.add(leg);
  }
  // Longer, restrained red outer robe. A narrow central slit shows brown fabric,
  // not empty air. Near-vertical drape avoids the previous flared umbrella shape.
  function skirtPoint(side,v,u){
   const slit=.13*Math.pow(1-v,1.4),a=side*(slit+u*(Math.PI-slit));
   const hem=.108+.025*Math.pow(Math.max(0,Math.cos(a)),4),y=hem+v*(waist+.015-hem);
   const pleat=.009*Math.sin(a*9)*Math.sin(Math.PI*v),waistX=Math.abs(sample(waist,Math.PI/2)[0])+.052,waistZ=Math.abs(sample(waist,0)[2])+.052;
   const fallX=waistX*(.86+.14*v)+.032*(1-v),fallZ=waistZ*(.86+.14*v)+.025*(1-v);
   const rx=Math.max(Math.abs(sample(y,Math.PI/2)[0])+.044,fallX)+pleat;
   const rz=Math.max(Math.abs(sample(y,0)[2])+.044,fallZ)+pleat;
   return [Math.sin(a)*rx,y,Math.cos(a)*rz];
  }
  // Brown inner facing behind the narrow front slit, joined visually to the closed pelvis.
  panel(trousers,'Inner brown front modesty facing',brown,12,12,(v,u)=>{
   const y=.105+v*.32,a=(u-.5)*.38,p=fit(y,a,.035);
   p[0]=Math.sin(a)*Math.max(.45,Math.abs(sample(y,Math.PI/2)[0])+.035);
   p[2]=Math.cos(a)*Math.max(.50,Math.abs(sample(y,0)[2])+.035);
   return p;
  });
  for(const side of [-1,1]){
   panel(skirt,'Flared outer robe panel '+side,silk,18,n/2,(v,u)=>skirtPoint(side,v,u));
   panel(skirt,'Tailored front seam '+side,red,18,2,(v,u)=>{const p=skirtPoint(side,v,u*.023);p[2]+=.008;return p;});
   panel(skirt,'Turned lower hem '+side,red,2,n/2,(v,u)=>{const p=skirtPoint(side,v*.065,u);p[0]*=1.008;p[2]*=1.008;return p;});
  }
  // Belt is a child of the upper, never a separate inventory item or purchase.
  const belt=new T.Group();belt.name='Integrated jade belt';upper.add(belt);
  // V7: one fitted black silk belt, two fine gold borders, individually mounted jade plaques.
  const beltSilk=new T.MeshPhysicalMaterial({color:0x201a20,roughness:.76,sheen:.30,sheenColor:new T.Color(0x64504a),side:T.DoubleSide});
  const beltGold=new T.MeshStandardMaterial({color:0xd9ae60,roughness:.39,metalness:.53});
  const jadeStone=new T.MeshPhysicalMaterial({color:0x6f9d73,roughness:.27,metalness:.05,clearcoat:.55,clearcoatRoughness:.24});
  const jadeLight=new T.MeshStandardMaterial({color:0xa9c6a0,roughness:.40,metalness:.06});
  const beltLo=waist-.038,beltHi=waist+.038,lift=.077;
  panel(belt,'Fitted black silk belt',beltSilk,8,n,(v,u)=>fit(beltLo+(beltHi-beltLo)*v,u*Math.PI*2,lift));
  for(const y of [beltLo+.003,beltHi-.006]){
   panel(belt,'Fine gold bound belt edge',beltGold,2,n,(v,u)=>fit(y+.003*v,u*Math.PI*2,lift+.004));
  }
  function roundedPlaque(w,h,d,r,bevel){
   const q=new T.Shape(),x=-w/2,y=-h/2;
   q.moveTo(x+r,y);q.lineTo(x+w-r,y);q.quadraticCurveTo(x+w,y,x+w,y+r);q.lineTo(x+w,y+h-r);q.quadraticCurveTo(x+w,y+h,x+w-r,y+h);q.lineTo(x+r,y+h);q.quadraticCurveTo(x,y+h,x,y+h-r);q.lineTo(x,y+r);q.quadraticCurveTo(x,y,x+r,y);
   return new T.ExtrudeGeometry(q,{depth:d,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:2,steps:1,curveSegments:4});
  }
  const frame=roundedPlaque(.126,.047,.008,.009,.003),stone=roundedPlaque(.102,.032,.009,.006,.002);
  const frontFrame=roundedPlaque(.176,.051,.009,.010,.003),frontStone=roundedPlaque(.148,.035,.011,.007,.002);
  const pinGeo=new T.SphereGeometry(.004,8,6);
  const count=14;
  for(let i=0;i<count;i++){
   const a=i/count*Math.PI*2,group=new T.Group();group.name=i===0?'Central rectangular jade buckle':'Individual gold-framed jade plaque '+i;
   const center=fit(waist,a,lift+.006),next=fit(waist,a+.002,lift+.006),prev=fit(waist,a-.002,lift+.006);
   const tangent=new T.Vector3(next[0]-prev[0],0,next[2]-prev[2]).normalize(),normal=tangent.clone().cross(new T.Vector3(0,1,0)).normalize();
   group.position.set(...center);group.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(tangent,new T.Vector3(0,1,0),normal));belt.add(group);
   const outer=add(i===0?frontFrame:frame,beltGold,group);outer.name='Rounded gold setting';
   const inset=add(i===0?frontStone:stone,jadeStone,group);inset.name='Raised polished jade';inset.position.z=.013;
   // A fine shallow relief on the front buckle; side plaques remain simple polished stone.
   if(i===0){
    const lines=[[-.044,0],[-.022,.008],[0,0],[.022,-.008],[.044,0]];
    const relief=new T.TubeGeometry(new T.CatmullRomCurve3(lines.map(([x,y])=>new T.Vector3(x,y,.026))),12,.002,5,false);
    add(relief,jadeLight,group).name='Carved jade cloud relief';
   }
   for(const x of [-1,1]){const pin=add(pinGeo,beltGold,group);pin.position.set(x*(i===0?.080:.057),0,.012);}
  }
  // Embroidery is a thin curved fabric overlay, not a metal disk.
  const dragonMap=royalDragonArtwork(T,compact),embroidery=new T.MeshStandardMaterial({map:dragonMap,bumpMap:dragonMap,bumpScale:compact?.0014:.0022,transparent:true,alphaTest:.06,depthWrite:true,roughness:.59,metalness:.20,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1});
  function badge(parent,label,material,point){
   const mesh=panel(parent,label,material,16,24,(v,u)=>point(u,v));const uv=[];for(let i=0;i<=16;i++)for(let j=0;j<=24;j++)uv.push(j/24,i/16);
   mesh.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));return mesh;
  }
  badge(upper,'Front golden dragon embroidery',embroidery,(u,v)=>fit(.480+.110*v,(u-.5)*.47,.067));
  badge(upper,'Back golden dragon embroidery',embroidery,(u,v)=>fit(.492+.213*v,Math.PI+(u-.5)*.64,.067));
  // Subtle gold edging on the red front seams.
  const stitchMat=mat(0xd6a34a,.20);
  for(const side of [-1,1])panel(skirt,'Fine gold front embroidery edge '+side,stitchMat,18,2,(v,u)=>{const p=skirtPoint(side,v,.018+u*.012);p[2]+=.011;return p;});
  // V5: continuous lined court sleeves, with shoulder/elbow/wrist skinning.
  const sleeves=new T.Group();sleeves.name='Wide lined royal sleeves';upper.add(sleeves);
  const lining=mat(0x621427),hemGold=mat(0xc39a4c,.36);
  const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
  for(const name of ['L arm skin','R arm skin']){
   const source=model.getObjectByName(name);if(!source?.isSkinnedMesh)continue;
   const side=name[0]==='L'?-1:1,elbow=-source.skeleton.bones[1].position.y,wrist=elbow-source.skeleton.bones[2].position.y;
   const length=wrist+.012,segments=compact?24:40,rows=compact?18:26;
   // The cuff ends at the wrist, leaving the native .112-long paw and fan grip exposed.
   const shape=[[0,.136,.132],[.12,.162,.150],[.32,.196,.177],[.55,.232,.207],[.78,.244,.216],[.92,.237,.209],[1,.220,.198]];
   const radius=t=>{let i=1;while(i<shape.length-1&&t>shape[i][0])i++;const a=shape[i-1],b=shape[i],q=smooth((t-a[0])/(b[0]-a[0]));return [a[1]+(b[1]-a[1])*q,a[2]+(b[2]-a[2])*q];};
   function point(t,angle,inside=false){
    const [rx,rz]=radius(t),fold=.012*Math.sin(angle*6+side*t*.8)*Math.sin(Math.PI*t),thickness=inside?.016:0;
    const sag=.045*smooth(t/.7),outer=.022*smooth(t/.5);
    return [side*outer+Math.sin(angle)*(rx+fold-thickness),-length*t,Math.cos(angle)*(rz+fold-thickness)-sag];
   }
   function sleeveMesh(label,material,range,mode){
    const pos=[],idx=[],si=[],sw=[],R=mode==='rim'?2:rows;
    for(let i=0;i<=R;i++)for(let j=0;j<=segments;j++){
     const q=i/R,t=range[0]+(range[1]-range[0])*q,angle=j/segments*Math.PI*2;
     let v=point(t,angle,mode==='lining');
     if(mode==='rim'){const outer=point(1,angle),inner=point(1,angle,true);v=outer.map((x,k)=>x+(inner[k]-x)*q);}
     if(mode==='trim'){v[0]+=Math.sin(angle)*.003;v[2]+=Math.cos(angle)*.003;}
     pos.push(...v);const depth=-v[1],e=smooth((depth-elbow+.085)/.17),w=smooth((depth-wrist+.06)/.12);si.push(0,1,2,0);sw.push(1-e,e*(1-w),e*w,0);
     if(i<R&&j<segments){const a=i*(segments+1)+j,b=a+segments+1;idx.push(a,b,a+1,b,b+1,a+1);}
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('skinIndex',new T.Uint16BufferAttribute(si,4));g.setAttribute('skinWeight',new T.Float32BufferAttribute(sw,4));g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();
    const o=new T.SkinnedMesh(g,material);o.name=label+' '+name;o.position.copy(source.parent.position);o.quaternion.copy(source.parent.quaternion);o.scale.copy(source.parent.scale);o.bind(source.skeleton,source.bindMatrix);o.bindMode=source.bindMode;o.frustumCulled=false;sleeves.add(o);
   }
   sleeveMesh('Continuous flared silk sleeve',silk,[0,1],'outer');
   sleeveMesh('Visible dark cuff lining',lining,[.67,1],'lining');
   sleeveMesh('Turned cuff edge',lining,[1,1],'rim');
   sleeveMesh('Fine cuff gold piping',hemGold,[.94,.966],'trim');
   // Shoulder medallion follows the exact sleeve surface and the same normalized skin weights.
   const pos=[],uv=[],idx=[],si=[],sw=[],R=12,C=16;
   for(let i=0;i<=R;i++)for(let j=0;j<=C;j++){
    const t=.08+.47*(i/R),angle=(j/C-.5)*1.42+side*.36,v=point(t,angle);
    v[0]+=Math.sin(angle)*.004;v[2]+=Math.cos(angle)*.004;pos.push(...v);uv.push(j/C,1-i/R);
    const d=-v[1],e=smooth((d-elbow+.085)/.17),w=smooth((d-wrist+.06)/.12);si.push(0,1,2,0);sw.push(1-e,e*(1-w),e*w,0);
    if(i<R&&j<C){const a=i*(C+1)+j,b=a+C+1;idx.push(a,b,a+1,b,b+1,a+1);}
   }
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('skinIndex',new T.Uint16BufferAttribute(si,4));g.setAttribute('skinWeight',new T.Float32BufferAttribute(sw,4));g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();
   const badgeMesh=new T.SkinnedMesh(g,embroidery);badgeMesh.name='Gold dragon shoulder embroidery '+name;badgeMesh.position.copy(source.parent.position);badgeMesh.quaternion.copy(source.parent.quaternion);badgeMesh.scale.copy(source.parent.scale);badgeMesh.bind(source.skeleton,source.bindMatrix);badgeMesh.bindMode=source.bindMode;badgeMesh.frustumCulled=false;sleeves.add(badgeMesh);
  }

 }else if(id==='royal-shoes'){
  // V8: independently sculpted traditional black footwear, not a tinted copy of the paw.
  // The outsole stays within 0.004 model units of the original foot's rest-space sole.
  const leather=new T.MeshPhysicalMaterial({color:0x242026,roughness:.55,clearcoat:.28,clearcoatRoughness:.48,side:T.DoubleSide});
  const soleMat=mat(0x100e13),edgeMat=mat(0x3d302c),lining=mat(0x302529),welt=mat(0xb38a48,.30);
  for(const name of ['L leg skin','R leg skin']){
   const source=model.getObjectByName(name);if(!source?.isSkinnedMesh)throw Error('Royal shoes require articulated feet');
   const ankleY=source.skeleton.bones[1].position.y+source.skeleton.bones[2].position.y;
   const pos=source.geometry.attributes.position;
   let minY=Infinity,maxWidth=0,maxFront=-Infinity,minBack=Infinity;
   for(let i=0;i<pos.count;i++)if(pos.getY(i)<=ankleY+.065){
    minY=Math.min(minY,pos.getY(i));maxWidth=Math.max(maxWidth,Math.abs(pos.getX(i)));maxFront=Math.max(maxFront,pos.getZ(i));minBack=Math.min(minBack,pos.getZ(i));
   }
   if(!Number.isFinite(minY)||maxWidth<=0)throw Error('Royal shoe fit unavailable');
   const bottom=minY-.004,y=ankleY;
   // The long forward toe, broad heel and separate sole use new elliptical profiles.
   const rx=Math.max(.165,maxWidth+.035),front=Math.max(.285,maxFront+.105),back=Math.min(-.128,minBack-.026);
   const rz=(front-back)/2,cz=(front+back)/2;
   const sk={source,bone:2},at=(dy,x,z,c=cz)=>[bottom+dy,rx*x,rz*z,c];
   rings([at(0,.001,.001),at(0,.92,.94),at(.004,1,1),at(.018,1,1),at(.025,.98,.98),at(.026,.001,.001)],soleMat,'Independent flattened outsole '+name,sk);
   rings([at(.017,.99,.99),at(.023,.99,.99),at(.027,.97,.97)],edgeMat,'Raised outsole edge '+name,sk);
   rings([at(.024,.96,.96),at(.040,.98,.98),at(.066,.96,.94,cz-.008),at(.091,.90,.83,cz-.020),at(.115,.81,.64,.025),[y+.044,Math.max(.137,maxWidth+.012),.139,.010],[y+.062,Math.max(.137,maxWidth+.012),.133,.008]],leather,'Sculpted leather toe box and heel '+name,sk);
   const cuffX=Math.max(.137,maxWidth+.012);
   rings([[y+.046,cuffX+.004,.143,.010],[y+.060,cuffX+.004,.139,.008],[y+.067,cuffX,.134,.008],[y+.067,cuffX-.013,.121,.008],[y+.048,cuffX-.013,.120,.008],[y+.034,cuffX-.014,.119,.008]],lining,'Open folded shoe collar and lining '+name,sk);
   rings([at(.025,.982,.982),at(.030,.982,.982)],welt,'Thin warm gold welt '+name,sk);
   // Narrow raised instep seam follows the designed toe box instead of floating over the paw.
   const rows=[[bottom+.042,rx*.98,rz*.98,cz],[bottom+.066,rx*.96,rz*.94,cz-.008],[bottom+.091,rx*.90,rz*.83,cz-.020],[bottom+.115,rx*.81,rz*.64,.025],[y+.044,cuffX,.139,.010]];
   const pts=[],idx=[],si=[],sw=[];
   for(let i=0;i<rows.length;i++){
    const [py,xr,zr,c]=rows[i];for(const u of [-.018,.018]){pts.push(xr*Math.sin(u),py,c+zr*Math.cos(u)+.0025);si.push(2,0,0,0);sw.push(1,0,0,0);}
    if(i<rows.length-1){const k=i*2;idx.push(k,k+2,k+1,k+1,k+2,k+3);}
   }
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setAttribute('skinIndex',new T.Uint16BufferAttribute(si,4));g.setAttribute('skinWeight',new T.Float32BufferAttribute(sw,4));g.setIndex(idx);g.computeVertexNormals();
   const seam=new T.SkinnedMesh(g,edgeMat);seam.name='Subtle stitched instep '+name;seam.position.copy(source.parent.position);seam.quaternion.copy(source.parent.quaternion);seam.scale.copy(source.parent.scale);seam.bind(source.skeleton,source.bindMatrix);seam.bindMode=source.bindMode;seam.frustumCulled=false;root.add(seam);
  }
 }
 else throw Error('Unknown royal item');
 model.add(root);return root;
}
// V10: solve the short native two-bone arms, then aim the actual fan plane.
// All pose goals use the avatar's +Z front, independent of camera and world yaw.
export function royalFanPoseTargets(p){
 const tap=p.phase==='lower'?1:p.opposite,prep=p.prep??0,strike=p.strike??0,rebound=p.rebound??0;
 const mix=(a,b,t)=>a+(b-a)*t,blend=(a,b,t)=>a.map((x,i)=>mix(x,b[i],t));
 const rest=[-.12,-.245,.19];
 // V21: a real face-fanning gesture. +Z is forward, +Y is up.
 // Keep the fan upright in front of the chest, with its hinge below the leaf.
 // The paw follows a short fore/aft arc; the wrist rocks the broad blade
 // around the nearly horizontal chord, rather than swiping across the face.
 const tilt=10*Math.PI/180,rim=[Math.cos(tilt),-Math.sin(tilt),0];
 const stroke=[-.025,.016,-.045];
 const wave=Math.max(0,Math.min(1,p.wave??0));
 const fan=[-.12,-.115,.435].map((x,i)=>x+wave*stroke[i]);
 // The outer return tips the blade away from the head; the inward stroke
 // brings the blade upright. Positive Z tilt keeps the upper edge clear.
 const theta=(49-20*wave)*Math.PI/180;
 const rockingAxis=[Math.sin(tilt)*Math.cos(theta),Math.cos(tilt)*Math.cos(theta),Math.sin(theta)];
 const ready=[-.10,.005,.37],hit=[-.06,-.195+rebound,.38];
 const left=blend(blend(fan,ready,prep),hit,strike);
 return {tap,prep,strike,rest,left,right:[-.175,-.195,.28],
  // Rotate around the diagonal rim during each sweep; keep that rim angle fixed.
  axis:rockingAxis,rim,stroke,
  restAxis:[-.10,.10,.99],
  leftRoot:[-.055,-.008,.18-.025*strike],rightRoot:[-.075,-.008,.14+.03*strike]};
}
const royalShoulderRest=new WeakMap();
function applyRoyalShoulder(T,arm,shift,amount){
 const shoulder=arm?.getObjectByName('Shoulder');if(!shoulder)return;
 let rest=royalShoulderRest.get(shoulder);
 if(!rest){rest=shoulder.position.clone();royalShoulderRest.set(shoulder,rest);}
 // Translate the actual shoulder BONE, not only the detached arm group:
 // native skin and skinned sleeves receive the identical deformation.
 shoulder.position.copy(rest).addScaledVector(new T.Vector3(...shift),amount);
}
export function resetRoyalShoulders(model){
 for(const name of ['L arm','R arm']){
  const s=model?.getObjectByName(name)?.getObjectByName('Shoulder'),rest=s&&royalShoulderRest.get(s);
  if(rest)s.position.copy(rest);
 }
}
export function solveRoyalArmTriangle(l1,l2,dx,dy,dz,px,py,pz){
 const length=Math.hypot(dx,dy,dz)||1e-6,dir=[dx/length,dy/length,dz/length];
 const d=Math.max(Math.abs(l1-l2)+.002,Math.min(l1+l2-.002,length));
 const along=(l1*l1-l2*l2+d*d)/(2*d),height=Math.sqrt(Math.max(0,l1*l1-along*along));
 const dot=dir[0]*px+dir[1]*py+dir[2]*pz;let pole=[px-dir[0]*dot,py-dir[1]*dot,pz-dir[2]*dot],n=Math.hypot(...pole);
 if(n<1e-7){pole=[-dir[1],dir[0],0];n=Math.hypot(...pole);if(n<1e-7){pole=[1,0,0];n=1;}}
 return {elbow:dir.map((x,k)=>x*along+pole[k]/n*height),wrist:dir.map(x=>x*d),bend:Math.acos(Math.max(-1,Math.min(1,(d*d-l1*l1-l2*l2)/(2*l1*l2))))};
}
function solveRoyalArm(T,arm,offset,blend,side){
 const shoulder=arm?.getObjectByName('Shoulder'),elbow=arm?.getObjectByName('Elbow'),wrist=arm?.getObjectByName('Wrist');if(!shoulder||!elbow||!wrist)return null;
 const down=new T.Vector3(0,-1,0),base=shoulder.quaternion.clone(),baseElbow=elbow.quaternion.clone();
 const l1=elbow.position.length(),l2=wrist.position.length();
 const tri=solveRoyalArmTriangle(l1,l2,...offset,side*.8,-.40,.10);
 const upper=new T.Vector3(...tri.elbow).normalize(),lower=new T.Vector3(...tri.wrist).sub(new T.Vector3(...tri.elbow)).normalize();
 // Preserve a stable bend plane instead of independent Euler twists.
 const bendNormal=upper.clone().cross(lower).normalize();
 const xAxis=bendNormal.clone().negate(),yAxis=upper.clone().negate(),zAxis=xAxis.clone().cross(yAxis).normalize();
 const shoulderGoal=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(xAxis,yAxis,zAxis));
 const localLower=lower.applyQuaternion(shoulderGoal.clone().invert());
 const elbowGoal=new T.Quaternion().setFromUnitVectors(down,localLower);
 shoulder.quaternion.copy(base).slerp(shoulderGoal,blend);elbow.quaternion.copy(baseElbow).slerp(elbowGoal,blend);
 return wrist;
}
function aimRoyalFan(T,root,model,wrist,axis,normal,edgeAngle,blend){
 axis.normalize();normal.addScaledVector(axis,-normal.dot(axis)).normalize();
 if(normal.lengthSq()<.001)normal.set(0,0,-1).addScaledVector(axis,axis.z).normalize();
 const side=axis.clone().cross(normal).normalize(),c=Math.cos(edgeAngle),s=Math.sin(edgeAngle);
 // Rotate the actual fan plane so its outer guard, not the center, meets the other paw.
 const x=side.clone().multiplyScalar(c).addScaledVector(axis,s),y=axis.clone().multiplyScalar(c).addScaledVector(side,-s),z=x.clone().cross(y).normalize();
 const desired=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
 model.updateWorldMatrix(true,true);
 const parent=wrist.parent.getWorldQuaternion(new T.Quaternion()).invert(),world=model.getWorldQuaternion(new T.Quaternion());
 const fanLocal=root.quaternion.clone().multiply(root.userData.fan.root.quaternion);
 const localParent=parent.multiply(world),inverseFan=fanLocal.invert();
 const goal=localParent.clone().multiply(desired).multiply(inverseFan);
 // Double-sided fan can be rolled 180 degrees about its shaft without changing the blade direction.
 // Choose the less twisted anatomical wrist and retain it through the stroke.
 const flip=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),Math.PI);
 const alternate=localParent.clone().multiply(desired.clone().multiply(flip)).multiply(inverseFan);
 const natural=wrist.quaternion;
 const useAlt=natural.angleTo(alternate)+.12<natural.angleTo(goal);
 wrist.quaternion.slerp(useAlt?alternate:goal,blend);
}
// Use the current avatar surface, not a wrist-only distance. The per-height
// padded ellipse also reserves space for the fitted robe and jade belt.
// Each fan sector is bounded by a conservative transformed box; checking
// the boxes covers the interior of the silk, the ribs and the outer rim.
const fanClearanceProfiles=new WeakMap();
function clearanceProfile(root,model){
 const body=model.getObjectByName('Sculpted seamless head and body'),key=body?.geometry;
 const sample=root.userData.bodySample;
 if(typeof sample!=='function')return null;
 const robe=!!model.getObjectByName('Avatar · royal-robe')?.visible;
 const prior=fanClearanceProfiles.get(root);
 if(prior&&prior.key===key&&prior.robe===robe)return prior.bands;
 const bands=[],dy=.05;
 for(let i=0;i<45;i++){
  const lo=i*dy,hi=lo+dy;
  let rx=0,rz=0;
  for(const h of [lo-.025,lo,lo+.025,hi,hi+.025]){
   if(h<.105||h>2.12)continue;
   rx=Math.max(rx,Math.abs(sample(h,Math.PI/2)[0]));
   rz=Math.max(rz,Math.abs(sample(h,0)[2]));
  }
  const dress=robe&&lo<.76;
  if(dress){rx=Math.max(rx,.59);rz=Math.max(rz,.57);}
  if(rx||rz)bands.push({lo,hi,rx:rx*1.04+(dress?.13:.065),rz:rz*1.04+(dress?.13:.065)});
 }
 fanClearanceProfiles.set(root,{key,robe,bands});return bands;
}
function boxIntersectsBody(box,bands){
 const x=Math.max(0,box.min.x,-box.max.x),z=Math.max(0,box.min.z,-box.max.z);
 for(const b of bands){
  if(box.max.y<b.lo||box.min.y>b.hi)continue;
  if((x/b.rx)**2+(z/b.rz)**2<=1)return true;
 }
 return false;
}
export function royalFanIntersectsBody(T,root,model,open){
 const bands=clearanceProfile(root,model);if(!bands)return true;
 model.updateWorldMatrix(true,true);
 const m=new T.Matrix4().copy(model.matrixWorld).invert().multiply(root.userData.fan.root.matrixWorld);
 const box=new T.Box3(),v=new T.Vector3();
 const check=(x0,x1,y0,y1,z0,z1)=>{
  box.makeEmpty();
  for(const x of [x0,x1])for(const y of [y0,y1])for(const z of [z0,z1])box.expandByPoint(v.set(x,y,z).applyMatrix4(m));
  return boxIntersectsBody(box,bands);
 };
 // Hinge, exposed grip, folded shell, and gold trim.
 if(check(-.038,.038,-.025,.10,-.036,.036))return true;
 if(open<.07&&check(-.038,.038,.09,.405,-.036,.036))return true;
 const spread=Math.max(.012,Math.min(1,open))*2.57610597594363;
 for(let j=0;j<12;j++){
  const a0=(j/12-.5)*spread,a1=((j+1)/12-.5)*spread;
  for(let k=0;k<6;k++){
   const r0=.095+k*(.305/6),r1=r0+.305/6;
   const xx=[Math.sin(a0)*r0,Math.sin(a0)*r1,Math.sin(a1)*r0,Math.sin(a1)*r1];
   const yy=[Math.cos(a0)*r0,Math.cos(a0)*r1,Math.cos(a1)*r0,Math.cos(a1)*r1];
   if(a0<=0&&a1>=0)yy.push(r1);
   if(check(Math.min(...xx)-.012,Math.max(...xx)+.012,Math.min(...yy)-.008,Math.max(...yy)+.008,-.036,.036))return true;
  }
 }
 return false;
}
function clearRoyalFanPose(T,root,model,left,lw,pose,open,blend){
 if(!royalFanIntersectsBody(T,root,model,open))return 0;
 const shoulder=left.getObjectByName('Shoulder'),elbow=left.getObjectByName('Elbow');
 const initial=[shoulder.position.clone(),shoulder.quaternion.clone(),elbow.quaternion.clone(),lw.quaternion.clone()];
 // Re-solve the arm, with the actual hand grip intact, before changing the
 // blade angle. Prefer the nearest safe outward diagonal rather than moving
 // only the accessory or increasing shoulder displacement without a limit.
 const candidates=[
  {goal:[-.20,-.14,.34],axis:[-.55,.58,.60],shift:[-.065,-.008,.16]},
  {goal:[-.29,-.17,.22],axis:[-.82,.37,.44],shift:[-.085,-.008,.13]},
  {goal:[-.36,-.12,.08],axis:[-.96,.12,.25],shift:[-.10,-.008,.08]},
  {goal:[-.35,-.20,.04],axis:[-.98,.02,.18],shift:[-.14,-.015,.08]},
  {goal:[-.37,-.085,.08],axis:[-.985,.03,.17],shift:[-.18,-.015,.08]},
  {goal:[-.38,-.045,.06],axis:[-.99,.015,.14],shift:[-.20,-.02,.08]}
 ];
 for(let i=0;i<candidates.length;i++){
  const c=candidates[i];
  shoulder.position.copy(initial[0]);shoulder.quaternion.copy(initial[1]);elbow.quaternion.copy(initial[2]);lw.quaternion.copy(initial[3]);
  applyRoyalShoulder(T,left,c.shift,1);
  // Preserve four wrist rocks even in the outward-clearance path.
  const swing=pose.left[2]-.435;
  const goal=c.goal.map((v,j)=>v+(j===2?Math.max(-.045,Math.min(0,swing))*.45:0));
  solveRoyalArm(T,left,goal,1,-1);
  const axis=new T.Vector3(...c.axis);axis.z+=Math.max(-.045,Math.min(0,swing))*1.5;axis.normalize();
  const rim=new T.Vector3(0,axis.z,-axis.y).normalize();
  aimRoyalFan(T,root,model,lw,axis,rim.cross(axis).normalize(),0,1);
  if(!royalFanIntersectsBody(T,root,model,open))return i+1;
 }
 // A failed open pose is not accepted. Re-use the outward folded pose
 // instead of letting a large open leaf pass through the face.
 root.userData.fan.setOpen(0);root.userData.lastOpen=0;
 const foldedSafe=!royalFanIntersectsBody(T,root,model,0);
 return foldedSafe?99:100;
}
export function stepRoyalItem(T,root,dt,eligible,model){
 if(!root){resetRoyalShoulders(model);return false;}
 const p=stepRoyalFanIdle(root.userData.state,dt,{equipped:root.visible,stationary:eligible,blocked:!eligible});
 if(root.userData.lastOpen!==p.open){root.userData.fan.setOpen(p.open);root.userData.lastOpen=p.open;}
 if(!root.visible||!eligible){resetRoyalShoulders(model);if(root.visible)root.userData.fan.stepTassel(dt);return false;}
 const left=model.getObjectByName('L arm'),right=model.getObjectByName('R arm');
 const pose=royalFanPoseTargets(p),blend=p.active?p.raise:0;
 applyRoyalShoulder(T,left,pose.leftRoot,blend);applyRoyalShoulder(T,right,pose.rightRoot,blend*pose.tap);
 const leftGoal=pose.rest.map((x,i)=>x+(pose.left[i]-x)*blend);
 const lw=solveRoyalArm(T,left,leftGoal,.82+.18*blend,-1);
 const rw=solveRoyalArm(T,right,pose.right,blend*pose.tap,1);
 if(!lw||!rw){resetRoyalShoulders(model);return false;}
 const localPoint=(bone,point)=>model.worldToLocal(bone.localToWorld(point));
 const grip=()=>localPoint(lw,new T.Vector3(...root.userData.nativeGripCenter));
 const palm=()=>localPoint(rw,new T.Vector3(0,-.075,.04));
 model.updateWorldMatrix(true,true);
 const axis=new T.Vector3(...pose.restAxis).lerp(new T.Vector3(...pose.axis),blend).normalize();
 // V21: nearly horizontal chord, with the shaft up and the blade
 // rocking in depth. Keep the existing opposite-paw closing motion.
 const rim=new T.Vector3(...pose.rim).normalize();
 const diagonalAxis=new T.Vector3(...pose.axis);
 diagonalAxis.addScaledVector(rim,-diagonalAxis.dot(rim)).normalize();
 const diagonalNormal=rim.clone().cross(diagonalAxis).normalize();
 // aimRoyalFan constructs X = Y cross normal. Opposite normal signs are
 // equivalent on the two-sided fan; match the resting face for continuity.
 const restNormal=new T.Vector3(.08,.49,-.87).normalize();
 if(diagonalNormal.dot(restNormal)<0)diagonalNormal.negate();
 axis.copy(new T.Vector3(...pose.restAxis).lerp(diagonalAxis,blend)).normalize();
 const normal=restNormal.lerp(diagonalNormal,blend).normalize();
 const tap=pose.strike*blend;
 if(tap>.001){
  const hit=palm().sub(grip());
  if(hit.lengthSq()>.001){
   axis.lerp(hit.normalize(),tap).normalize();
   normal.lerp(new T.Vector3(0,.65,-.76).normalize(),tap).normalize();
  }
 }
 const edgeAngle=1.288052987971815*p.open*tap;
 aimRoyalFan(T,root,model,lw,axis,normal,edgeAngle,1);
 model.updateMatrixWorld(true);
 if(tap>.95){
  const direction=palm().sub(grip()).normalize();
  aimRoyalFan(T,root,model,lw,direction,new T.Vector3(0,.65,-.76),edgeAngle,1);
  model.updateMatrixWorld(true);
 }
 const correction=clearRoyalFanPose(T,root,model,left,lw,pose,p.open,blend);
 root.userData.royalFanClearance={phase:p.phase,stroke:p.stroke,correction,open:root.userData.lastOpen,residual:royalFanIntersectsBody(T,root,model,root.userData.lastOpen)};
 root.userData.fan.stepTassel(dt);
 return p.active;
}
