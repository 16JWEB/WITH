// Remastered meadow park. Shared navigation uses a flat y=0 walkable surface.
export function meadowLayout(){
 const benches=[{id:'west-north',x:-4.7,z:-8,yaw:Math.PI/2},{id:'east-north',x:4.7,z:-8,yaw:-Math.PI/2},{id:'west-south',x:-4.7,z:8,yaw:Math.PI/2},{id:'east-south',x:4.7,z:8,yaw:-Math.PI/2}].map(b=>({...b,seatY:.87,front:{x:b.x+Math.sin(b.yaw)*1.65,z:b.z+Math.cos(b.yaw)*1.65}}));
 const trees=[];
 for(const side of [-1,1])for(let i=0;i<6;i++){trees.push({x:side*(10.4+(i%2)*1.5),z:-15+i*6,h:3.4+(i%3)*.55});trees.push({x:side*17,z:-15+i*6,h:3.8+((i+1)%3)*.46});}
 // Keep the new game cottage footprint and south-facing entrance free of old park trees.
 const clearTrees=trees.filter(t=>!(Math.abs(t.x-14)<5.1&&Math.abs(t.z+14)<4.8)&&!(Math.abs(t.x-14)<2.8&&t.z>=-10.6&&t.z<=0));
 return {benches,trees:clearTrees,limit:57,spawn:{x:0,z:55,heading:Math.PI}};
}
export function buildMeadow(T){
 const root=new T.Group();root.name='Meadow park';const layout=meadowLayout(),obstacles=[],benchTargets=[];
 const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.88,...extra});
 const grass=mat(0xffffff),sand=mat(0xe5d6b5),edge=mat(0xc3b492),wood=mat(0xb88353),woodLight=mat(0xc99a68),metal=mat(0x40534b,{metalness:.25,roughness:.57}),bark=mat(0x96704e),white=mat(0xffffff),stone=mat(0xbbbcb0);
 function mesh(geo,m,x,y,z,parent=root,shadow=true){const a=new T.Mesh(geo,m);a.position.set(x,y,z);a.castShadow=shadow;a.receiveShadow=true;parent.add(a);return a;}
 function floor(geo,m,x,z,y){const a=mesh(geo,m,x,y,z,root,false);a.rotation.x=-Math.PI/2;return a;}
 const groundGeo=new T.PlaneGeometry(340,340,150,150),pos=groundGeo.getAttribute('position'),colors=[];
 for(let i=0;i<pos.count;i++){const x=pos.getX(i),z=pos.getY(i);const k=.5+.25*Math.sin(x*.3+z*.18)+.18*Math.cos(z*.5-x*.27);const c=new T.Color(0xa3c77e).lerp(new T.Color(0xc9dda1),Math.max(0,Math.min(1,k)));colors.push(c.r,c.g,c.b);}
 groundGeo.setAttribute('color',new T.Float32BufferAttribute(colors,3));grass.vertexColors=true;floor(groundGeo,grass,0,0,0);
 floor(new T.PlaneGeometry(5.1,39),edge,0,0,.008);floor(new T.PlaneGeometry(4.5,39),sand,0,0,.014);
 floor(new T.PlaneGeometry(28,3.4),edge,0,0,.009);floor(new T.PlaneGeometry(28,2.9),sand,0,0,.015);
 floor(new T.CircleGeometry(3.5,72),edge,0,0,.019);floor(new T.CircleGeometry(3.28,72),sand,0,0,.023);
 const dummy=new T.Object3D();
 function batch(g,m,n,shadow=false){const b=new T.InstancedMesh(g,m,n);b.castShadow=shadow;b.receiveShadow=true;root.add(b);return b;}
 function put(b,i,x,y,z,sx,sy,sz,ry=0){dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.rotation.set(0,ry,0);dummy.updateMatrix();b.setMatrixAt(i,dummy.matrix);}
 const trunk=batch(new T.CylinderGeometry(.15,.29,1,12),bark,layout.trees.length,true),crowns=batch(new T.SphereGeometry(1,24,16),white,layout.trees.length*4,true);
 const greens=[0x709d5f,0x83b36b,0x94bc74,0x6a985c].map(c=>new T.Color(c));
 layout.trees.forEach(({x,z,h},i)=>{put(trunk,i,x,h*.45,z,1,h*.9,1);const shapes=[[0,h*.84,0,1.32,1.43,1.23],[-.86,h*.69,.15,.9,1,.9],[.82,h*.74,-.1,.95,1.02,.88],[.12,h*1.02,-.3,.91,1,.88]];const cameraSpheres=[];shapes.forEach(([dx,y,dz,sx,sy,sz],j)=>{put(crowns,i*4+j,x+dx,y,z+dz,sx,sy,sz);crowns.setColorAt(i*4+j,greens[(i+j)%4]);cameraSpheres.push({x:x+dx,y,z:z+dz,r:Math.max(sx,sy,sz)});});for(let y=.3;y<h*.9;y+=.55)cameraSpheres.push({x,y,z,r:.38});obstacles.push({x,z,r:.66,h,cameraSpheres});});
 const box=new T.BoxGeometry(1,1,1),cylinder=new T.CylinderGeometry(.08,.08,1,10);
 for(const b of layout.benches){
  const group=new T.Group();group.name='Bench '+b.id;group.position.set(b.x,0,b.z);group.rotation.y=b.yaw;root.add(group);
  const part=(m,x,y,z,sx,sy,sz)=>{const a=mesh(box,m,x,y,z,group);a.scale.set(sx,sy,sz);return a;};
  // Four seat boards and three high backrest boards with supports; center remains open.
  for(let j=0;j<4;j++)part(j%2?woodLight:wood,0,.80,-.39+j*.26,3.35,.14,.235);
  for(let j=0;j<3;j++)part(j%2?woodLight:wood,0,1.13+j*.23,-.53,3.35,.19,.12);
  for(const x of [-1.37,1.37]){part(metal,x,.39,-.29,.13,.78,.15);part(metal,x,.39,.30,.13,.78,.15);part(metal,x,1.19,-.56,.12,1.24,.12);part(metal,x,1.12,.02,.12,.12,1.05);part(metal,x,1.0,.47,.12,.32,.12);}
  part(metal,0,.59,0,2.85,.10,.15);
  const pick=mesh(new T.BoxGeometry(3.6,1.85,1.28),new T.MeshBasicMaterial({visible:false}),0,.92,0,group,false);pick.userData.benchId=b.id;benchTargets.push(pick);
  // Overlapping circles bound the bench footprint. Sitting is the only authorized entry.
  for(const d of [-1.15,0,1.15]){const x=b.x+Math.cos(b.yaw)*d,z=b.z-Math.sin(b.yaw)*d;obstacles.push({x,z,r:.67,h:1.65,benchId:b.id,cameraSpheres:[{x,y:.8,z,r:.75},{x,y:1.42,z,r:.5}]});}
 }
 // Clustered flowers and foliage; instanced geometry limits draw calls on phones.
 let seed=19123;function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 const blooms=[];
 for(const side of [-1,1])for(const z0 of [-14,-4,4,14])for(let i=0;i<24;i++){const a=rand()*Math.PI*2,r=Math.sqrt(rand())*1.35;blooms.push({x:side*6.9+Math.cos(a)*r,z:z0+Math.sin(a)*r,h:.16+rand()*.19,c:i%4});}
 const stems=batch(new T.CylinderGeometry(.018,.023,1,5),mat(0x628d4b),blooms.length),petals=batch(new T.SphereGeometry(1,8,6),white,blooms.length*5),centers=batch(new T.SphereGeometry(1,8,6),mat(0xf2c45d),blooms.length);
 const palette=[0xffdbe5,0xfff7d0,0xd6c6f4,0xf3a5a6].map(c=>new T.Color(c));
 blooms.forEach(({x,z,h,c},i)=>{put(stems,i,x,h/2,z,1,h,1);put(centers,i,x,h,z,.048,.035,.048);for(let j=0;j<5;j++){const a=j*Math.PI*2/5;put(petals,i*5+j,x+Math.cos(a)*.065,h,z+Math.sin(a)*.065,.057,.028,.057);petals.setColorAt(i*5+j,palette[c]);}});
 const tuft=batch(new T.ConeGeometry(1,1,4),white,240),rocks=batch(new T.SphereGeometry(1,12,8),stone,24);
 for(let i=0;i<240;i++){const x=(i%2?-1:1)*(8.3+rand()*10),z=rand()*36-18,h=.13+rand()*.18;put(tuft,i,x,h*.5,z,.065,h,.065,rand()*6.28);tuft.setColorAt(i,greens[i%4]);}
 for(let i=0;i<24;i++){const x=(i%2?-1:1)*(12+rand()*6),z=rand()*36-18;put(rocks,i,x,.07,z,.16+rand()*.22,.12,.21,rand()*6.28);}
 return {...layout,root,obstacles,benchTargets};
}
