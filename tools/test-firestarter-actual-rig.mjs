import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from 'three';
import {createWorldRig} from '../world/world-rig-v3.js';
import {createFirestarterNeck} from '../world/firestarter-neck-admin.js';
import {createMojiriDance} from '../world/mojiri-dance-admin.js';
import {firestarterDancePose} from '../world/firestarter-dance-admin.js';
const world=await readFile(new URL('../world/index.html',import.meta.url),'utf8');
const extract=(a,b)=>{const x=world.indexOf(a),y=world.indexOf(b,x);if(x<0||y<0)throw Error(a+' missing');return world.slice(x,y);};
const builder=extract('const profile=[','const FACE=')+extract('function finishNormals(','const bodyMesh=')+extract('const earProfile=',"startupStep='캐릭터 모델';")+extract('function softPart(','const articulatedRig=')+'const articulatedRig=createWorldRig(T,rig,plush,arms,feet,{heightAt:()=>0});\n'+extract('function smoothEarRadii(','// Clone the skeleton');
const fixture=new Function('T','createWorldRig',`
const appearanceMode=9,vividAppearance=true,adminWorld=true,plush=new T.MeshStandardMaterial({color:0xffe0ac}),tailMat=plush,rig=new T.Group(),player=new T.Group(),fur=plush;player.add(rig);const appearancePalette=()=>({hex:0xffe0ac,ear:0xf3a5a2,rim:0xffd1aa});function mesh(g,m,p,x=0,y=0,z=0){const o=new T.Mesh(g,m);o.position.set(x,y,z);p.add(o);return o;}
`+builder+`
const bodyMesh=mesh(buildBody(true,false,true,true),fur,rig);const bodyGroundPoints=()=>{const points=[];for(let i=0;i<=16;i++){const y=low+(high-low)*i/16;for(let j=0;j<20;j++)points.push(bodySurface(y,j*Math.PI/10,layeredR(y),layeredD(y),true,false));}return points;};
const bodyClearance=(x,y,z,r)=>{if(y<=low||y>=high)return 0;const rx=layeredR(y),rz=layeredD(y);if(rx<.001||rz<.001)return 0;const a=Math.atan2(x/rx,z/rz),p=bodySurface(y,a,rx,rz,true,false);return Math.hypot(p[0],p[2])+r-Math.hypot(x,z);};
return {rig,player,bodyMesh,ears,limbs:articulatedRig.limbs,bodyGroundPoints,bodyClearance};`);
assert.equal(T.REVISION,'170');
const f=fixture(T,createWorldRig);const headRig=createFirestarterNeck(T,{rig:f.rig,body:f.bodyMesh,ears:f.ears}),sourceBody=f.bodyMesh.geometry;
const nodes=[f.rig,...f.limbs.flatMap(l=>[l.arm.group,l.leg.group,...l.arm.bones,...l.leg.bones]),...f.ears];
const snap=()=>nodes.map(n=>[...n.position.toArray(),...n.quaternion.toArray(),...n.scale.toArray()]),rest=snap();
const floorMeshes=()=>[f.bodyMesh,...f.ears.flatMap(e=>e.children),f.rig.getObjectByName('Tail')];
const dance=createMojiriDance(T,{...f,headRig,heightAt:()=>0,pose:firestarterDancePose,duration:16,advancedContact:true,oneShot:true,canFloor:()=>true,floorMeshes,moveRoot:(x,z)=>{f.player.position.x+=x;f.player.position.z+=z;return {x,z};},updateFloorCostumes:()=>{},isFloorCostume:()=>false});
assert.ok(dance.start());
let worst=Infinity,at=-1,maxGap=0,planted=0,maxStep=0,prev=[0,0],bad=0;const v=new T.Vector3(),inv=new T.Matrix4();let raised=0,exposed=0,distalPen=0;
function min(mesh,distal=false){let y=Infinity;const p=mesh.geometry.attributes.position;for(let j=0;j<p.count;j++){if(distal&&p.getY(j)>-.405)continue;mesh.getVertexPosition(j,v).applyMatrix4(mesh.matrixWorld);y=Math.min(y,v.y);}return y;}
for(let i=0;i<=480;i++){const t=i/30;dance.tick(1/30,1/30,t);f.player.updateMatrixWorld(true);const p=firestarterDancePose(t),feet=f.limbs.map(l=>min(l.leg.skin)),hands=f.limbs.map(l=>min(l.arm.skin,true)),y=Math.min(...feet,...hands);if(y<worst){worst=y;at=i;}if(p.handPlant>.85&&p.floor>.85){maxGap=Math.max(maxGap,...hands);planted++;}const cur=[f.player.position.x,f.player.position.z];maxStep=Math.max(maxStep,Math.hypot(cur[0]-prev[0],cur[1]-prev[1]));prev=cur;if(!snap().flat().every(Number.isFinite))bad++;inv.copy(f.rig.matrixWorld).invert();for(let j=0;j<2;j++){if(!(p.arms[j][0]>110&&p.floor===0))continue;const a=f.limbs[j].arm.skin,ap=a.geometry.attributes.position;let n=0,out=0,pen=0;for(let k=0;k<ap.count;k++){if(ap.getY(k)>-.405)continue;a.getVertexPosition(k,v).applyMatrix4(a.matrixWorld).applyMatrix4(inv);headRig.unpose(v);const d=f.bodyClearance(v.x,v.y,v.z,0);n++;if(d<=0)out++;pen+=Math.max(0,d);}raised++;exposed+=out/n;distalPen+=pen/n;}}
for(let i=0;i<40&&dance.active;i++)dance.tick(1/30,1/30,null);
assert.equal(raised,163);assert.ok(exposed/raised>.90,'raised distal vertex exposure regression');assert.ok(distalPen/raised<.005,'raised distal body penetration proxy regression');assert.equal(bad,0);assert.ok(worst>=-.001);assert.ok(planted>0&&maxGap<=.07);assert.ok(maxStep<=.025);assert.ok(!dance.active);assert.deepEqual(snap(),rest);assert.equal(f.bodyMesh.geometry,sourceBody);
console.log(JSON.stringify({three:T.REVISION,frames:481,worstLimbHeight:worst,worstFrame:at,maxPlantedHandHeight:maxGap,plantedFrames:planted,maxRootStep:maxStep,nonfiniteFrames:bad,raisedArmSamples:raised,raisedDistalExposed:exposed/raised,raisedDistalPenetration:distalPen/raised,recovered:!dance.active,bodyGeometryRestored:true}));
