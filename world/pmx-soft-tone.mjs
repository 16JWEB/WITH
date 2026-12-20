// Shared PMX registration defaults. Bake a bounded contact-occlusion estimate
// into vertex data once. It follows the skinned mesh without a shadow pass,
// image download, changing the original texture or touching the animation.
const installed=new WeakMap();
export function estimatePmxContactAO(T,geometry){
 const p=geometry.getAttribute('position'),n=geometry.getAttribute('normal');
 if(!p||!n||p.count!==n.count)return null;
 geometry.computeBoundingBox();
 const height=geometry.boundingBox.max.y-geometry.boundingBox.min.y;
 if(!(height>1e-6))return null;
 const radius=height*.034,cell=radius,near=height*.0035;
 const cells=new Map(),key=(x,y,z)=>x+','+y+','+z;
 const points=new Float32Array(p.count*3),normals=new Float32Array(p.count*3);
 for(let i=0;i<p.count;i++){
  const k=i*3,x=p.getX(i),y=p.getY(i),z=p.getZ(i);
  points.set([x,y,z],k);normals.set([n.getX(i),n.getY(i),n.getZ(i)],k);
  const id=key(Math.floor(x/cell),Math.floor(y/cell),Math.floor(z/cell));
  let bucket=cells.get(id);if(!bucket)cells.set(id,bucket=[]);bucket.push(i);
 }
 const ao=new Float32Array(p.count),sector=new Float32Array(8);
 for(let i=0;i<p.count;i++){
  const k=i*3,x=points[k],y=points[k+1],z=points[k+2],nx=normals[k],ny=normals[k+1],nz=normals[k+2];
  const cx=Math.floor(x/cell),cy=Math.floor(y/cell),cz=Math.floor(z/cell);
  sector.fill(0);
  for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(let c=-1;c<=1;c++){
   const bucket=cells.get(key(cx+a,cy+b,cz+c));if(!bucket)continue;
   // Bound sampling even on densely tessellated characters and duplicated UV seams.
   const stride=Math.max(1,Math.ceil(bucket.length/32));
   for(let j=0;j<bucket.length;j+=stride){
    const q=bucket[j]*3,dx=points[q]-x,dy=points[q+1]-y,dz=points[q+2]-z;
    const dist=Math.hypot(dx,dy,dz);if(dist<near||dist>=radius)continue;
    const dot=(dx*nx+dy*ny+dz*nz)/dist;if(dot<=.28)continue;
    const score=(1-dist/radius)*(dot-.28)/.72;
    const s=(dx>=0?1:0)|(dy>=0?2:0)|(dz>=0?4:0);sector[s]=Math.max(sector[s],score);
   }
  }
  let contact=0;for(const v of sector)contact+=v;
  ao[i]=1-Math.min(.27,.15*contact);
 }
 const attribute=new T.Float32BufferAttribute(ao,1);
 geometry.setAttribute('pmxContactAO',attribute);return attribute;
}
export function installPmxSoftTone(T,mesh){
 const existing=installed.get(mesh);if(existing)return existing;
 const attribute=mesh.geometry.getAttribute('pmxContactAO')||estimatePmxContactAO(T,mesh.geometry);
 mesh.castShadow=true;mesh.receiveShadow=false;
 const materials=(Array.isArray(mesh.material)?mesh.material:[mesh.material]).filter(Boolean);
 const records=materials.map(material=>{
  const color=material.color?.clone(),emissive=material.emissiveIntensity;
  // Small or emissive facial features need their painted contrast, and transparent
  // eyelashes must keep the original texture and alpha behavior.
  const name=material.name||'',feature=/eye|iris|pupil|lash|brow|highlight|目|眉|睫|ハイライト/i.test(name);
  const face=/face|顔/i.test(name);
  const strength={value:feature?.22:face?.62:1},highlights={value:1};
  if(attribute&&(material.isMMDToonMaterial||material.isMeshToonMaterial||material.isMeshStandardMaterial||material.isMeshPhongMaterial)){
   const patchShader=shader=>{
    const vertexMarker='#include <begin_vertex>',fragmentMarker='#include <lights_fragment_end>';
    if(!shader.vertexShader.includes(vertexMarker)||!shader.fragmentShader.includes(fragmentMarker))return;
    shader.uniforms.pmxSoftTone=strength;shader.uniforms.pmxSoftHighlights=highlights;
    shader.vertexShader='attribute float pmxContactAO;\nvarying float vPmxContactAO;\n'+shader.vertexShader.replace(vertexMarker,vertexMarker+'\nvPmxContactAO = pmxContactAO;');
    shader.fragmentShader='uniform float pmxSoftTone;\nuniform float pmxSoftHighlights;\nvarying float vPmxContactAO;\n'+shader.fragmentShader.replace(fragmentMarker,fragmentMarker+`
     float pmxForm = max(0.0, dot(normal, normalize(vec3(-0.38,0.72,0.58))));
     float pmxOcclusion = mix(1.0,clamp(vPmxContactAO,0.73,1.0),pmxSoftTone);
     float pmxContrast = mix(1.0,0.65+0.35*pmxForm,pmxSoftTone);
     reflectedLight.indirectDiffuse *= pmxOcclusion * pmxContrast;
     reflectedLight.directDiffuse *= mix(1.0,pmxOcclusion*(0.70+0.30*pmxForm),pmxSoftTone);
     totalEmissiveRadiance *= mix(1.0,0.86+0.14*pmxForm,pmxSoftTone);
    `);
    // Compress only high linear radiance, preserving texture hue and darker
    // painted details under the existing world exposure and ACES curve.
    const outputMarker='#include <opaque_fragment>';
    shader.fragmentShader=shader.fragmentShader.replace(outputMarker,`
     float pmxPeak = max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
     float pmxCompression = 1.0/(1.0+0.95*max(0.0,pmxPeak-0.42));
     outgoingLight *= mix(1.0,pmxCompression,pmxSoftHighlights);
    `+outputMarker);
   };
   if(material.isMMDToonMaterial){
    // MMDLoader 0.170 uses a custom ShaderMaterial. Patch its owned shader
    // and uniforms directly so MMD material clones retain the same defaults.
    patchShader(material);
    if(!material.fragmentShader.includes('pmxCompression'))throw Error('Unsupported MMD toon shader');
   }else{
    const before=material.onBeforeCompile,cacheKey=material.customProgramCacheKey;
    material.onBeforeCompile=function(shader,renderer){before.call(this,shader,renderer);patchShader(shader);};
    material.customProgramCacheKey=function(){return cacheKey.call(this)+':pmx-soft-contact-v3';};
   }
   material.userData.pmxSoftTone=true;
   material.needsUpdate=true;
  }
  return {material,color,emissive,strength,highlights,baseStrength:strength.value};
 });
 const tone={apply(shadowEnabled=false){
  mesh.receiveShadow=!!shadowEnabled;
  for(const {material,color,emissive,strength,highlights,baseStrength} of records){
   if(color)material.color.copy(color).multiplyScalar(shadowEnabled?1:.88);
   if(Number.isFinite(emissive))material.emissiveIntensity=emissive*(shadowEnabled?1:.78);
   strength.value=baseStrength*(shadowEnabled?.32:1);highlights.value=shadowEnabled?.26:1;
  }
 }};
 tone.apply(false);installed.set(mesh,tone);return tone;
}
