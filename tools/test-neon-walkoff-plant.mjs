import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {createDuetPose} from '../world/duet-motion-admin.mjs';
import {resolveDanceSkeleton} from '../world/shared-dance-retarget.mjs';
import {danceRigProfile} from '../world/dance-rig-profiles.mjs';
import {createStandingSoleSampler} from '../world/firestarter-standing-soles.mjs';
const deps=process.argv[2];
const imp=s=>import(pathToFileURL(path.join(deps,'three',s)).href);
const T=await imp('build/three.module.js'),{MMDLoader}=await imp('examples/jsm/loaders/MMDLoader.js'),{unzipSync}=await imp('examples/jsm/libs/fflate.module.js');
globalThis.fetch=async u=>{const p=new URL(u);p.search='';return new Response(fs.readFileSync(fileURLToPath(p)));};
const ab=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
for(const [avatar,file] of [['felix','Summer Fest_Felix.zip'],['leni','Leni.zip']]){
 const zip=unzipSync(fs.readFileSync(new URL('../world/assets/character-test/'+file,import.meta.url)));
 const loader=new MMDLoader(), data=loader._getParser().parsePmx(ab(zip[Object.keys(zip).find(x=>x.toLowerCase().endsWith('.pmx'))]),true);
 loader.meshBuilder.materialBuilder.build=()=>data.materials.map(m=>new T.MeshBasicMaterial({name:m.name}));
 for(const id of ['duet-a','duet-b']){
  const out=[];
  const samples=id==='duet-a'?[[1,22.40,22.48],[0,22.65,22.84],[1,22.99,23.16]]:[[1,22.43,22.85],[0,22.98,23.24]];
  for(const walkoffPlant of [false,true]){
   const rig=loader.meshBuilder.build(data,''),world=new T.Group(),actor=new T.Group(),carrier=new T.Group();
   world.add(actor);actor.add(carrier);carrier.add(rig);actor.scale.setScalar(.9);carrier.scale.setScalar(.14);world.updateMatrixWorld(true);
   const {mapping:m}=resolveDanceSkeleton(rig,danceRigProfile(avatar).mapping);
   const feet=['footL','footR'].map(s=>m[s]);
   const sole=createStandingSoleSampler(T,rig,feet.map(ankle=>({ankle})),{syncAttachedBind:true});
   const pose=await createDuetPose(T,{id,original:rig,characterId:avatar,neonPolish:true,walkoffPlant,groundHeightAt:()=>0,floorRoot:carrier});
   const gl=[];
   if(walkoffPlant&&id==='duet-b'){
    // Test the full release, not just the visually static loaded ankle.
    // A strong anchor alone improved slide but caused a large knee snap.
    const scan=[];
    function sample(f){
     pose.apply(f/60);world.updateMatrixWorld(true);
     const shin=m.shinR.getWorldQuaternion(new T.Quaternion());
     return {shin,feet:feet.flatMap((foot,i)=>[...foot.getWorldPosition(new T.Vector3()),sole(i)])};
    }
    for(let f=1320;f<=1420;f++)scan.push(sample(f));
    let maxKneeDegrees=0;
    for(let i=1;i<scan.length;i++)maxKneeDegrees=Math.max(maxKneeDegrees,scan[i].shin.angleTo(scan[i-1].shin)*180/Math.PI);
    assert(maxKneeDegrees<=6.2,'B knee snaps between stance and swing');
    for(const f of [1376,1346,1394,1364,1340,1401]){
     const poseAt=sample(f),linear=scan[f-1320];
     assert(poseAt.shin.angleTo(linear.shin)<1e-6,'B knee differs when seeking');
     assert(poseAt.feet.every((x,i)=>Math.abs(x-linear.feet[i])<1e-7),'B feet differ when seeking');
    }
    console.log(JSON.stringify({avatar,id,maxKneeDegrees,seekStable:true}));
   }
   for(const [i,a,b] of samples){
    const data=[];
    for(let f=Math.ceil(a*60);f<=Math.floor(b*60);f++){
     pose.apply(f/60);world.updateMatrixWorld(true);
     const p=feet[i].getWorldPosition(new T.Vector3());data.push([sole(i)*1e3,p.x*1e3,p.z*1e3]);
    }
    const sorted=data.map(v=>Math.abs(v[0])).sort((a,b)=>a-b);
    gl.push({avg:sorted.reduce((a,b)=>a+b,0)/sorted.length,p95:sorted[Math.floor(sorted.length*.95)],penetration:Math.min(...data.map(v=>v[0])),step:Math.max(...data.slice(1).map((x,j)=>Math.hypot(x[1]-data[j][1],x[2]-data[j][2])))});
   }
   pose.dispose();rig.geometry.dispose();rig.skeleton.dispose();out.push(gl);
  }
  for(let k=0;k<out[0].length;k++){const a=out[0][k],b=out[1][k];assert(b.p95<5,'Planted sole leaves floor');assert(b.penetration>=-2,'Sole under floor');assert(b.step<a.step,'Ankle slide did not improve');if(id==='duet-b'&&k===0)assert(b.step<5,'First B stance still slides');}
  console.log(JSON.stringify({id,avatar,before:out[0],after:out[1]}));
 }
}
