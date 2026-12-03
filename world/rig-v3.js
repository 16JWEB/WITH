// V3 test-only articulated short limbs, continuous tapered skin, three bones each.
export function makeLimb(T,material,{side,kind}){
 const arm=kind==='arm',length=arm?.50:.43,j1=arm?.219:.175,j2=arm?.388:.325;
 const profile=arm?[[0,0],[.08,.128],[.30,.137],[.48,.132],[.65,.126],[.76,.117],[.86,.102],[.94,.073],[1,0]]:[[0,0],[.08,.135],[.28,.146],[.45,.139],[.65,.128],[.76,.118],[.86,.103],[.94,.074],[1,0]];
 const group=new T.Group();group.name=(side<0?'L ':'R ')+kind;
 group.position.set(side*(arm?.54:.245),arm?.72:.39,arm?.015:.035);
 const bones=[new T.Bone(),new T.Bone(),new T.Bone()];
 bones[0].name=arm?'Shoulder':'Hip';bones[1].name=arm?'Elbow':'Knee';bones[2].name=arm?'Wrist':'Ankle';
 bones[1].position.y=-j1;bones[2].position.y=-(j2-j1);bones[0].add(bones[1]);bones[1].add(bones[2]);
 const pos=[],idx=[],si=[],sw=[],rows=32,segs=24,stride=segs+1;
 const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
 function weights(y){const half1=arm?.076:.085,half2=arm?.058:.065;const a=smooth((y-j1+half1)/(2*half1)),b=smooth((y-j2+half2)/(2*half2));return [1-a,a*(1-b),a*b,0];}
 function vertex(x,y,z){pos.push(x,-y,z);si.push(0,1,2,0);sw.push(...weights(y));}
 function radius(t){let k=1;while(k<profile.length-1&&t>profile[k][0])k++;const [a,r0]=profile[k-1],[b,r1]=profile[k];const q=(t-a)/(b-a);return Math.sqrt((1-q)*r0*r0+q*r1*r1);}
 vertex(0,0,0);
 for(let i=1;i<rows;i++){
  const t=i/rows,y=t*length,r=radius(t);
  for(let j=0;j<=segs;j++){const a=j/segs*Math.PI*2;const toe=arm?0:.036*smooth((t-.58)/.42);vertex(Math.cos(a)*r,y,Math.sin(a)*r*(arm?.88:1.02)+toe);}
 }
 const last=pos.length/3;vertex(0,length,arm?0:.036);
 for(let j=0;j<segs;j++)idx.push(0,1+j+1,1+j);
 for(let i=0;i<rows-2;i++)for(let j=0;j<segs;j++){const a=1+i*stride+j;idx.push(a,a+1,a+stride,a+1,a+stride+1,a+stride);}
 const bottom=1+(rows-2)*stride;for(let j=0;j<segs;j++)idx.push(bottom+j,bottom+j+1,last);
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(si,4));geo.setAttribute('skinWeight',new T.Float32BufferAttribute(sw,4));geo.setIndex(idx);geo.computeVertexNormals();
 const normals=geo.attributes.normal;
 for(let i=0;i<rows-1;i++){const a=1+i*stride,b=a+segs;const x=normals.getX(a)+normals.getX(b),y=normals.getY(a)+normals.getY(b),z=normals.getZ(a)+normals.getZ(b),l=Math.hypot(x,y,z)||1;normals.setXYZ(a,x/l,y/l,z/l);normals.setXYZ(b,x/l,y/l,z/l);}
 normals.needsUpdate=true;
 const skin=new T.SkinnedMesh(geo,material);skin.name=group.name+' skin';skin.castShadow=true;skin.receiveShadow=true;skin.frustumCulled=false;
 group.add(skin);skin.add(bones[0]);group.updateMatrixWorld(true);skin.bind(new T.Skeleton(bones));skin.normalizeSkinWeights();
 // Sample real skinned foot surface to establish floor contact in preview poses.
 const contact=new T.Vector3();
 function minY(){
  // SkinnedMesh.updateMatrixWorld refreshes the attached bindMatrixInverse; updateWorldMatrix alone does not.
  skin.updateMatrixWorld(true);
  let y=Infinity;const n=geo.attributes.position.count;for(let i=0;i<n;i++){skin.getVertexPosition(i,contact);contact.applyMatrix4(skin.matrixWorld);y=Math.min(y,contact.y);}return y;
 }
 return {group,bones,skin,minY};
}
