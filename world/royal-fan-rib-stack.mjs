// The root tang of each actual rib is a separate thin annular plate on
// the same axle, with the same rotation and depth pitch as its shaft.
export function addRoyalFanRibStack(T,{root,ribs,gold,compact}){
 const profile=new T.Shape();
 profile.moveTo(-.00145,.029);
 profile.bezierCurveTo(-.003,.020,-.008,.018,-.012,.014);
 profile.bezierCurveTo(-.016,.010,-.017,.005,-.017,-.001);
 profile.bezierCurveTo(-.017,-.014,-.010,-.022,0,-.023);
 profile.bezierCurveTo(.010,-.022,.017,-.014,.017,-.001);
 profile.bezierCurveTo(.017,.005,.016,.010,.012,.014);
 profile.bezierCurveTo(.008,.018,.003,.020,.00145,.029);
 profile.closePath();
 const bore=.00715,depth=.00155,half=depth/2;
 const hole=new T.Path();hole.absarc(0,0,bore,0,Math.PI*2,true);profile.holes.push(hole);
 const tangs=new T.ExtrudeGeometry(profile,{depth,bevelEnabled:true,bevelSize:.00023,bevelThickness:.00018,bevelSegments:1,curveSegments:compact?6:9});
 tangs.translate(0,0,-half);
 const stack=new T.InstancedMesh(tangs,gold,ribs.length);
 stack.name='Layered root tangs of the actual fan ribs';
 stack.instanceMatrix.setUsage(T.DynamicDrawUsage);
 // All tang positions stay inside this fixed envelope at all fold angles.
 stack.boundingSphere=new T.Sphere(new T.Vector3(),.053);
 const shade=new T.Color();
 for(let i=0;i<ribs.length;i++)stack.setColorAt(i,shade.setScalar(i%2?.86:1));
 root.add(stack);
 const axle=new T.Mesh(new T.CylinderGeometry(.00675,.00675,.0608,20),gold);
 axle.name='Single rivet through the fan rib stack';
 axle.rotation.x=Math.PI/2;root.add(axle);
 const dummy=new T.Object3D(),edgeBushings=[];
 for(const side of [-1,1]){
  const geo=new T.CylinderGeometry(.0117,.0117,1,20);
  const collar=new T.Mesh(geo,gold);collar.name='Axle bushing behind the gem plate';
  collar.rotation.x=Math.PI/2;root.add(collar);
  edgeBushings.push({side,collar,index:side<0?0:ribs.length-1});
 }
 function sync(){
  for(let i=0;i<ribs.length;i++){
   const rib=ribs[i];dummy.position.z=rib.position.z;dummy.rotation.z=rib.rotation.z;
   dummy.updateMatrix();stack.setMatrixAt(i,dummy.matrix);
  }
  stack.instanceMatrix.needsUpdate=true;
  for(const {side,collar,index} of edgeBushings){
   const outerFace=ribs[index].position.z+side*half;
   const plateFace=side*.0302;
   collar.scale.y=Math.abs(plateFace-outerFace);
   collar.position.z=(plateFace+outerFace)/2;
  }
 }
 return {sync};
}
