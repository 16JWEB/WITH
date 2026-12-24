
import { COIN_ICON } from './with-coin-effects.js?v=2';
import {createFieldCoinFaceTexture} from './firestarter-preview-coins.js?v=1';
import { SLED_SECONDS,SLED_STATION,SLED_COIN_CAP,SLED_MOUND_COUNT,SLED_SPECIAL_PICKUP_TIME } from './winter-sled-admin.mjs?v=15-double-speed-half-payout';
import {SLED_HALF_WIDTH,SLED_FINISH,SLED_WALK_EXIT,trailPoint} from './winter-sled-layout.mjs?v=3-gondola2';
export {SLED_HALF_WIDTH,SLED_FINISH,SLED_WALK_EXIT};
export const SLED_COURSE_POINTS=Object.freeze(Array.from({length:13},(_,i)=>Object.freeze(trailPoint(i/12))));
export function courseProgress(seconds){
 const p=Math.max(0,Math.min(1,seconds/SLED_SECONDS));
 return p-.17*Math.sin(2*Math.PI*p)/(2*Math.PI);
}
export function makeCourseSampler(T){
 const curve=new class extends T.Curve{getPoint(t,target=new T.Vector3()){return target.set(...trailPoint(t));}};
 curve.arcLengthDivisions=350;curve.updateArcLengths();
 function sample(seconds,lateral=0){
  const p=courseProgress(seconds),point=curve.getPointAt(p),tangent=curve.getTangentAt(p),flat=Math.hypot(tangent.x,tangent.z);
  const fx=tangent.x/flat,fz=tangent.z/flat,rx=-fz,rz=fx;
  return {x:point.x+rx*lateral*SLED_HALF_WIDTH,y:Math.max(.075,Math.min(SLED_STATION.topFloor-.18,point.y)),z:point.z+rz*lateral*SLED_HALF_WIDTH,fx,fz,rx,rz,heading:Math.atan2(fx,fz),pitch:Math.atan2(-tangent.y,flat)};
 }
 return {sample,length:curve.getLength()};
}
export function buildSledCourse(T,{fast=false,values=false}={}){
 const root=new T.Group();root.name='Real snowy slalom course';
 const sampler=makeCourseSampler(T),{sample}=sampler;
 const snow=new T.MeshStandardMaterial({color:0xe7f2ff,roughness:.87}),bank=new T.MeshStandardMaterial({color:0xd6e4f5,roughness:.96}),edge=new T.MeshStandardMaterial({color:0xbad2e9,roughness:.9}),red=new T.MeshStandardMaterial({color:0xb43d3d,roughness:.52}),wood=new T.MeshStandardMaterial({color:0x613e2b,roughness:.8}),rail=new T.MeshStandardMaterial({color:0x384458,metalness:.55,roughness:.35});
 const points=[],indices=[],sections=240;
 // Solid snow trail: flat riding surface, beveled banks and sloping skirts all the way to ground.
 const cross=[[-1.75,0],[-1.44,.22],[-1.27,0],[1.27,0],[1.44,.22],[1.75,0]];
 for(let i=0;i<=sections;i++)for(const [w,h] of cross){const p=sample(i/sections*SLED_SECONDS,w);points.push(p.x,Math.abs(w)>1.7?.025:p.y+h,p.z);}
 for(let i=0;i<sections;i++)for(let j=0;j<cross.length-1;j++){const a=i*cross.length+j,b=a+cross.length;indices.push(a,a+1,b,a+1,b+1,b);}
 const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(points,3));geom.setIndex(indices);geom.computeVertexNormals();
 for(let i=0;i<sections;i++)for(let j=0;j<5;j++)geom.addGroup((i*5+j)*6,6,j===2?0:j===1||j===3?2:1);
 geom.clearGroups(); // Combine the small strips into three efficient draw calls.
 const sorted=[];for(const material of [0,1,2]){const start=sorted.length;for(let i=0;i<sections;i++)for(let j=0;j<5;j++)if((j===2?0:j===1||j===3?2:1)===material)sorted.push(...indices.slice((i*5+j)*6,(i*5+j)*6+6));geom.addGroup(start,sorted.length-start,material);}
 geom.setIndex(sorted);geom.computeVertexNormals();
 const trail=new T.Mesh(geom,[snow,bank,edge]);trail.name='Snow slope surface and banks';trail.receiveShadow=true;trail.castShadow=true;root.add(trail);
 const boxGeo=new T.BoxGeometry(1,1,1);
 function box(parent,w,h,d,x,y,z,m){const o=new T.Mesh(boxGeo,m);o.scale.set(w,h,d);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
 // Clearly visible safety markers along the route; keep the landing terrace uncluttered.
 for(let at=3;at<=29;at+=1.65)for(const side of [-1,1]){
  const p=sample(at,side*1.42),g=new T.Group();g.position.set(p.x,p.y,p.z);g.rotation.y=p.heading;root.add(g);
  box(g,.12,.76,.12,0,.38,0,wood);box(g,.35,.24,.09,side*.11,.64,0,side>0?red:edge);
 }
 // Continuous side rail follows the track, not the playable pickup lanes.
 const rails=new T.InstancedMesh(boxGeo,wood,2*40),transform=new T.Object3D();let ri=0;
 for(const side of [-1,1])for(let i=0;i<40;i++){
  const a=sample(i/40*SLED_SECONDS,side*1.44),b=sample((i+1)/40*SLED_SECONDS,side*1.44);
  const dir=new T.Vector3(b.x-a.x,b.y-a.y,b.z-a.z);
  transform.position.set((a.x+b.x)/2,(a.y+b.y)/2+.86,(a.z+b.z)/2);transform.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),dir.clone().normalize());transform.scale.set(.13,.16,dir.length()+.07);transform.updateMatrix();rails.setMatrixAt(ri++,transform.matrix);
 }
 rails.instanceMatrix.needsUpdate=true;rails.computeBoundingSphere();rails.castShadow=true;rails.receiveShadow=true;rails.name='Continuous sled course side rails';root.add(rails);
 const finish=sample(SLED_SECONDS);
 for(const side of [-1,1]){const p=sample(SLED_SECONDS-.25,side*1.08);const g=new T.Group();g.position.set(p.x,p.y,p.z);g.rotation.y=p.heading;root.add(g);box(g,.16,2.7,.16,0,1.35,0,wood);}
 const finishMark=new T.Group();finishMark.position.set(finish.x,finish.y+.025,finish.z);finishMark.rotation.y=finish.heading;root.add(finishMark);
 for(let i=0;i<10;i++)for(let j=0;j<2;j++)box(finishMark,.65,.025,.40,(i-4.5)*.65,0,(j-.5)*.4,(i+j)%2?edge:snow);
 const sled=new T.Group();sled.name='Rideable wooden snow sled';root.add(sled);sled.visible=false;const chassis=new T.Group();sled.add(chassis);
 // Low slatted seat and twin runners. The front tips curve upward.
 for(const x of [-.57,.57]){box(chassis,.12,.12,2.0,x,.09,-.04,rail);const tip=box(chassis,.12,.12,.42,x,.20,1.08,rail);tip.rotation.x=-.58;for(const z of [-.62,.55])box(chassis,.12,.22,.14,x,.22,z,wood);}
 for(let i=0;i<7;i++)box(chassis,1.36,.12,.26,0,.36,(i-3)*.28,i%2?wood:red);
 box(chassis,1.40,.14,.12,0,.42,-.99,red);
 const gold=new T.MeshStandardMaterial({color:0xe4a32c,roughness:.37,metalness:.35}),rim=new T.MeshStandardMaterial({color:0xffd66d,roughness:.46,metalness:.2});
 const faceAsset=createFieldCoinFaceTexture(T,COIN_ICON,{onError:error=>console.warn('Sled coin face',error)}),texture=faceAsset.texture;
 const face=new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,toneMapped:false,side:T.FrontSide});
 const specialMaterials=new Map([[1,{gold,rim,face,asset:faceAsset}]]);if(values){for(const [v,c,r] of [[10,0x9260ca,0xe4c8ff],[50,0xd74d64,0xffb4c3],[100,0xb2cfee,0xf0efff]]){const asset=createFieldCoinFaceTexture(T,'./with-coin-sled-'+v+'.svg?v=1',{onError:error=>console.warn('Sled value coin face',error)});specialMaterials.set(v,{gold:new T.MeshStandardMaterial({color:c,roughness:.37,metalness:.35}),rim:new T.MeshStandardMaterial({color:r,roughness:.46,metalness:.2}),face:new T.MeshBasicMaterial({map:asset.texture,transparent:true,depthWrite:false,toneMapped:false,side:T.FrontSide}),asset});}}
 const disk=new T.CylinderGeometry(.36,.36,.115,32);disk.rotateX(Math.PI/2);const ring=new T.TorusGeometry(.334,.026,8,32),faceGeo=new T.PlaneGeometry(.72,.72);
 const moundGeo=new T.SphereGeometry(1,16,10),items=new T.Group();items.name='Slalom pickups: original WITH COIN faces';root.add(items);items.visible=false;
 const visuals=[],placements=[],coinPool=[],moundPool=[];
 function coin(){
  const g=new T.Group(),d=new T.Mesh(disk,gold);g.add(d);d.userData.part='gold';for(const side of [-1,1]){const r=new T.Mesh(ring,rim);r.userData.part='rim';r.position.z=side*.063;g.add(r);const f=new T.Mesh(faceGeo,face);f.userData.part='face';f.position.z=side*.073;if(side<0)f.rotation.y=Math.PI;g.add(f);}g.scale.setScalar(1.4);return g;
 }
 for(let i=0;i<SLED_COIN_CAP;i++){const g=coin();items.add(g);coinPool.push(g);}
 for(let i=0;i<(fast?0:SLED_MOUND_COUNT);i++){const g=new T.Mesh(moundGeo,snow);g.scale.set(.85,.56,.78);items.add(g);moundPool.push(g);}
 function begin(round){items.visible=true;sled.visible=true;let ci=0,mi=0;for(const [i,o] of round.objects.entries()){const g=o.coin?coinPool[ci++]:moundPool[mi++],p=sample(o.at,o.x);if(o.coin){const mat=specialMaterials.get(o.value??1)||specialMaterials.get(1);for(const mesh of g.children)mesh.material=mat[mesh.userData.part];g.userData.value=o.value??1;g.scale.setScalar(o.value>1?1.65:1.4);}visuals[i]=g;placements[i]=p;g.position.set(p.x,p.y+(o.coin?1.05:.20),p.z);g.rotation.y=p.heading+Math.PI;g.visible=o.at<=15;}}
 function update(round){const p=sample(round.t,round.x);sled.position.set(p.x,p.y+.02,p.z);sled.rotation.y=p.heading;chassis.rotation.x=p.pitch;chassis.rotation.z=round.stun?Math.sin(round.t*31)*.07:0;for(const [i,o] of round.objects.entries()){const g=visuals[i],at=placements[i];g.visible=!o.hit&&o.at>=round.t-(o.value>1?SLED_SPECIAL_PICKUP_TIME:.25)&&o.at<=round.t+15;if(o.coin&&g.visible){g.position.y=at.y+1.05+.07*Math.sin(round.t*3+i);g.rotation.y=at.heading+Math.PI+.55*Math.sin(round.t*2+i*.3);}}return p;}
 function reset(){items.visible=false;sled.visible=false;}
 return {root,sample,begin,update,reset,sled,length:sampler.length,finish,get coinFaceReady(){return [...specialMaterials.values()].every(m=>m.asset.ready);},get coinCount(){return coinPool.length;}};
}
