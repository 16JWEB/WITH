// Admin-only visual adapter. Reuses the live 67-bone animation rig, never
// modifies motion data. Browser playback fails closed instead of using an old mesh.
import {attachJuniV3Preview as legacy} from './juni-v3-arrest-retarget-admin.mjs?v=2';
let template=null,loadError=null,visualStage=null;
export async function prepareJuniAnime(){
 if(template)return true;
 if(typeof window==='undefined')return false;
 try{
  const url=new URL('./assets/juni-anime/current.glb',import.meta.url);
  const response=await fetch(url,{cache:'no-cache'});
  if(!response.ok)throw Error('new JUNI asset HTTP '+response.status);
  const manifestResponse=await fetch(new URL('./assets/juni-anime/manifest.json',import.meta.url),{cache:'no-cache'});
  if(!manifestResponse.ok)throw Error('JUNI manifest missing');
  const manifest=await manifestResponse.json();
  const match=/^WITH-ANIME-A-BODY-(\d+)$/.exec(manifest.stage??'');
  if(!match||Number(match[1])<9||!(/^[a-f0-9]{64}$/.test(manifest.sha256??'')))throw Error('JUNI B9 or newer required');
  const bytes=await response.arrayBuffer(),sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
  if(sha!==manifest.sha256)throw Error('JUNI asset hash mismatch');
  const {GLTFLoader}=await import('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/loaders/GLTFLoader.js');
  const gltf=await new GLTFLoader().parseAsync(bytes,new URL('.',url).href);visualStage='ANIME-B'+match[1]+'-preview';
  gltf.scene.updateMatrixWorld(true);template=gltf.scene;
  return true;
 }catch(e){loadError=String(e.message||e);console.warn('JUNI anime asset not ready:',loadError);return false;}
}
function role(o,k){for(let n=o;n;n=n.parent){if(n.userData?.[k])return n.userData[k];}return null;}
function attach(T,target){
 const old=target.mesh,sk=target.rig.skeleton;
 if(!template||!old?.isSkinnedMesh||sk.bones.length!==67)throw Error('Anime asset / 67-bone rig unavailable');
 const source=old.geometry,sp=source.attributes.position,si=source.attributes.skinIndex,sw=source.attributes.skinWeight;
 if(!sp||!si||!sw)throw Error('Missing source skin');
 const nodes=[],parent=old.parent,headBone=target.rig.bones.head;
 const boneId=n=>sk.bones.indexOf(target.rig.bones[n]);
 const inverseBind=old.bindMatrix.clone().invert();
 const rest=n=>{const i=boneId(n);if(i<0)throw Error('Missing bone '+n);return new T.Vector3().setFromMatrixPosition(sk.boneInverses[i].clone().invert()).applyMatrix4(inverseBind);};
 const headRest=rest('head'),headId=boneId('head'),neckId=boneId('neck');
 const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
 const ys=[[0,0],[.087,.085],[.502,(rest('shinL').y+rest('shinR').y)/2],[.865,(rest('thighL').y+rest('thighR').y)/2],[1.279,(rest('upperArmL').y+rest('upperArmR').y)/2],[1.421,headRest.y-.06]];
 for(let i=1;i<ys.length;i++)if(!(ys[i][1]>ys[i-1][1]))throw Error('Unexpected JUNI bind-space vertical hierarchy');
 function height(y){for(let i=1;i<ys.length;i++){const a=ys[i-1],b=ys[i];if(y<=b[0])return a[1]+(b[1]-a[1])*(y-a[0])/(b[0]-a[0]);}return y+headRest.y-.06-1.421;}
 const arms={};
 for(const [side,sign] of [['L',-1],['R',1]])arms[side]={
  src:[new T.Vector3(sign*.142,1.279,-.016),new T.Vector3(sign*.256,1.087,-.006),new T.Vector3(sign*.382,.893,.011)],
  dst:[rest('upperArm'+side),rest('forearm'+side),rest('hand'+side)]
 };
 function mapArm(p,side){
  const {src,dst}=arms[side];let best=null;
  for(let i=0;i<2;i++){
   const a=src[i],axis=src[i+1].clone().sub(a),len=axis.length();axis.normalize();
   const raw=p.clone().sub(a).dot(axis),u=Math.max(0,Math.min(len,raw));
   const dist=p.distanceToSquared(a.clone().addScaledVector(axis,u));
   if(!best||dist<best.dist)best={i,axis,len,raw,dist};
  }
  const {i,axis,len,raw}=best,from=src[i],to=dst[i],v=dst[i+1].clone().sub(to),l=v.length();v.normalize();
  const q=new T.Quaternion().setFromUnitVectors(axis,v);
  const off=p.clone().sub(from).addScaledVector(axis,-raw).applyQuaternion(q);
  return to.clone().addScaledVector(v,raw*l/len).add(off);
 }
 function mapped(p,rigid){
  if(rigid)return p.clone().add(new T.Vector3(0,headRest.y-1.49,0));
  const x=Math.abs(p.x),y=p.y;
  const base=new T.Vector3(p.x,height(y),p.z);
  // A-pose source arms are rotated and length-matched to the existing T-pose.
  // Blend the shoulder seam while leaving shorts and hip surfaces untouched.
  if(y>.775&&y<1.365&&x>.115){
   const center=.142+(1.279-y)*.59,near=Math.abs(x-center);
   let a=smooth((x-.115)/.080)*smooth((.115-near)/.045);
   if(y<1.06)a*=smooth((x-.22)/.07);
   if(a>0)base.lerp(mapArm(p,p.x<0?'L':'R'),a);
  }
  return base;
 }
 const cell=.045,bin=new Map(),key=(x,y,z)=>x+','+y+','+z,c=v=>Math.floor(v/cell);
 for(let i=0;i<sp.count;i++){const k=key(c(sp.getX(i)),c(sp.getY(i)),c(sp.getZ(i)));if(!bin.has(k))bin.set(k,[]);bin.get(k).push(i);}
 function weight(p,rigid){
  if(rigid)return [[headId,0,0,0],[1,0,0,0]];
  let candidates=[],a=c(p.x),b=c(p.y),d=c(p.z);
  for(let r=1;r<=4;r++){
   candidates=[];
   for(let dx=-r;dx<=r;dx++)for(let dy=-r;dy<=r;dy++)for(let dz=-r;dz<=r;dz++)for(const j of bin.get(key(a+dx,b+dy,d+dz))||[]){
    if(Math.abs(p.x)>.07&&p.x*sp.getX(j)<0)continue;
    candidates.push([(p.x-sp.getX(j))**2+(p.y-sp.getY(j))**2+(p.z-sp.getZ(j))**2,j]);
   }
   if(candidates.length>=4)break;
  }
  if(!candidates.length)throw Error('No bind weight source');
  candidates.sort((a,b)=>a[0]-b[0]);const mix=new Map();
  for(const [d,j] of candidates.slice(0,4))for(let k=0;k<4;k++){
   const i=si.getComponent(j,k),w=sw.getComponent(j,k)/Math.max(d,1e-6);
   if(w>0)mix.set(i,(mix.get(i)||0)+w);
  }
  const pairs=[...mix].sort((a,b)=>b[1]-a[1]).slice(0,4),sum=pairs.reduce((s,p)=>s+p[1],0);
  if(!Number.isFinite(sum)||sum<=0)throw Error('Invalid transferred skin weights');
  while(pairs.length<4)pairs.push([0,0]);
  return [pairs.map(p=>p[0]),pairs.map(p=>p[1]/sum)];
 }
 try{
  template.traverse(o=>{
   if(!o.isMesh)return;
   const g=o.geometry.clone(),r=role(o,'with_avatar_role'),slot=role(o,'with_avatar_slot');
   const rigid=r==='head'||r==='hair'||slot==='headwear';
   const pos=g.attributes.position,ids=[],ws=[],v=new T.Vector3();
   if(!pos){g.dispose();return;}
   // GLTFLoader uses world-space transforms for these separately exported parts.
   const linear=new T.Matrix3().setFromMatrix4(o.matrixWorld);
   g.applyMatrix4(o.matrixWorld);
   // Preserve original relative eye-expression deltas in the rigid head.
   if(rigid)for(const attr of g.morphAttributes.position||[])for(let i=0;i<attr.count;i++){
    v.fromBufferAttribute(attr,i);
    if(g.morphTargetsRelative)v.applyMatrix3(linear);
    else v.copy(mapped(v.applyMatrix4(o.matrixWorld),true));
    attr.setXYZ(i,v.x,v.y,v.z);
   }
   for(let i=0;i<pos.count;i++){
    v.fromBufferAttribute(pos,i);v.copy(mapped(v,rigid));
    if(!Number.isFinite(v.x+v.y+v.z))throw Error('Invalid mapped vertex');
    pos.setXYZ(i,v.x,v.y,v.z);
    const [ix,w]=weight(v,rigid);ids.push(...ix);ws.push(...w);
   }
   pos.needsUpdate=true;
   if(!rigid)g.computeVertexNormals();
   g.computeBoundingBox();g.computeBoundingSphere();
   g.setAttribute('skinIndex',new T.Uint16BufferAttribute(ids,4));g.setAttribute('skinWeight',new T.Float32BufferAttribute(ws,4));
   const m=new T.SkinnedMesh(g,o.material);m.name='JUNI Anime '+o.name;m.frustumCulled=false;
   if(o.morphTargetInfluences){m.updateMorphTargets();m.morphTargetInfluences.fill(0);}
   m.userData={...o.userData};parent.add(m);m.bind(sk,old.bindMatrix);m.normalizeSkinWeights();nodes.push(m);
  });
  if(nodes.length<20)throw Error('Incomplete anime visual');
  // All visual meshes use original bone matrices, no new animation tracks.
  target.group.updateMatrixWorld(true);sk.update();old.visible=false;
  let disposed=false;
  return {stage:visualStage,mesh:nodes[0],meshCount:nodes.length,measureSurface(){const v=new T.Vector3();let low=Infinity,count=0;target.group.updateMatrixWorld(true);sk.update();for(const m of nodes){const p=m.geometry.attributes.position;for(let i=0;i<p.count;i++){m.applyBoneTransform(i,v.fromBufferAttribute(p,i)).applyMatrix4(m.matrixWorld);if(!Number.isFinite(v.x+v.y+v.z))throw Error('Nonfinite visible B9 vertex');low=Math.min(low,v.y);count++;}}return {low,count};},syncHead(){},dispose(){
   if(disposed)return;disposed=true;for(const m of nodes){m.removeFromParent();m.geometry.dispose();}old.visible=true;
  }};
 }catch(e){for(const m of nodes){m.removeFromParent();m.geometry.dispose();}old.visible=true;throw e;}
}
export function attachJuniV3Preview(T,target){
 if(typeof window==='undefined')return legacy(T,target); // numeric headless tests only; not video output
 if(!template||!visualStage)throw Error('신규 JUNI 로드 실패: '+(loadError??'not prepared'));
 const model=attach(T,target);
 if(target.mesh.visible!==false){model.dispose();throw Error('기존 메쉬 표시 차단 실패');}
 return model;
}
// Browser entry points preload this once; headless legacy verification is unchanged.
if(typeof window!=='undefined')await prepareJuniAnime();
