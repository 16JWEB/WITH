// Reusable, bounded ground-contact spray. Two instanced batches, no per-particle GPU allocations.
export function createDashTrail(T,scene,{winter=false,compact=false}={}){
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
  p.x=x-hx*.075+hz*range(-.07,.07);p.z=z-hz*.075-hx*range(-.07,.07);p.y=.075;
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
    if(p.y<.035&&p.vy<0){p.life=0;continue;}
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
