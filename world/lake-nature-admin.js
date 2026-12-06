// Stage 5 · deterministic lakeside ecology and viewpoint. Admin preview only.
export function lakeNatureLayout(L,{norm,point,bed,paths,pathDistance,roads,obstacles,compact=false}){
 let seed=51789;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const dist=(x,z,o)=>Math.hypot(x-o.x,z-o.z),clear=(x,z,r)=>obstacles.every(o=>dist(x,z,o)>o.r+r);
 const roadClear=(x,z,r)=>roads.every(o=>Math.hypot(Math.max(0,Math.abs(x-o.x)-o.w/2),Math.max(0,Math.abs(z-o.z)-o.d/2))>r);
 const terrace={x:-20,z:89,yaw:Math.atan2(-68,-38),w:8.1,d:5.2};
 const local=(u,v)=>({x:terrace.x+Math.cos(terrace.yaw)*u+Math.sin(terrace.yaw)*v,z:terrace.z-Math.sin(terrace.yaw)*u+Math.cos(terrace.yaw)*v});
 const benches=[-2,2].map((u,i)=>({...local(u ,-.50),id:'lake-view-'+(i+1),yaw:terrace.yaw,y:0,seatY:.87,front:local(u,1.15)}));
 const trees=[[-80,30],[-10,32],[-86,86],[-68,94]].map(([x,z])=>({x,z,h:7.3+rand()*1.8,phase:rand()*6.28})).filter(p=>clear(p.x,p.z,1.5)&&roadClear(p.x,p.z,1.8)&&pathDistance(p.x,p.z,paths)>3.7);
 const pads=[],fish=[],rocks=[],flowers=[];
 const nearTerrace=(x,z,r)=>{const dx=x-terrace.x,dz=z-terrace.z,c=Math.cos(terrace.yaw),s=Math.sin(terrace.yaw);return Math.abs(dx*c-dz*s)<terrace.w/2+r&&Math.abs(dx*s+dz*c)<terrace.d/2+r;};
 for(let i=0;i<1400&&pads.length<124;i++){const a=rand()*Math.PI*2,p=point(a,L),r=.83+rand()*.13,x=L.x+(p.x-L.x)*r,z=L.z+(p.z-L.z)*r;
  if(Math.abs(z-L.bridgeZ)<4.4||Math.hypot(x+83,z-51)<11||pads.some(q=>dist(x,z,q)<1.1))continue;
  const scale=.60+rand()*.45;pads.push({x,z,scale,angle:rand()*6.28,flower:pads.length%3!==2,lotus:pads.length%5===0,color:[0xffb9cf,0xffe8e2,0xfff2c9,0xe6a5d5][pads.length%4]});
 }
 for(let i=0;i<2000&&fish.length<36;i++){const a=rand()*Math.PI*2,p=point(a,L),r=.79+rand()*.10,x=L.x+(p.x-L.x)*r,z=L.z+(p.z-L.z)*r,rx=1.4+rand()*1.8,rz=.85+rand()*1.4;
  if(Math.abs(z-L.bridgeZ)<6||Math.hypot(x+83,z-51)<12||fish.some(q=>dist(x,z,q)<1.65))continue;
  let safe=true;for(let j=0;j<72;j++){const t=j*Math.PI/36,xx=x+rx*Math.cos(t),zz=z+rz*Math.sin(t);if(norm(xx,zz,L)>.95||bed(xx,zz,L)>-.72||Math.abs(zz-L.bridgeZ)<3.5||Math.hypot(xx+83,zz-51)<9){safe=false;break;}}
  if(safe)fish.push({x,z,rx,rz,phase:rand()*6.28,speed:.32+rand()*.34,scale:.75+rand()*.55,color:[0xffab47,0xffe6ab,0xe88752,0xf8c67e][fish.length%4]});
 }
 for(let i=0;i<1300&&(rocks.length<48||flowers.length<150);i++){const a=rand()*6.283,p=point(a,L),r=1.075+rand()*.14,x=L.x+(p.x-L.x)*r,z=L.z+(p.z-L.z)*r;
  if(Math.abs(x)>105||z>105||Math.abs(z-L.bridgeZ)<4.1||pathDistance(x,z,paths)<2.45||!roadClear(x,z,.8)||!clear(x,z,.9)||nearTerrace(x,z,1.4)||trees.some(q=>dist(x,z,q)<1.6))continue;
  if(rocks.length<48&&i%3===0&&rocks.every(q=>dist(x,z,q)>1.35)){const s=.30+rand()*.43;rocks.push({x,z,s,angle:rand()*6.28});}
  else if(flowers.length<150&&rocks.every(q=>dist(x,z,q)>q.s+.3)&&flowers.every(q=>dist(x,z,q)>.38))flowers.push({x,z,s:.75+rand()*.4,color:[0xffc3d4,0xffe5a0,0xf9f4ed,0xc9b4e8][flowers.length%4]});
 }
 return {terrace,benches,trees,pads,fish,rocks,flowers};
}
export function lakeFishPose(f,t,bed,L){
 const a=t*f.speed+f.phase,x=f.x+f.rx*Math.cos(a),z=f.z+f.rz*Math.sin(a),depth=Math.max(.23*f.scale+.045,Math.min(.44+.075*Math.sin(a*2),-bed(x,z,L)-.15*f.scale-.075));
 return {x,z,y:.043-depth,yaw:Math.atan2(-f.rx*Math.sin(a),f.rz*Math.cos(a))};
}
export function lakeSurfaceY(x,z,t,bed,L){const q=Math.max(0,Math.min(1,(-bed(x,z,L)-.04)/.36)),s=q*q*(3-2*q);return .043+s*(.009*Math.sin(x*.65+z*.27+t*1.1)+.006*Math.sin(z*.91-x*.32-t*.83));}
export function willowSkeletonData(tree,compact=false){
 const {x,z,h,phase}=tree,positions=[],colors=[],uv=[],indices=[],rows=[],curves=[],seams=[];
 const tau=Math.PI*2;let seed=(Math.floor((x+120)*977+(z+120)*1237+phase*10000)>>>0)||1;
 const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const mix=(a,b,t)=>a+(b-a)*t,add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),scale=(a,t)=>a.map(v=>v*t),unit=a=>scale(a,1/(Math.hypot(...a)||1)),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 function bezier(p,t){const v=1-t;return p[0].map((a,i)=>v*v*v*a+3*v*v*t*p[1][i]+3*v*t*t*p[2][i]+t*t*t*p[3][i]);}
 function radiusAt(r,t){return r[0]*Math.pow(1-t,r[2]??.82)+r[1]*t;}
 function tube(p,r,steps,sides,kind){
  const base=positions.length/3,ph=rand()*tau;let frame=null,prev=null,length=0;
  for(let j=0;j<=steps;j++){
   const t=j/steps,c=bezier(p,t),d=unit(sub(bezier(p,Math.min(1,t+.002)),bezier(p,Math.max(0,t-.002))));
   if(prev)length+=Math.hypot(...sub(c,prev));prev=c;
   frame=frame?unit(sub(frame,scale(d,frame.reduce((a,v,i)=>a+v*d[i],0)))):unit(cross(d,Math.abs(d[1])>.87?[1,0,0]:[0,1,0]));
   if(Math.hypot(...frame)<.5)frame=unit(cross(d,[0,0,1]));
   const bin=unit(cross(d,frame)),rad=radiusAt(r,t);
   for(let i=0;i<=sides;i++){
    const a=tau*i/sides,flute=1+(.055*Math.sin(a*5+ph+t*.7)+.026*Math.cos(a*3-ph-t*2))*(1-t*.7),q=add(c,add(scale(frame,Math.cos(a)*rad*flute),scale(bin,Math.sin(a)*rad*flute)));
    positions.push(q[0]+x,q[1],q[2]+z);uv.push(i/sides,length*.55);
    const shade=.84+.10*Math.sin(a*5+ph+t*.7)+.045*Math.cos(a*3-ph);
    colors.push(.46*shade,.335*shade,.215*shade);
   }
   seams.push([base+j*(sides+1),base+j*(sides+1)+sides]);
   if(j)for(let i=0;i<sides;i++){const a=base+(j-1)*(sides+1)+i,b=a+sides+1;indices.push(a,a+1,b,a+1,b+1,b);}
  }
  // Tiny closed tips; no exposed large circular cuts.
  for(const end of [0,1]){const c=bezier(p,end),k=positions.length/3,ring=base+end*steps*(sides+1);positions.push(c[0]+x,c[1],c[2]+z);colors.push(.35,.255,.16);uv.push(.5,length*.55*end);for(let i=0;i<sides;i++)if(end)indices.push(k,ring+i,ring+i+1);else indices.push(k,ring+i+1,ring+i);}
  curves.push({kind,start:p[0],end:p[3],startRadius:r[0],tipRadius:r[1]});
 }
 function radial(a,r,y){return [Math.cos(a)*r,y,Math.sin(a)*r];}
 const lean=phase+.6,tip=radial(lean,.54,h*.98),trunk=[[0,-.12,0],radial(lean,.12,h*.28),radial(lean+1.3,.48,h*.70),tip];
 tube(trunk,[.50,.016,.80],compact?16:24,compact?9:13,'trunk');
 const mainCount=4+(phase>3.1?1:0);
 function leafAt(p,a,s=1,len=1){rows.push([x+p[0],p[1],z+p[2],s,len,s,0,a,0]);}
 for(let k=0;k<mainCount;k++){
  const a=phase+k*tau/mainCount+(rand()-.5)*.26,spread=3.4+rand()*.65,t=.46+rand()*.17,start=bezier(trunk,t),high=h*(.88+rand()*.075);
  const main=[start,add(start,radial(a,.95,h*.24)),radial(a-.09,spread*.68,high+.30),radial(a+.07,spread,high-.55-rand()*.35)];
  tube(main,[radiusAt([.50,.016,.80],t)*.73,.014,.92],compact?12:18,compact?7:10,'main');
  for(const q of [.50,.68,.85,.99]){const p=bezier(main,q);leafAt(p,a+.3,.95+rand()*.26,.92+rand()*.23);}
  for(let j=0;j<3;j++)for(const side of [-1,1]){
   const t=.43+j*.21,origin=bezier(main,t),b=a+side*(.48+rand()*.30),reach=.82+rand()*.78;
   const branch=[origin,add(origin,radial(b,reach*.47,.35)),add(origin,radial(b+.12*side,reach*.88,.12)),add(origin,radial(b,reach,-.65-rand()*.42))];
   tube(branch,[radiusAt([radiusAt([.50,.016,.80],.55)*.73,.014,.92],t)*.68,.007,.93],compact?6:10,compact?5:7,'secondary');
   for(const q of [.50,.83,1]){const p=bezier(branch,q);leafAt(p,b+side*.22,.82+rand()*.30,1.02+rand()*.25);}
  }
 }
 for(let i=0;i<3;i++){const a=phase+i*tau/3,start=bezier(trunk,.79+i*.035),branch=[start,add(start,radial(a,.28,.45)),add(start,radial(a,.72,.40)),add(start,radial(a,1.05,-.24))];tube(branch,[.047,.007,.9],compact?6:9,compact?5:7,'crown');for(const t of [.40,.72,1])leafAt(bezier(branch,t),a,.78+rand()*.26,.90+rand()*.24);}
 return {positions,colors,uv,indices,rows,curves,seams,mainCount};
}
export function buildLakeNature(T,{spec:L,norm,point,bed,paths,pathDistance,roads,obstacles:baseObs,compact=false}){
 const layout=lakeNatureLayout(L,{norm,point,bed,paths,pathDistance,roads,obstacles:baseObs,compact}),root=new T.Group(),dummy=new T.Object3D(),obstacles=[],benchTargets=[],clock={value:0};
 root.name='Lakeside garden · water lilies, koi, willows and viewpoint';
 const std=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.8,...extra}),box=new T.BoxGeometry(1,1,1),ball=new T.SphereGeometry(1,compact?8:12,8),cyl=new T.CylinderGeometry(1,1,1,compact?7:12);
 let seed=8191;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 function mesh(g,m,x,y,z,sx=1,sy=1,sz=1,parent=root){const o=new T.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
 function set(m,i,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0){dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.rotation.set(rx,ry,rz);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);}
 function batch(g,m,rows,parent=root,shadow=false,dynamic=false){const b=new T.InstancedMesh(g,m,rows.length);b.castShadow=shadow;b.receiveShadow=true;rows.forEach((r,i)=>{set(b,i,...r.slice(0,9));if(r[9]!==undefined)b.setColorAt(i,new T.Color(r[9]));});b.instanceMatrix.needsUpdate=true;if(b.instanceColor)b.instanceColor.needsUpdate=true;if(dynamic){b.frustumCulled=false;if(T.DynamicDrawUsage!==undefined)b.instanceMatrix.setUsage(T.DynamicDrawUsage);}else b.computeBoundingSphere();parent.add(b);return b;}
 function geom(pos,idx,colors){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));if(colors)g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(idx);g.computeVertexNormals();return g;}
 const leaf=std(0xffffff,{vertexColors:true,side:T.DoubleSide}),petal=std(0xffffff,{vertexColors:true,side:T.DoubleSide}),gold=std(0xf5ca57),stem=std(0x557f42);
 // Radially curved notched pads with raised rims and a subtle radial vein color.
 const pv=[0,0,0],pc=[.31,.56,.24],pi=[],pn=compact?20:32;
 for(let k=1;k<=3;k++)for(let i=0;i<=pn;i++){const a=.18+(Math.PI*2-.36)*i/pn,r=.52*k/3,y=.006*k*k+.006*Math.sin(a*7)*k/3;pv.push(Math.cos(a)*r,y,Math.sin(a)*r);const g=.80+.13*Math.sin(a*8);pc.push(.29*g,.65*g,.23*g);}
 for(let i=0;i<pn;i++)pi.push(0,2+i,1+i);
 for(let k=0;k<2;k++)for(let i=0;i<pn;i++){const a=1+k*(pn+1)+i,b=a+pn+1;pi.push(a,a+1,b,b,a+1,b+1);}
 const padGeo=geom(pv,pi,pc);
 function flowerGeo(lotus,low=false){const p=[],c=[],ix=[],rings=lotus?3:2,rows=low?3:compact?4:7,cols=low?2:compact?3:5;
  for(let k=0;k<rings;k++){const count=low?(lotus?6+k:6+k*2):(lotus?8+k*2:9+k*2);for(let i=0;i<count;i++){const a=i*6.283/count+k*.29,base=p.length/3;
   for(let j=0;j<=rows;j++)for(let l=0;l<=cols;l++){const t=j/rows,u=l/cols*2-1,r=.025+(.27-k*.052)*t,w=.11*Math.sin(Math.PI*t)*u,y=.035+(.08+k*.085)*t*t+.045*(1-u*u)*Math.sin(Math.PI*t);p.push(Math.cos(a)*r-Math.sin(a)*w,y,Math.sin(a)*r+Math.cos(a)*w);const shade=.65+.35*t;c.push(shade,shade,shade);}
   for(let j=0;j<rows;j++)for(let l=0;l<cols;l++){const a=base+j*(cols+1)+l,b=a+cols+1;ix.push(a,b,a+1,a+1,b,b+1);}
  }}return geom(p,ix,c);}
 const aquatic=new T.Group();root.add(aquatic);const pads=layout.pads,blossoms=pads.filter(p=>p.flower&&!p.lotus),lotuses=pads.filter(p=>p.flower&&p.lotus),allFlowers=blossoms.concat(lotuses);
 const padMesh=batch(padGeo,leaf,pads.map(p=>[p.x,.05,p.z,p.scale,p.scale,p.scale,0,p.angle,0]),aquatic,false,true);
 const flowerNear=flowerGeo(false),lotusNear=flowerGeo(true),flowerFar=flowerGeo(false,true),lotusFar=flowerGeo(true,true);
 const makeBlooms=(arr,isLotus)=>batch(isLotus?lotusNear:flowerNear,petal,arr.map(p=>[p.x,.12,p.z,p.scale,p.scale,p.scale,0,p.angle,0,p.color]),aquatic,false,true);
 const blooms=makeBlooms(blossoms,false),lotusMesh=makeBlooms(lotuses,true),cores=batch(ball,gold,allFlowers.map(p=>[p.x,.15,p.z,.066,.047,.066]),aquatic,false,true);
 const lotusStems=batch(cyl,stem,lotuses.map(p=>[p.x,.17,p.z,.018,.28,.018]),aquatic,false,true);
 // Streamlined three-dimensional fish, including forked tails and paired fins.
 function fishGeo(){const p=[],ix=[],co=[],segments=compact?8:12,profile=[[-.39,.025,.025],[-.28,.085,.09],[-.08,.13,.15],[.16,.11,.13],[.30,.062,.07],[.37,.018,.02]];
  for(const [z,w,h] of profile)for(let i=0;i<segments;i++){const a=i*6.283/segments;p.push(Math.cos(a)*w,Math.sin(a)*h,z);const s=.73+.25*Math.sin(a);co.push(1,s,.75+.19*Math.sin(a));}
  for(let j=0;j<profile.length-1;j++)for(let i=0;i<segments;i++){const a=j*segments+i,b=j*segments+(i+1)%segments;ix.push(a,b,a+segments,b,b+segments,a+segments);}
  function fin(points){const k=p.length/3;for(const q of points){p.push(...q);co.push(.83,.67,.50);}for(let i=1;i<points.length-1;i++)ix.push(k,k+i,k+i+1);}
  fin([[0,0,-.35],[0,.18,-.65],[0,.025,-.57],[0,-.17,-.65]]);fin([[0,.10,-.14],[0,.23,-.09],[0,.12,.12]]);for(const s of [-1,1])fin([[s*.08,-.025,.04],[s*.24,-.09,-.19],[s*.07,-.04,-.17]]);
  return geom(p,ix,co);}
 const fishMat=std(0xffffff,{vertexColors:true,side:T.DoubleSide,roughness:.52});fishMat.onBeforeCompile=s=>{s.uniforms.lakeNatureTime=clock;s.vertexShader='uniform float lakeNatureTime;\n'+s.vertexShader;s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 float sway=max(0.0,-position.z-.12);transformed.x+=sin(lakeNatureTime*8.0+instanceMatrix[3].x*.37+position.z*5.0)*sway*.28;`);};fishMat.customProgramCacheKey=()=> 'lake-fish-tail-v1';
 const swimmers=layout.fish.slice(0,compact?22:36),fish=batch(fishGeo(),fishMat,swimmers.map(p=>[p.x,-.4,p.z,p.scale,p.scale,p.scale,0,0,0,p.color]),root,false,true);
 const eyeRows=[];for(const f of swimmers)for(const s of [-1,1])eyeRows.push([f.x,-.4,f.z,.018,.018,.018]);const eyes=batch(ball,std(0x352e28),eyeRows,root,false,true);
 // Stage 1: curved, tapering willow skeleton and branch-attached canopy anchors.
 const bark=std(0xffffff,{vertexColors:true,roughness:.96}),frondMat=std(0xffffff,{vertexColors:true,side:T.DoubleSide});
 bark.onBeforeCompile=s=>{s.vertexShader='varying vec2 vWillowBark;\n'+s.vertexShader;s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vWillowBark=uv;');s.fragmentShader='varying vec2 vWillowBark;\n'+s.fragmentShader;s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 float groove=sin(vWillowBark.x*113.097+sin(vWillowBark.y*3.5)*1.3+sin(vWillowBark.y*9.0)*.35);
 float finer=sin(vWillowBark.x*226.195+sin(vWillowBark.y*8.0)*.6);
 diffuseColor.rgb*=.94+.09*groove+.035*finer;`);};bark.customProgramCacheKey=()=> 'lake-willow-bark-stage1';
 frondMat.onBeforeCompile=s=>{s.uniforms.lakeNatureTime=clock;s.vertexShader='uniform float lakeNatureTime;\n'+s.vertexShader;s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 float bend=clamp(-position.y/3.0,0.0,1.0);transformed.x+=sin(lakeNatureTime*1.55+instanceMatrix[3].x*.7+position.y*.8)*bend*.19;transformed.z+=cos(lakeNatureTime*1.17+instanceMatrix[3].z*.6)*bend*.13;`);};frondMat.customProgramCacheKey=()=> 'lake-willow-fronds-v1';
 function frondGeo(low){const p=[],c=[],ix=[],n=low?9:17;for(let i=0;i<n;i++){const t=(i+.45)/n,y=-3*t,x=.32*Math.sin(t*2.5),z=.13*t*t;for(const s of [-1,1]){const k=p.length/3,w=.18*(.45+.55*Math.sin(Math.PI*t)),l=.36*(1-.42*t);p.push(x,y,z,x+s*w*.65,y-l*.28,z+.035,x+s*w,y-l,z,x+s*w*.32,y-l*.55,z-.045);for(const v of [0.68,1,.83,.84])c.push(.29*v,.57*v,.17*v);ix.push(k,k+1,k+2,k,k+2,k+3);}}
  return geom(p,ix,c);}
 const canopies=[],nearG=frondGeo(false),farG=frondGeo(true),wp=[],wc=[],wi=[],wu=[],ws=[];
 for(const tree of layout.trees){
  const {x,z,h}=tree,data=willowSkeletonData(tree,compact),base=wp.length/3;
  for(const v of data.positions)wp.push(v);for(const v of data.colors)wc.push(v);for(const v of data.uv)wu.push(v);for(const v of data.indices)wi.push(base+v);for(const [a,b] of data.seams)ws.push([base+a,base+b]);
  const rows=data.rows,near=batch(nearG,frondMat,rows,root,false),far=batch(farG,frondMat,rows.filter((_,i)=>i%2===0),root,false);for(const canopy of [near,far])if(canopy.boundingSphere)canopy.boundingSphere.radius+=.35;near.visible=false;canopies.push({tree,near,far});
  obstacles.push({x,z,r:.55,h,cameraSpheres:[{x,y:1.1,z,r:.66},{x:x+.2,y:h*.46,z:z-.1,r:.56},{x,y:h*.77,z,r:2.7}]});
 }
 const willowGeo=geom(wp,wi,wc);willowGeo.setAttribute('uv',new T.Float32BufferAttribute(wu,2));const wn=willowGeo.getAttribute('normal');for(const [a,b] of ws){const x=wn.getX(a)+wn.getX(b),y=wn.getY(a)+wn.getY(b),z=wn.getZ(a)+wn.getZ(b),l=Math.hypot(x,y,z)||1;wn.setXYZ(a,x/l,y/l,z/l);wn.setXYZ(b,x/l,y/l,z/l);}wn.needsUpdate=true;willowGeo.computeBoundingSphere();
 const willowWood=new T.Mesh(willowGeo,bark);willowWood.name='Four curved tapered willow skeletons';willowWood.castShadow=true;willowWood.receiveShadow=true;root.add(willowWood);
 const rockMat=std(0xffffff),rocks=layout.rocks;
 batch(new T.IcosahedronGeometry(1,1),rockMat,rocks.map((p,i)=>[p.x,p.s*.27,p.z,p.s,p.s*.72,p.s*.85,0,p.angle,0,[0x9a998b,0xb0aa98,0x858b7c][i%3]]),root,true);
 for(const p of rocks)obstacles.push({x:p.x,z:p.z,r:p.s*.83,h:p.s,cameraSpheres:[{x:p.x,y:p.s*.38,z:p.z,r:p.s*.8}]});
 const flowerRows=[],stemRows=[];for(const f of layout.flowers){stemRows.push([f.x,.15*f.s,f.z,.022,.30*f.s,.022]);flowerRows.push([f.x,.30*f.s,f.z,f.s*.62,f.s*.62,f.s*.62,0,rand()*6.28,0,f.color]);}
 batch(cyl,stem,stemRows);const bankFlowers=batch(flowerNear,petal,flowerRows);
 // Flush timber viewing deck on existing dry ground; no new elevated collision platform.
 const V=layout.terrace,deck=new T.Group();deck.position.set(V.x,0,V.z);deck.rotation.y=V.yaw;root.add(deck);
 const cv=document.createElement('canvas');cv.width=compact?128:256;cv.height=compact?256:512;const ctx=cv.getContext('2d');ctx.fillStyle='#ba905f';ctx.fillRect(0,0,cv.width,cv.height);for(let i=0;i<160;i++){const x=rand()*cv.width,y=rand()*cv.height;ctx.strokeStyle=i%3?'rgba(77,48,26,.16)':'rgba(255,224,177,.18)';ctx.beginPath();ctx.moveTo(x,y);ctx.bezierCurveTo(x+2,y+50,x-3,y+100,x+1,y+150);ctx.stroke();}
 const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=compact?2:4;const wood=std(0xe2c19a,{map:tex,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}),dark=std(0x936b46,{map:tex}),planks=[];
 for(let i=0;i<Math.ceil(V.w/.33);i++)planks.push([-V.w/2+(i+.5)*V.w/Math.ceil(V.w/.33),-.004,0,V.w/Math.ceil(V.w/.33)-.014,.036,V.d]);batch(box,wood,planks,deck);
 for(const b of layout.benches){const g=new T.Group();g.position.set(b.x,0,b.z);g.rotation.y=b.yaw;root.add(g);const slats=[],frame=[];
  for(let i=0;i<5;i++)slats.push([0,.80,-.40+i*.20,3.25,.14,.185]);for(let i=0;i<3;i++)slats.push([0,1.14+i*.22,-.53-i*.025,3.25,.19,.13,-.10]);for(const x of [-1.30,1.30]){for(const z of [-.31,.31])frame.push([x,.36,z,.17,.72,.18]);frame.push([x,1.05,-.55,.15,1.25,.17,-.10],[x,1.04,.04,.15,.12,.83],[x,.65,0,.16,.15,1.0]);}
  batch(box,wood,slats,g,true);batch(box,dark,frame,g,true);
  const pick=mesh(box,new T.MeshBasicMaterial({visible:false}),0,.91,0,3.5,1.85,1.38,g);pick.castShadow=false;pick.receiveShadow=false;pick.userData.benchId=b.id;benchTargets.push(pick);
  for(const d of [-1.12,0,1.12]){const x=b.x+Math.cos(b.yaw)*d,z=b.z-Math.sin(b.yaw)*d;obstacles.push({x,z,r:.67,h:1.68,benchId:b.id,cameraSpheres:[{x,y:.76,z,r:.72},{x,y:1.36,z,r:.48}]});}
 }
 let last=-Infinity,lastWater=-Infinity,nearFlowers=true;function update(camera,t,waterTime=t){clock.value=t;const d=Math.hypot(camera.position.x-L.x,camera.position.z-L.z);aquatic.visible=d<(compact?115:165);fish.visible=eyes.visible=d<(compact?47:72);const threshold=compact?44:68;if(nearFlowers?d>threshold+5:d<threshold-5){nearFlowers=!nearFlowers;blooms.geometry=bankFlowers.geometry=nearFlowers?flowerNear:flowerFar;lotusMesh.geometry=nearFlowers?lotusNear:lotusFar;}bankFlowers.visible=d<(compact?115:165);
  for(const a of canopies){const dd=Math.hypot(camera.position.x-a.tree.x,camera.position.z-a.tree.z);a.near.visible=dd<(compact?29:50);a.far.visible=!a.near.visible&&dd<(compact?125:180);}
  if(t-last<(compact?1/20:1/30)&&t>=last)return;last=t;
  if(aquatic.visible&&waterTime!==lastWater){lastWater=waterTime;for(let i=0;i<pads.length;i++){const p=pads[i],y=lakeSurfaceY(p.x,p.z,waterTime,bed,L);set(padMesh,i,p.x,y+.012,p.z,p.scale,p.scale,p.scale,0,p.angle,0);}padMesh.instanceMatrix.needsUpdate=true;
   for(const [arr,m,offset] of [[blossoms,blooms,.075],[lotuses,lotusMesh,.32]]){for(let i=0;i<arr.length;i++){const p=arr[i],y=lakeSurfaceY(p.x,p.z,waterTime,bed,L)+offset;set(m,i,p.x,y,p.z,p.scale,p.scale,p.scale,0,p.angle,0);}m.instanceMatrix.needsUpdate=true;}
   for(let i=0;i<allFlowers.length;i++){const p=allFlowers[i],y=lakeSurfaceY(p.x,p.z,waterTime,bed,L)+(p.lotus?.32:.075)+.075*p.scale;set(cores,i,p.x,y,p.z,.062*p.scale,.045*p.scale,.062*p.scale);}cores.instanceMatrix.needsUpdate=true;
   for(let i=0;i<lotuses.length;i++){const p=lotuses[i],y=lakeSurfaceY(p.x,p.z,waterTime,bed,L);set(lotusStems,i,p.x,y+.14,p.z,.018,.28,.018);}lotusStems.instanceMatrix.needsUpdate=true;}
  if(fish.visible){for(let i=0;i<swimmers.length;i++){const f=swimmers[i],p=lakeFishPose(f,t,bed,L);set(fish,i,p.x,p.y,p.z,f.scale,f.scale,f.scale,0,p.yaw,0);for(let j=0;j<2;j++){const s=j?1:-1,u=s*.083*f.scale,v=.235*f.scale;set(eyes,i*2+j,p.x+Math.cos(p.yaw)*u+Math.sin(p.yaw)*v,p.y+.035*f.scale,p.z-Math.sin(p.yaw)*u+Math.cos(p.yaw)*v,.019*f.scale,.019*f.scale,.019*f.scale);}}fish.instanceMatrix.needsUpdate=true;eyes.instanceMatrix.needsUpdate=true;}
 }
 function clearGrass(x,z){if(x<-108||x>5||z<19||z>106)return false;const dx=x-V.x,dz=z-V.z,c=Math.cos(V.yaw),s=Math.sin(V.yaw);return Math.abs(dx*c-dz*s)<V.w/2+.3&&Math.abs(dx*s+dz*c)<V.d/2+.3||layout.trees.some(p=>Math.hypot(x-p.x,z-p.z)<1.1)||rocks.some(p=>Math.hypot(x-p.x,z-p.z)<p.s);}
 function clearTrees(x,z){return clearGrass(x,z)||Math.hypot(x-V.x,z-V.z)<6.5||layout.trees.some(p=>Math.hypot(x-p.x,z-p.z)<4.5);}
 return {root,layout,benches:layout.benches,benchTargets,obstacles,clearGrass,clearTrees,update,counts:{pads:pads.length,waterLilies:blossoms.length,lotus:lotuses.length,fish:swimmers.length,trees:layout.trees.length,rocks:rocks.length,flowers:layout.flowers.length}};
}
