// Test-only articulated limb prototype. No production-world imports or writes.
export const LIMB_SPEC=Object.freeze({armOriginal:.410,armLength:.5125,legOriginal:.168*(1+.62+.38*.48),legLength:.168*(1+.62+.38*.48)*1.15});
const clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
const ARM_PROFILE=[[0,0,0,0],[.08,.105,.107,0],[.20,.151,.143,0],[.39,.158,.151,0],[.56,.145,.139,0],[.74,.155,.149,.008],[.85,.163,.153,.015],[.94,.115,.113,.018],[1,0,0,.018]];
const LEG_PROFILE=[[0,0,0,0],[.08,.10,.10,0],[.25,.135,.132,.008],[.47,.13,.135,.018],[.64,.147,.166,.038],[.79,.167,.222,.075],[.92,.174,.228,.080],[.985,.145,.189,.080],[1,.117,.155,.080]];
function sample(profile,t){let i=1;while(i<profile.length-1&&t>profile[i][0])i++;const a=profile[i-1],b=profile[i],f=smooth((t-a[0])/(b[0]-a[0]));return a.slice(1).map((x,j)=>x+(b[j+1]-x)*f);}
export function limbWeights(t,knee,wrist){
 const a=smooth((t-(knee-.15))/.30),b=smooth((t-(wrist-.12))/.24);
 return [1-a,a*(1-b),a*b,0];
}
export function limbData(kind){
 const arm=kind==='arm',length=arm?LIMB_SPEC.armLength:LIMB_SPEC.legLength,break1=arm?.42:.40,break2=arm?.78:.76;
 const profile=arm?ARM_PROFILE:LEG_PROFILE,rows=32,segs=32,p=[],skin=[],weights=[],idx=[];
 function vertex(x,y,z,t){p.push(x,y,z);skin.push(0,1,2,0);weights.push(...limbWeights(t,break1,break2));}
 vertex(0,0,0,0);
 for(let j=1;j<=rows;j++){const t=arm?j/(rows+1):j/rows,[rx,rz,offset]=sample(profile,t);for(let i=0;i<segs;i++){const a=2*Math.PI*i/segs;vertex(Math.cos(a)*rx,-t*length,Math.sin(a)*rz+offset,t);}}
 const end=p.length/3;vertex(0,-length,profile.at(-1)[3],1);
 for(let i=0;i<segs;i++)idx.push(0,1+(i+1)%segs,1+i);
 for(let j=0;j<rows-1;j++)for(let i=0;i<segs;i++){const a=1+j*segs+i,b=1+j*segs+(i+1)%segs;idx.push(a,b,a+segs,b,b+segs,a+segs);}
 const last=1+(rows-1)*segs;for(let i=0;i<segs;i++)idx.push(last+i,last+(i+1)%segs,end);
 return {p,skin,weights,idx,length,break1,break2};
}
// Analytic two-link solution, keeping the shoulder/hip fixed and clamping unreachable targets.
export function solveJoint(T,goal,pole,l1,l2){
 const dir=goal.clone(),raw=dir.length();if(raw<1e-7)dir.set(0,-1,0);else dir.multiplyScalar(1/raw);
 const d=Math.min(l1+l2-1e-5,Math.max(Math.abs(l1-l2)+1e-5,raw)),along=(l1*l1-l2*l2+d*d)/(2*d),height=Math.sqrt(Math.max(0,l1*l1-along*along));
 const bend=pole.clone().addScaledVector(dir,-pole.dot(dir));if(bend.lengthSq()<1e-8){bend.set(0,0,1).addScaledVector(dir,-dir.z);if(bend.lengthSq()<1e-8)bend.set(1,0,0).addScaledVector(dir,-dir.x);}bend.normalize();
 const elbow=dir.clone().multiplyScalar(along).addScaledVector(bend,height),end=dir.clone().multiplyScalar(d);
 return {elbow,end,d};
}
export function createArticulatedLimb(T,rig,material,kind,side){
 const arm=kind==='arm',data=limbData(kind),geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(data.p,3));geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(data.skin,4));geo.setAttribute('skinWeight',new T.Float32BufferAttribute(data.weights,4));geo.setIndex(data.idx);geo.computeVertexNormals();geo.computeBoundingSphere();
 const skin=new T.SkinnedMesh(geo,material);skin.name=kind+' '+side;skin.position.set(side*(arm?.51:.265),arm?.77:data.length,arm?.27:.015);skin.castShadow=true;skin.receiveShadow=true;skin.frustumCulled=false;rig.add(skin);
 const root=new T.Bone(),joint=new T.Bone(),tip=new T.Bone();root.name=arm?'어깨':'골반';joint.name=arm?'팔꿈치':'무릎';tip.name=arm?'손목':'발목';
 const l1=data.length*data.break1,l2=data.length*(data.break2-data.break1);
 root.add(joint);joint.position.y=-l1;joint.add(tip);tip.position.y=-l2;skin.add(root);
 rig.updateWorldMatrix(true,true);skin.bind(new T.Skeleton([root,joint,tip]));skin.normalizeSkinWeights();
 const debugGeo=new T.SphereGeometry(.035,12,8),debugMat=new T.MeshBasicMaterial({color:0x3699ef,depthTest:false});const debug=[];
 for(const bone of [root,joint,tip]){const dot=new T.Mesh(debugGeo,debugMat);dot.renderOrder=20;dot.visible=false;bone.add(dot);debug.push(dot);}
 const down=new T.Vector3(0,-1,0),origin=skin.position.clone();
 function reset(){root.quaternion.identity();joint.quaternion.identity();tip.quaternion.identity();skin.position.copy(origin);}
 function angles(x=0,z=0,bend=0,tipX=0,tipZ=0){root.rotation.set(x,0,z);joint.rotation.set(bend,0,0);tip.rotation.set(tipX,0,tipZ);}
 function target(goal,pole,tipDirection){const result=solveJoint(T,goal.clone().sub(origin),pole,l1,l2);
  const q1=new T.Quaternion().setFromUnitVectors(down,result.elbow.clone().normalize()),q2=new T.Quaternion().setFromUnitVectors(down,result.end.clone().sub(result.elbow).normalize());
  root.quaternion.copy(q1);joint.quaternion.copy(q1.clone().invert().multiply(q2));
  tip.quaternion.identity();if(tipDirection){const q3=new T.Quaternion().setFromUnitVectors(down,tipDirection.clone().normalize());tip.quaternion.copy(q2.clone().invert().multiply(q3));}return result;
 }
 reset();return {skin,root,joint,tip,origin,l1,l2,reset,angles,target,showJoints(v){debug.forEach(d=>d.visible=v);}};
}
