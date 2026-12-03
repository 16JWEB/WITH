// Christmas Village: independent map assets, shared flat-ground movement contract.
export function winterLayout(){
 const trees=[],lamps=[];
 for(const x of [-22,-18,-14,-10,10,14,18,22]){
  trees.push({x,z:-22,h:4.8+((Math.abs(x)*3)%5)*.24});
  trees.push({x,z:22,h:4.6+((Math.abs(x)*7)%5)*.26});
 }
 for(const z of [-17,-10,-3,4,11,18])for(const x of [-22,22])trees.push({x,z,h:4.5+((Math.abs(z)*3)%5)*.32});
 for(const z of [-14,14])for(const x of [-3.15,3.15])lamps.push({x,z});
 for(const x of [-10.5,10.5])for(const z of [-4,4])lamps.push({x,z});
 return {trees,lamps,spawn:{x:0,z:17,heading:Math.PI},limit:24};
}
export function buildChristmas(T){
 const root=new T.Group();root.name='Christmas Village';
 const {trees,lamps,spawn,limit}=winterLayout(),obstacles=[];
 const std=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.88,...extra});
 const snow=std(0xe9f2fc),snowCap=std(0xf5faff),path=std(0xc8c4c9),plaza=std(0xd5d0d0),border=std(0x9c9ba7),wood=std(0x795c48),pine=std(0xffffff),iron=std(0x39445b,{metalness:.25,roughness:.56}),gold=std(0xbb9055,{metalness:.35,roughness:.55}),glass=std(0xffd39a,{emissive:0xffad55,emissiveIntensity:1.4,roughness:.45});
 function add(geo,mat,x,y,z,shadow=true){const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=shadow;m.receiveShadow=true;root.add(m);return m;}
 function flat(geo,mat,x,z,y=.012){const m=add(geo,mat,x,y,z,false);m.rotation.x=-Math.PI/2;return m;}
 flat(new T.PlaneGeometry(108,108),snow,0,0,0).name='Snow-covered terrain';
 // Walkable plaza and paths have small visual-only offsets; all physics stays at y=0.
 flat(new T.PlaneGeometry(5.4,49),border,0,0,.006);
 flat(new T.PlaneGeometry(4.8,49),path,0,0,.012);
 flat(new T.PlaneGeometry(49,5.4),border,0,0,.0065);
 flat(new T.PlaneGeometry(49,4.8),path,0,0,.013);
 flat(new T.CircleGeometry(9.05,96),border,0,0,.019);
 flat(new T.CircleGeometry(8.72,96),plaza,0,0,.024);
 flat(new T.RingGeometry(7.95,8.12,96),border,0,0,.028);
 flat(new T.RingGeometry(2.85,2.99,72),border,0,0,.029).name='Reserved central tree surround';
 const joints=[];
 for(let z=-24;z<=24;z+=.85)if(Math.abs(z)>9.15)joints.push([0,z,4.65,.028]);
 for(let x=-24;x<=24;x+=.85)if(Math.abs(x)>9.15)joints.push([x,0,.028,4.65]);
 for(let z=-8;z<=8;z+=.85)for(let x=-8;x<=8;x+=.85)if(Math.hypot(x,z)<7.85&&Math.hypot(x,z)>3.15)joints.push([x,z,.76,.016]);
 const dummy=new T.Object3D();
 function put(batch,i,x,y,z,sx,sy,sz,ry=0){dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.rotation.set(0,ry,0);dummy.updateMatrix();batch.setMatrixAt(i,dummy.matrix);}
 function batch(geo,mat,count,shadow=false){const b=new T.InstancedMesh(geo,mat,count);b.castShadow=shadow;b.receiveShadow=true;root.add(b);return b;}
 const tileMesh=batch(new T.BoxGeometry(1,1,1),std(0xa9a5af),joints.length);
 joints.forEach(([x,z,sx,sz],i)=>put(tileMesh,i,x,.031,z,sx,.002,sz));
 const banks=batch(new T.SphereGeometry(1,18,10),snowCap,24);
 for(let i=0;i<24;i++){const a=i*Math.PI/12,r=33+3*Math.sin(i*1.7);put(banks,i,Math.cos(a)*r,-.17,Math.sin(a)*r,3.2+Math.sin(i*3)*.7,.35+(i%3)*.2,2.3,i*.31);}
 const trunks=batch(new T.CylinderGeometry(.16,.28,1,10),wood,trees.length,true),cone=new T.ConeGeometry(1,1,16),foliage=batch(cone,pine,trees.length*3,true),caps=batch(cone,snowCap,trees.length*3,true);
 const colors=[new T.Color(0x355e58),new T.Color(0x47746a)];
 trees.forEach(({x,z,h},i)=>{
  put(trunks,i,x,.65,z,1,1.3,1);const spheres=[];
  for(let j=0;j<3;j++){const y=h*(.40+j*.19),r=h*(.29-j*.058),height=h*.45;
   put(foliage,i*3+j,x,y,z,r,height,r);foliage.setColorAt(i*3+j,colors[(i+j)%2]);
   put(caps,i*3+j,x,y+height*.15,z,r*.72,height*.72,r*.72);
   spheres.push({x,y,z,r:Math.hypot(r,height*.5)});
  }
  obstacles.push({x,z,r:h*.29,h,cameraSpheres:[{x,y:.65,z,r:.47},...spheres]});
 });
 const postGeo=new T.CylinderGeometry(.07,.105,2.45,12),baseGeo=new T.CylinderGeometry(.26,.34,.22,16),lanternGeo=new T.BoxGeometry(.33,.45,.33),roofGeo=new T.ConeGeometry(.31,.20,4),capGeo=new T.SphereGeometry(.09,12,8);
 lamps.forEach(({x,z},i)=>{
  add(baseGeo,iron,x,.11,z);add(postGeo,iron,x,1.225,z);add(lanternGeo,glass,x,2.46,z,false);
  const roof=add(roofGeo,iron,x,2.78,z);roof.rotation.y=Math.PI/4;add(capGeo,gold,x,2.93,z);
  obstacles.push({x,z,r:.34,h:2.95,cameraSpheres:[{x,y:.6,z,r:.22},{x,y:1.2,z,r:.22},{x,y:1.8,z,r:.22},{x,y:2.5,z,r:.37}]});
  if(i<4){const l=new T.PointLight(0xffbf78,12,7,2);l.position.set(x,2.42,z);root.add(l);}
 });
 // Distant dusk gradient and stars, without bloom or expensive per-frame effects.
 const sky=new T.Mesh(new T.SphereGeometry(85,32,16),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{upper:{value:new T.Color(0x202b53)},lower:{value:new T.Color(0x9aa9c9)}},vertexShader:'varying vec3 vDir; void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',fragmentShader:'varying vec3 vDir; uniform vec3 upper; uniform vec3 lower; void main(){float h=smoothstep(-0.10,0.80,normalize(vDir).y);gl_FragColor=vec4(mix(lower,upper,h),1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'}));
 sky.renderOrder=-100;root.add(sky);
 const stars=[];let seed=12537;function rand(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;}
 for(let i=0;i<140;i++){const a=rand()*Math.PI*2,y=.22+rand()*.74,k=Math.sqrt(1-y*y)*77;stars.push(Math.cos(a)*k,y*77,Math.sin(a)*k);}
 const starGeo=new T.BufferGeometry();starGeo.setAttribute('position',new T.Float32BufferAttribute(stars,3));
 root.add(new T.Points(starGeo,new T.PointsMaterial({color:0xeaf0ff,size:.18,sizeAttenuation:true,transparent:true,opacity:.8,depthWrite:false,fog:false})));
 const moon=add(new T.SphereGeometry(2.1,24,16),new T.MeshBasicMaterial({color:0xfff4d9,fog:false}),-20,36,-58,false);moon.receiveShadow=false;
 return {root,obstacles,spawn,limit,treeCount:trees.length,lampCount:lamps.length};
}
