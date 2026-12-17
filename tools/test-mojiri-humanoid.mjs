import assert from 'node:assert/strict';
import * as T from 'three';
import {createMojiriHumanoid} from '../world/mojiri-humanoid-admin.mjs';
const bone=(parent,name,x,y,z)=>{const b=new T.Bone();b.name=name;b.position.set(x,y,z);parent.add(b);return b;};
for(const vrm of [false,true])for(const live of [false,true]){
 const p=new T.Group(),root=new T.Group(),rig=new T.Group(),src=new T.Group();p.position.set(3,2,4);p.rotation.y=.42;p.scale.setScalar(1.1);p.add(root,src);root.add(rig);root.rotation.y=.2;
 const bn=(parent,side,standard,jp,...xyz)=>bone(parent,vrm?'J_Bip_'+side+'_'+standard:jp,...xyz);
 const pelvis=bn(rig,'C','Hips','腰',0,1,0),chest=bn(pelvis,'C','Chest','上半身',0,.3,0);
 const sourceLimbs=[];
 for(const [side,j,s] of [['L','左',1],['R','右',-1]]){
  const shoulder=bn(chest,side,'UpperArm',j+'腕',s*.18,.32,0),elbow=bn(shoulder,side,'LowerArm',j+'ひじ',s*.24,-.06,0),wrist=bn(elbow,side,'Hand',j+'手首',s*.22,-.02,0);
  bn(wrist,side,'Middle1',j+'中指１',s*.14,0,0);
  const hip=bn(pelvis,side,'UpperLeg',j+'足D',s*.12,-.08,0),knee=bn(hip,side,'LowerLeg',j+'ひざD',0,-.41,.02),foot=bn(knee,side,'Foot',j+'足首D',0,-.39,-.02);
  bn(foot,side,'Toe',j+'足先EX',0,-.025,.13);
  const a=bone(src,'arm',s*.35,1,0),e=bone(a,'elbow',0,-.2,0),w=bone(e,'wrist',0,-.17,0);
  const t=bone(src,'leg',s*.1,.7,0),k=bone(t,'knee',0,-.3,0),f=bone(k,'foot',0,-.3,0);
  a.rotation.z=s*.8;k.rotation.x=s*.4;
  sourceLimbs.push({side:s,arm:{bones:[a,e,w]},leg:{bones:[t,k,f]}});
 }
 const state=()=>{const a=[];rig.traverse(o=>{if(o.isBone)a.push([...o.position,...o.quaternion,...o.scale]);});return a;};
 const lengths=()=>state().map(x=>[...x.slice(0,3),...x.slice(7)]);
 const base=state(),beforeLengths=lengths(),pos=p.position.toArray();
 const bridge=createMojiriHumanoid(T,{rig,floorRoot:root,sourceRig:live?src:null,sourceLimbs:live?sourceLimbs:null});
 assert.equal(bridge.sample(NaN),false);assert.equal(bridge.sample(.31),true);
 const one=state();assert.notDeepEqual(one,base);assert(one.flat().every(Number.isFinite));
 if(live)sourceLimbs[0].arm.bones[0].rotation.z+=.5;
 bridge.sample(.79);assert.notDeepEqual(state(),one);
 assert.deepEqual(lengths(),beforeLengths);assert.deepEqual(p.position.toArray(),pos);assert(Math.abs(root.position.y)<.4);
 bridge.restore();assert.deepEqual(state(),base);assert.equal(root.position.y,0);
 bridge.sample(1);bridge.dispose();assert.deepEqual(state(),base);
 console.log(vrm?'VRM':'PMX',live?'live':'authored fallback','passed');
}
