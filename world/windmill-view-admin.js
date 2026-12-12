// Stage 4 · terrain-following summit promenade, seated panorama, open timber fence and wildlife.
export function summitViewLayout(heightAt){
 const cx=-57,cz=-57,point=(r,a)=>({x:cx+Math.sin(a)*r,z:cz+Math.cos(a)*r});
 const benches=[{id:'hill-view-southeast',a:Math.PI/4},{id:'hill-view-east',a:Math.PI*100/180}].map(({id,a})=>{const p=point(12.35,a),front=point(14,a);return {...p,id,yaw:a,front,seatY:.87,seatHalf:2.175,seatSlots:[-1.8,-.9,0,.9,1.8],y:heightAt(p.x,p.z)};});
 const fence=[];const start=Math.PI*27/180,end=Math.PI*146/180,segments=22;
 for(let i=0;i<=segments;i++){const p=point(15.65,start+(end-start)*i/segments);fence.push({...p,y:heightAt(p.x,p.z)});}
 return {cx,cz,benches,fence,terrace:{inner:4.55,outer:15.9,start:-Math.PI/15,end:Math.PI*150/180}};
}
export function butterflyFlight(f,t,heightAt){
 const a=t*f.speed+f.phase,rx=f.rx,rz=f.rz,x=f.x+rx*Math.cos(a)+.38*Math.sin(a*2.1+f.phase),z=f.z+rz*Math.sin(a)+.28*Math.cos(a*1.7);
 const dx=-rx*Math.sin(a)+.798*Math.cos(a*2.1+f.phase),dz=rz*Math.cos(a)-.476*Math.sin(a*1.7);
 return {x,z,y:heightAt(x,z)+1.02+.32*(.5+.5*Math.sin(a*2.4+f.phase)),yaw:Math.atan2(dx,dz),flap:.25+1.0*Math.sin(t*13+f.phase)};
}
export function buildSummitView(T,{heightAt,flowers,compact=false}){
 const root=new T.Group(),layout=summitViewLayout(heightAt),obstacles=[],benchTargets=[],dummy=new T.Object3D();
 root.name='Windmill summit · panorama and wildlife';
 const std=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.85,...extra});
 let seed=27121;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const canvas=document.createElement('canvas');canvas.width=compact?128:256;canvas.height=compact?256:512;
 const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;ctx.fillStyle='#be9062';ctx.fillRect(0,0,w,h);
 for(let i=0;i<180;i++){const x=rand()*w,y=rand()*h;ctx.strokeStyle=i%3===0?'rgba(255,231,184,.23)':'rgba(83,50,26,.16)';ctx.lineWidth=.5+rand()*1.1;ctx.beginPath();ctx.moveTo(x,y);ctx.bezierCurveTo(x+4,y+h*.09,x-3,y+h*.17,x+2,y+h*.3);ctx.stroke();}
 for(let i=0;i<5;i++){const x=rand()*w,y=rand()*h;for(let j=1;j<4;j++){ctx.strokeStyle='rgba(98,59,32,.13)';ctx.beginPath();ctx.ellipse(x,y,2+j*2,5+j*4,.12,0,Math.PI*2);ctx.stroke();}}
 const woodMap=new T.CanvasTexture(canvas);woodMap.colorSpace=T.SRGBColorSpace;woodMap.anisotropy=compact?2:4;
 const wood=std(0xd6b38a,{map:woodMap}),dark=std(0x815735,{map:woodMap}),endWood=std(0xc09462),iron=std(0x534b3f,{metalness:.35}),stone=std(0xd5c5a6),border=std(0xb7a17d);
 const box=new T.BoxGeometry(1,1,1),rounded=new T.BoxGeometry(1,1,1,compact?4:6,compact?4:6,compact?4:6);
 const rp=rounded.attributes.position,r=.12;
 for(let i=0;i<rp.count;i++){const x=rp.getX(i),y=rp.getY(i),z=rp.getZ(i),a=Math.max(-.5+r,Math.min(.5-r,x)),b=Math.max(-.5+r,Math.min(.5-r,y)),c=Math.max(-.5+r,Math.min(.5-r,z)),len=Math.hypot(x-a,y-b,z-c)||1;rp.setXYZ(i,a+(x-a)*r/len,b+(y-b)*r/len,c+(z-c)*r/len);}
 rounded.computeVertexNormals();
 const cylinder=new T.CylinderGeometry(1,1,1,compact?8:12),sphere=new T.SphereGeometry(1,compact?8:12,8);
 function mesh(g,m,x,y,z,sx,sy,sz,parent=root){const o=new T.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
 function batch(g,m,parts,parent=root){if(!parts.length)return;const b=new T.InstancedMesh(g,m,parts.length);b.castShadow=true;b.receiveShadow=true;parts.forEach(([x,y,z,sx,sy,sz,rx=0,ry=0,rz=0],i)=>{dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.rotation.set(rx,ry,rz);dummy.updateMatrix();b.setMatrixAt(i,dummy.matrix);});b.instanceMatrix.needsUpdate=true;b.computeBoundingSphere();parent.add(b);return b;}
 // Flush paving against the same heightfield. No extra elevation or new physics platform.
 function paving(inner,outer,start,end,offset,material){
  const pos=[],idx=[],n=80,radial=8;
  for(let i=0;i<=n;i++){const a=start+(end-start)*i/n;for(let j=0;j<=radial;j++){const r=inner+(outer-inner)*j/radial,x=layout.cx+Math.sin(a)*r,z=layout.cz+Math.cos(a)*r;pos.push(x,heightAt(x,z)+offset,z);}}
  for(let i=0;i<n;i++)for(let j=0;j<radial;j++){const a=i*(radial+1)+j,b=a+radial+1;idx.push(a,a+1,b,a+1,b+1,b);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();const m=new T.Mesh(g,material);m.receiveShadow=true;root.add(m);
 }
 const v=layout.terrace;paving(v.inner,v.outer,v.start,v.end,.026,border);paving(v.inner+.12,v.outer-.12,v.start,v.end,.033,stone);
 // Rounded, textured hardwood benches with independent interaction hitboxes.
 for(const b of layout.benches){
  const group=new T.Group();group.name='Summit bench '+b.id;group.position.set(b.x,b.y,b.z);group.rotation.y=b.yaw;group.scale.x=1.5;root.add(group);
  const planks=[],supports=[],bolts=[];
  for(let i=0;i<5;i++)planks.push([0,.80,-.40+i*.20,3.2,.14,.186]);
  for(let i=0;i<3;i++)planks.push([0,1.14+i*.22,-.53-(i*.025),3.2,.19,.13,-.11]);
  for(const x of [-1.27,1.27]){
   for(const z of [-.31,.31])supports.push([x,.36,z,.17,.72,.18]);
   supports.push([x,1.05,-.55,.15,1.25,.17,-.10],[x,.67,0,.18,.14,1.02],[x,1.05,.05,.15,.12,.83],[x,.94,.40,.13,.25,.14]);
   for(const y of [1.14,1.36,1.58])bolts.push([x,y,-.445,.065,.065,.034]);
  }
  supports.push([0,.49,0,2.6,.13,.18]);
  batch(rounded,wood,planks,group);batch(rounded,dark,supports,group);batch(sphere,iron,bolts,group);
  const pick=mesh(box,new T.MeshBasicMaterial({visible:false}),0,.91,0,3.45,1.85,1.38,group);pick.castShadow=false;pick.receiveShadow=false;pick.userData.benchId=b.id;benchTargets.push(pick);
  for(const d of [-1.9,-.95,0,.95,1.9]){const x=b.x+Math.cos(b.yaw)*d,z=b.z-Math.sin(b.yaw)*d;obstacles.push({x,z,r:.69,h:1.68,benchId:b.id,cameraSpheres:[{x,y:b.y+.76,z,r:.72},{x,y:b.y+1.36,z,r:.48}]});}
 }
 // Open-ended, two-rail curved fence. Keep the approach path and bench fronts unobstructed.
 const posts=[],caps=[],rails=[];
 for(const p of layout.fence){posts.push([p.x,p.y+.61,p.z,.22,1.22,.22]);caps.push([p.x,p.y+1.24,p.z,.29,.12,.29]);}
 for(let i=1;i<layout.fence.length;i++){
  const a=layout.fence[i-1],b=layout.fence[i],dx=b.x-a.x,dz=b.z-a.z,dy=b.y-a.y,d=Math.hypot(dx,dz),yaw=Math.atan2(dx,dz);
  for(const h of [.43,.95])rails.push([(a.x+b.x)/2,(a.y+b.y)/2+h,(a.z+b.z)/2,.14,.15,Math.hypot(d,dy)+.10,-Math.atan2(dy,d),yaw]);
  const n=Math.ceil(d/.42);
  for(let j=0;j<=n;j++){if(i>1&&j===0)continue;const t=j/n,x=a.x+dx*t,z=a.z+dz*t,y=heightAt(x,z);obstacles.push({x,z,r:.23,h:1.30,vaultable:true,cameraSpheres:[{x,y:y+.46,z,r:.28},{x,y:y+.98,z,r:.28}]});}
 }
 batch(rounded,dark,posts);batch(rounded,endWood,caps);batch(rounded,wood,rails);
 // Butterfly flight centers sampled deterministically from the existing flower rows.
 const candidates=flowers.filter(f=>Math.hypot(f.x+57,f.z+57)>20&&Math.hypot(f.x+57,f.z+57)<47);
 const flies=[],n=compact?10:18,colors=[0xffad58,0xf7d96c,0xef91bc,0xd4b0f0,0x9fd5ef];
 for(let i=0;i<n&&candidates.length;i++){const start=Math.floor((i+.45)*candidates.length/n),f=candidates[Math.min(candidates.length-1,start)];flies.push({x:f.x,z:f.z,rx:.65+rand()*1.35,rz:.50+rand()*1.1,phase:rand()*Math.PI*2,speed:.65+rand()*.48,scale:.82+rand()*.52,color:colors[i%colors.length]});}
 // Curved wing outline, shaded inner patches and a dark edge. Each side uses a positive-scale mesh.
 function wing(sign){
  const outline=[[0,0],[.12,-.26],[.32,-.36],[.49,-.30],[.53,-.16],[.41,-.03],[.42,.12],[.32,.28],[.16,.30],[.06,.16]];
  const vertices=[],rgb=[],idx=[];
  function v(x,y,z,c){vertices.push(x,y,z);rgb.push(...c);}
  v(sign*.13,.018,-.01,[.98,.86,.68]);
  for(const [x,z] of outline)v(sign*(.13+(x-.13)*.77),.045*Math.sin(x*4),z*.77,[1,.91,.80]);
  for(const [x,z] of outline)v(sign*x,.015*Math.sin(x*4),z,[.28,.19,.14]);
  const k=outline.length;for(let i=0;i<k;i++){const a=1+i,b=1+(i+1)%k,c=1+k+i,d=1+k+(i+1)%k;idx.push(0,a,b,a,c,b,b,c,d);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setIndex(idx);g.computeVertexNormals();return g;
 }
 const wildlife=new T.Group();wildlife.name='Instanced butterflies and floating pollen';root.add(wildlife);
 const wingMat=std(0xffffff,{vertexColors:true,side:T.DoubleSide}),bodyMat=std(0x493429);
 const left=new T.InstancedMesh(wing(-1),wingMat,flies.length),right=new T.InstancedMesh(wing(1),wingMat,flies.length),body=new T.InstancedMesh(sphere,bodyMat,flies.length);
 for(const m of [left,right,body]){m.castShadow=false;m.receiveShadow=false;m.frustumCulled=false;wildlife.add(m);if(T.DynamicDrawUsage!==undefined)m.instanceMatrix.setUsage(T.DynamicDrawUsage);}
 const pose=new T.Object3D(),local=new T.Object3D(),matrix=new T.Matrix4();
 for(let i=0;i<flies.length;i++){const c=new T.Color(flies[i].color);left.setColorAt(i,c);right.setColorAt(i,c);}if(left.instanceColor)left.instanceColor.needsUpdate=true;if(right.instanceColor)right.instanceColor.needsUpdate=true;
 const pollenN=compact?14:26,pollen=new T.InstancedMesh(sphere,new T.MeshBasicMaterial({color:0xffe9aa,transparent:true,opacity:.48,depthWrite:false}),pollenN);pollen.frustumCulled=false;wildlife.add(pollen);if(T.DynamicDrawUsage!==undefined)pollen.instanceMatrix.setUsage(T.DynamicDrawUsage);
 const motes=Array.from({length:pollenN},(_,i)=>{const f=candidates[(i*137+19)%Math.max(1,candidates.length)]??{x:-57,z:-37};return {x:f.x,z:f.z,phase:rand()*Math.PI*2};});
 let last=-Infinity;
 function update(camera,t){
  const d=Math.hypot(camera.position.x-layout.cx,camera.position.z-layout.cz);
  const wasVisible=wildlife.visible;
  wildlife.visible=d<(compact?64:85)&&(camera.userData?.withEffectVisible?.(layout.cx,18,layout.cz,58)??true);if(!wildlife.visible){last=-Infinity;return;}
  if(wasVisible&&t>=last&&t-last<(compact?1/24:1/40))return;last=t;
  for(let i=0;i<flies.length;i++){const f=flies[i],p=butterflyFlight(f,t,heightAt);pose.position.set(p.x,p.y,p.z);pose.rotation.set(0,p.yaw,0);pose.scale.setScalar(f.scale);pose.updateMatrix();
   for(const [m,s] of [[left,-1],[right,1]]){local.position.set(0,0,0);local.rotation.set(0,0,s*p.flap);local.scale.setScalar(1);local.updateMatrix();matrix.multiplyMatrices(pose.matrix,local.matrix);m.setMatrixAt(i,matrix);}
   local.position.set(0,.012,0);local.rotation.set(0,0,0);local.scale.set(.045,.055,.22);local.updateMatrix();matrix.multiplyMatrices(pose.matrix,local.matrix);body.setMatrixAt(i,matrix);
  }
  for(const m of [left,right,body])m.instanceMatrix.needsUpdate=true;
  for(let i=0;i<motes.length;i++){const p=motes[i],a=t*.46+p.phase,x=p.x+.60*Math.sin(a),z=p.z+.45*Math.cos(a);dummy.position.set(x,heightAt(x,z)+.8+.42*Math.sin(a*1.7),z);dummy.rotation.set(0,0,0);dummy.scale.setScalar(.023+.012*(.5+.5*Math.sin(a*2)));dummy.updateMatrix();pollen.setMatrixAt(i,dummy.matrix);}pollen.instanceMatrix.needsUpdate=true;
 }
 function clearGrass(x,z){const dx=x-layout.cx,dz=z-layout.cz,r=Math.hypot(dx,dz),a=Math.atan2(dx,dz);return r>=v.inner-.1&&r<=v.outer+.16&&a>=v.start-.02&&a<=v.end+.02;}
 return {root,layout,benches:layout.benches,benchTargets,obstacles,flies,motes,clearGrass,update};
}
