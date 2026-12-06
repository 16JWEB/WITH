// FIRESTARTER stage 6: independent neck, on the original continuous mesh.
// The costume neckline is y=.72; the facial UV region is fully rigid above .99.
// No permanent topology, material, UV, bone or normal-locomotion changes.
export const NECK_PIVOT=.72,NECK_END=.99;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),rad=Math.PI/180;
export function neckWeight(y){const t=clamp((y-NECK_PIVOT)/(NECK_END-NECK_PIVOT),0,1);return t*t*(3-2*t);}
function weightDerivative(y){const t=(y-NECK_PIVOT)/(NECK_END-NECK_PIVOT);return t>0&&t<1?6*t*(1-t)/(NECK_END-NECK_PIVOT):0;}
export function createFirestarterNeck(T,{rig,body,ears}){
 const q=new T.Quaternion(),inverse=new T.Quaternion(),e=new T.Euler(),pivot=new T.Vector3(0,NECK_PIVOT,0);
 const temp=new T.Vector3(),rotated=new T.Vector3(),base=new T.Vector3(),guess=new T.Vector3();
 const matrix=new T.Matrix4(),headNames=new Set(['Avatar · elsa-hair','Avatar · mojiri-hair','Avatar · mojiri-marker']);
 let source=null,live=null,weights=null,derivatives=null,attachments=[],angles=[0,0,0],deformed=null,firstWeighted=0;
 const orientation=new T.Quaternion();
 function start(){
  if(source)return false;
  const g=body.geometry;if(!g?.attributes?.position||!g.attributes.normal)return false;
  source=g;live=g.clone();const p=g.attributes.position;weights=new Float32Array(p.count);derivatives=new Float32Array(p.count);
  for(let i=0;i<p.count;i++){weights[i]=neckWeight(p.getY(i));derivatives[i]=weightDerivative(p.getY(i));}
  firstWeighted=0;while(firstWeighted<weights.length&&!weights[firstWeighted])firstWeighted++;deformed=null;
  live.attributes.position.setUsage(T.DynamicDrawUsage);live.attributes.normal.setUsage(T.DynamicDrawUsage);
  if(!live.boundingSphere)live.computeBoundingSphere();live.boundingSphere.radius+=.5;
  attachments=rig.children.filter(n=>headNames.has(n.name)).map(n=>({n,p:n.position.clone(),q:n.quaternion.clone()}));
  body.geometry=live;angles=[0,0,0];q.identity();inverse.identity();return true;
 }
 function point(v){
  const w=neckWeight(v.y);if(w===0)return v;
  rotated.copy(v).sub(pivot).applyQuaternion(q).add(pivot);return v.lerp(rotated,w);
 }
 // Approximate inverse of the blended neck map for limb clearance; rigid facial
 // region is exact. Iteration is bounded and avoids altering existing geometry.
 function unpose(v){
  if(!source||v.y<NECK_PIVOT-.22)return v;
  base.copy(v);guess.copy(v);
  for(let i=0;i<3;i++){temp.copy(base).sub(pivot).applyQuaternion(inverse).add(pivot);guess.copy(base).lerp(temp,neckWeight(guess.y));}
  return v.copy(guess);
 }
 function transformNode(n,p,orientation){
  n.position.copy(p).sub(pivot).applyQuaternion(q).add(pivot);
  n.quaternion.copy(orientation).premultiply(q).normalize();
 }
 function apply(values,weight=1,moveEars=true){
  if(!source)return;
  const a=[clamp(Number(values?.[0])||0,-12,12)*weight,clamp(Number(values?.[1])||0,-32,32)*weight,clamp(Number(values?.[2])||0,-10,10)*weight];
  angles=a;e.set(a[0]*rad,a[1]*rad,a[2]*rad,'YXZ');q.setFromEuler(e);inverse.copy(q).invert();
  if(!deformed||a.some((v,i)=>v!==deformed[i])){
  matrix.makeRotationFromQuaternion(q);
  const m=matrix.elements,r00=m[0],r01=m[4],r02=m[8],r10=m[1],r11=m[5],r12=m[9],r20=m[2],r21=m[6],r22=m[10];
  const p=source.attributes.position.array,n=source.attributes.normal.array,out=live.attributes.position.array,no=live.attributes.normal.array;
  for(let i=firstWeighted,j=i*3;i<weights.length;i++,j+=3){
   const w=weights[i];if(!w)continue;
   const x=p[j],y=p[j+1]-NECK_PIVOT,z=p[j+2],dx=(r00-1)*x+r01*y+r02*z,dy=r10*x+(r11-1)*y+r12*z,dz=r20*x+r21*y+(r22-1)*z;
   out[j]=x+w*dx;out[j+1]=y+NECK_PIVOT+w*dy;out[j+2]=z+w*dz;
   // Analytic normal via cofactor of the blended transform Jacobian; includes
   // the weight gradient, so the neckline is smooth without recomputing triangles.
   const d=derivatives[i],ax=1+w*(r00-1),ay=w*r10,az=w*r20,bx=w*r01+d*dx,by=1+w*(r11-1)+d*dy,bz=w*r21+d*dz,cx=w*r02,cy=w*r12,cz=1+w*(r22-1);
   const nx=n[j],ny=n[j+1],nz=n[j+2],X=nx*(by*cz-bz*cy)+ny*(cy*az-cz*ay)+nz*(ay*bz-az*by),Y=nx*(bz*cx-bx*cz)+ny*(cz*ax-cx*az)+nz*(az*bx-ax*bz),Z=nx*(bx*cy-by*cx)+ny*(cx*ay-cy*ax)+nz*(ax*by-ay*bx),len=Math.hypot(X,Y,Z)||1;
   no[j]=X/len;no[j+1]=Y/len;no[j+2]=Z/len;
  }
  live.attributes.position.needsUpdate=true;live.attributes.normal.needsUpdate=true;deformed=a.slice();
  }
  if(moveEars)for(const ear of ears){temp.copy(ear.position);orientation.copy(ear.quaternion);transformNode(ear,temp,orientation);}
  for(const item of attachments)transformNode(item.n,item.p,item.q);
 }
 function stop(){
  if(!source)return;
  for(const a of attachments){a.n.position.copy(a.p);a.n.quaternion.copy(a.q);}
  if(body.geometry===live)body.geometry=source;live.dispose();source=live=weights=derivatives=null;attachments=[];angles=[0,0,0];deformed=null;q.identity();inverse.identity();
 }
 // Elsa collision samples are in the hair's original coordinate frame.
 function toHeadLocal(v){return v.sub(pivot).applyQuaternion(inverse).add(pivot);}
 return {start,apply,stop,point,unpose,toHeadLocal,get active(){return !!source;},get angles(){return angles.slice();}};
}
