// Reusable, bounded ground-contact spray. Two instanced batches, no per-particle GPU allocations.
export function createDashTrail(T,scene,{winter=false,compact=false,enhanced=false,surfaceHeight=()=>0}={}){
 if(enhanced)return createEnhancedDashTrail(T,scene,{winter,compact,surfaceHeight});
 const limit=compact?80:144,rand=Math.random,range=(a,b)=>a+(b-a)*rand();
 const dummy=new T.Object3D(),color=new T.Color(),foot=new T.Vector3();
 const palette=winter?[[0xe2faff,0xb9e6ff,0xffffff,0x9dd7f4],[0xffffff,0xe7f4ff,0xd4e8fa]]:[[0x8abd48,0x65973a,0x4d812f,0xa7c85e],[0xc5a479,0xa58b65,0xb6a17a]];
 // A narrow pointed blade for grass; faceted, stretched chips for ice.
 const blade=new T.BufferGeometry();
 blade.setAttribute('position',new T.Float32BufferAttribute([-.28,-.5,0,.28,-.5,0,.22,.12,.10,0,.5,.17,-.22,.12,.06],3));
 blade.setIndex([0,1,2,0,2,4,4,2,3]);blade.computeVertexNormals();
 const chip=winter?new T.OctahedronGeometry(1,0):blade;
 if(winter)blade.dispose();
 const grain=new T.IcosahedronGeometry(1,0);
 const batches=[chip,grain].map((geo,i)=>{
  const material=new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide,transparent:i===1,opacity:i===1?.65:1,depthWrite:i===0});
  const mesh=new T.InstancedMesh(geo,material,limit);mesh.count=0;mesh.frustumCulled=false;mesh.castShadow=false;mesh.receiveShadow=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.name=i===0?(winter?'Ice chips':'Grass blades'):(winter?'Snow grains':'Earth dust');scene.add(mesh);
  return {mesh,items:Array.from({length:limit},()=>({life:0})),cursor:0};
 });
 let carry=0,lastSupport=-1;
 function spawn(batch,kind,x,z,hx,hz,strength){
  const p=batch.items[batch.cursor];batch.cursor=(batch.cursor+1)%limit;
  const side=range(-.85,.85),back=range(1.4,3.4)*(winter?1.18:1)*strength;
  p.x=x-hx*.075+hz*range(-.07,.07);p.z=z-hz*.075-hx*range(-.07,.07);p.y=surfaceHeight(p.x,p.z)+.075;
  p.vx=-hx*back+hz*side;p.vz=-hz*back-hx*side;
  p.vy=kind===0?range(.7,1.65):range(.25,.85);
  p.gravity=winter?range(3.8,5.5):range(4.7,6.2);
  p.maxLife=kind===0?range(.28,.55):range(.20,.39);p.life=p.maxLife;
  p.size=kind===0?(winter?range(.028,.065):range(.105,.20)):range(.025,.065);
  p.rx=range(0,6.28);p.ry=range(0,6.28);p.rz=range(0,6.28);p.spin=range(-10,10);
  const colors=palette[kind];p.color=colors[Math.floor(rand()*colors.length)];
 }
 function emit(dt,feet,support,dx,dz,age){
  const distance=Math.hypot(dx,dz),speed=dt>0?distance/dt:0;
  if(speed<1.2||age<.045||age>.88){carry=0;lastSupport=-1;return;}
  if(lastSupport!==support){carry=0;lastSupport=support;}
  feet[support].children[0].getWorldPosition(foot);
  // Distance based emission maintains density across frame rates and steering speeds.
  carry+=distance*(compact?9:14);
  const count=Math.min(8,Math.floor(carry));carry-=count;
  const hx=dx/distance,hz=dz/distance,strength=Math.min(1.2,.65+speed*.065);
  for(let i=0;i<count;i++){
   const along=distance*(i+.5)/Math.max(1,count),x=foot.x-hx*along,z=foot.z-hz*along;
   spawn(batches[0],0,x,z,hx,hz,strength);
   if(rand()<(winter?.80:.48))spawn(batches[1],1,x,z,hx,hz,strength);
  }
 }
 function idle(){carry=0;lastSupport=-1;}
 function update(dt){
  for(let kind=0;kind<batches.length;kind++){
   const {mesh,items}=batches[kind];let count=0;
   for(const p of items){
    if(p.life<=0)continue;p.life-=dt;if(p.life<=0)continue;
    p.vy-=p.gravity*dt;p.y+=p.vy*dt;p.x+=p.vx*dt;p.z+=p.vz*dt;
    if(p.y<surfaceHeight(p.x,p.z)+.035&&p.vy<0){p.life=0;continue;}
    const fade=Math.min(1,p.life/.13),size=p.size*fade;
    dummy.position.set(p.x,p.y,p.z);dummy.rotation.set(p.rx+p.spin*(p.maxLife-p.life),p.ry,p.rz-p.spin*.6*(p.maxLife-p.life));
    if(kind===0&&winter)dummy.scale.set(size*.60,size*1.6,size*.60);
    else if(kind===0)dummy.scale.set(size*.42,size,size*.42);
    else dummy.scale.setScalar(size);
    dummy.updateMatrix();mesh.setMatrixAt(count,dummy.matrix);mesh.setColorAt(count,color.setHex(p.color));count++;
   }
   mesh.count=count;mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
  }
 }
 function clear(){idle();for(const {mesh,items} of batches){for(const p of items)p.life=0;mesh.count=0;}}
 return {emit,update,idle,clear};
}

// Released VFX: ground slash, environmental spray, fading spark afterimage.
// Fixed pools and instancing keep the same cost envelope on every dash.
function createEnhancedDashTrail(T,scene,{winter,compact,surfaceHeight}){
 const rand=Math.random,range=(a,b)=>a+(b-a)*rand(),dummy=new T.Object3D(),color=new T.Color(),foot=new T.Vector3();
 const leaf=new T.BufferGeometry();
 leaf.setAttribute('position',new T.Float32BufferAttribute([0,-.5,0,-.30,-.12,0,-.25,.23,.04,0,.55,.10,.27,.18,.04,.29,-.13,0,0,.04,.09],3));
 leaf.setIndex([0,1,6,1,2,6,2,3,6,3,4,6,4,5,6,5,0,6]);leaf.computeVertexNormals();
 const shard=winter?new T.OctahedronGeometry(1,0):leaf;if(winter)leaf.dispose();
 const grain=new T.IcosahedronGeometry(1,0);
 // Flat tapered streak: wide at the foot, narrow behind.
 const streak=new T.BufferGeometry();
 streak.setAttribute('position',new T.Float32BufferAttribute([0,0,-1,-.30,0,.36,0,0,.58,.30,0,.36],3));streak.setIndex([0,1,2,0,2,3]);streak.computeVertexNormals();
 const star=new T.BufferGeometry();
 star.setAttribute('position',new T.Float32BufferAttribute([0,0,0,0,1,0,.13,.13,0,.72,0,0,.13,-.13,0,0,-1,0,-.13,-.13,0,-.72,0,0,-.13,.13,0],3));
 star.setIndex([0,1,2,0,2,3,0,3,4,0,4,5,0,5,6,0,6,7,0,7,8,0,8,1]);star.computeVertexNormals();
 const caps=winter?(compact?[64,24,32,48]:[112,40,56,80]):(compact?[96,64,32,32]:[168,112,56,56]);
 const colors=winter?[[0x9fe3ff,0x54c5ff,0xe0faff,0xffffff],[0xffffff,0xc7e6ff,0xeff8ff],[0x168bd7,0x36b6ec,0x79dfff],[0xffffff,0x7fdcff,0xc8f5ff]]:[[0x9cdb42,0xd4ff78,0x5ebd32,0xb3ee59],[0xe4d2a2,0xcab389,0xf2e4c0],[0xb6ed5d,0xe9ff9b],[0xf6ffbf,0xcaff73]];
 const batches=[shard,grain,streak,star].map((geometry,kind)=>{
  const luminous=kind>=2;
  const material=new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide,transparent:kind!==0,opacity:[1,winter?.28:.42,winter?.94:.70,winter?.98:.86][kind],depthWrite:kind===0,toneMapped:!luminous,...(luminous?{blending:winter&&kind===2?T.NormalBlending:T.AdditiveBlending}:{})});
  const mesh=new T.InstancedMesh(geometry,material,caps[kind]);mesh.count=0;mesh.frustumCulled=false;mesh.castShadow=false;mesh.receiveShadow=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.name=(winter?'Winter':'Meadow')+' dash '+['shards','powder','ground slash','spark afterimage'][kind];scene.add(mesh);
  return {mesh,items:Array.from({length:caps[kind]},()=>({life:0})),cursor:0};
 });
 let carry=0,trailCarry=0,lastSupport=-1;
 function spawn(kind,x,z,hx,hz,strength){
  const b=batches[kind],p=b.items[b.cursor];b.cursor=(b.cursor+1)%b.items.length;
  const side=range(-1,1),back=range(1.2,3.5)*strength;
  p.x=x-hx*.05+hz*range(-.10,.10);p.z=z-hz*.05-hx*range(-.10,.10);p.y=surfaceHeight(p.x,p.z)+(kind===2?(winter?.038:.026):kind===3?range(.12,.38):.08);
  p.vx=kind===2?0:-hx*back*(kind===3?.35:1)+hz*side;p.vz=kind===2?0:-hz*back*(kind===3?.35:1)-hx*side;
  p.vy=kind===0?range(1.05,2.2):kind===1?(winter?range(.3,.75):range(.5,1.25)):kind===3?range(.15,.7):0;
  p.gravity=kind<2?(winter?4.3:5.3):0;
  p.maxLife=kind===0?range(.38,.68):kind===1?(winter?range(.18,.30):range(.32,.52)):kind===2?(winter?range(.24,.42):range(.20,.36)):(winter?range(.32,.54):range(.26,.48));p.life=p.maxLife;
  p.size=kind===0?(winter?range(.045,.085):range(.16,.27)):kind===1?(winter?range(.035,.075):range(.06,.125)):kind===2?(winter?range(.37,.58):range(.25,.43)):(winter?range(.05,.095):range(.035,.075));
  p.rx=range(0,6.28);p.ry=range(0,6.28);p.rz=range(0,6.28);p.spin=range(-8,8);p.heading=Math.atan2(hx,hz);
  p.color=colors[kind][Math.floor(rand()*colors[kind].length)];
 }
 function emit(dt,feet,support,dx,dz,age){
  const distance=Math.hypot(dx,dz),speed=dt>0?distance/dt:0;
  if(speed<1.2||age<.045||age>.88||!feet[support]?.children[0]){idle();return;}
  if(lastSupport!==support){carry=trailCarry=0;lastSupport=support;}
  feet[support].children[0].getWorldPosition(foot);
  const hx=dx/distance,hz=dz/distance,strength=Math.min(1.2,.65+speed*.065);
  carry+=distance*(compact?13:19);trailCarry+=distance*(winter?(compact?5.4:7.2):(compact?3.4:5));
  const n=Math.min(compact?6:9,Math.floor(carry));carry=Math.min(1,carry-n);
  const trails=Math.min(3,Math.floor(trailCarry));trailCarry=Math.min(1,trailCarry-trails);
  for(let i=0;i<n;i++){
   const along=distance*(i+.5)/n,x=foot.x-hx*along,z=foot.z-hz*along;
   if(!winter||rand()<.65)spawn(0,x,z,hx,hz,strength);
   if(rand()<(winter?.30:.62))spawn(1,x,z,hx,hz,strength);
   if(rand()<(winter?.58:.29))spawn(3,x,z,hx,hz,strength);
  }
  for(let i=0;i<trails;i++){const along=distance*(i+.5)/trails;spawn(2,foot.x-hx*along,foot.z-hz*along,hx,hz,strength);}
 }
 function idle(){carry=trailCarry=0;lastSupport=-1;}
 function update(dt){
  dt=Math.max(0,Math.min(.05,Number.isFinite(dt)?dt:0));
  for(let kind=0;kind<batches.length;kind++){
   const {mesh,items}=batches[kind];let count=0;
   for(const p of items){
    if(p.life<=0)continue;p.life-=dt;if(p.life<=0)continue;
    p.vy-=p.gravity*dt;p.y+=p.vy*dt;p.x+=p.vx*dt;p.z+=p.vz*dt;
    if(kind<2&&p.y<surfaceHeight(p.x,p.z)+.035&&p.vy<0){p.life=0;continue;}
    const elapsed=p.maxLife-p.life,fade=Math.min(1,p.life/(kind>=2?.22:.16)),size=p.size*fade;
    dummy.position.set(p.x,p.y,p.z);
    if(kind===2){dummy.rotation.set(0,p.heading,0);dummy.scale.set(size*.65,1,size*2.0);}
    else if(kind===3){dummy.rotation.set(.22,p.heading+Math.PI/4,p.spin*elapsed*.18);dummy.scale.setScalar(size*(.75+.25*Math.cos(elapsed*17)));}
    else{dummy.rotation.set(p.rx+p.spin*elapsed,p.ry,p.rz-p.spin*.6*elapsed);
     if(kind===0)dummy.scale.set(size*(winter?.66:.70),size*(winter?1.65:1),size*(winter?.66:.65));
     else dummy.scale.setScalar(size*(1+elapsed*.7));
    }
    dummy.updateMatrix();mesh.setMatrixAt(count,dummy.matrix);
    color.setHex(p.color);if(kind>=2)color.multiplyScalar(fade);mesh.setColorAt(count,color);count++;
   }
   mesh.count=count;if(count){mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;}
  }
 }
 function clear(){idle();for(const {mesh,items} of batches){for(const p of items)p.life=0;mesh.count=0;}}
 return {emit,update,idle,clear};
}
