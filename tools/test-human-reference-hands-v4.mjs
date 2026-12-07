import * as T from 'three';import assert from 'node:assert/strict';
import {createShellDance} from '../world/human-shell-dance-v1-admin.js';
import {sampleHands,FINGERS} from '../world/human-reference-hands-v4-admin.js';
const pair=createShellDance(T).createPair(),r=pair.target.rig,keys=['L','R'].flatMap(s=>FINGERS.flatMap(f=>[1,2,3].map(k=>f+k+s)));
const snap=()=>Object.fromEntries(r.skeleton.bones.map(b=>[b.name,b.quaternion.clone()]));
const pos=n=>r.bones[n].getWorldPosition(new T.Vector3());
let maxWrist=0,maxFinger=0,maxAnchor=0,minSurface=Infinity,maxLift=0;const moved=new Set();
try{
 assert.equal(keys.length,30);
 for(const side of ['L','R'])assert.equal(Object.keys(sampleHands(6.87,side).angles).length,15);
 for(let i=0;i<=516;i++){
  const t=4.25+i/120;pair.apply(t,'v4plus');const a=snap(),p=['L','R'].map(s=>pos('hand'+s)),root=pair.target.group.position.clone();
  const state=pair.apply(t,'v4hands');minSurface=Math.min(minSurface,state.low);maxLift=Math.max(maxLift,state.lift);
  for(const n of keys){const angle=a[n].angleTo(r.bones[n].quaternion);if(angle>1e-4)moved.add(n);maxFinger=Math.max(maxFinger,angle);}
  for(const s of ['L','R']){maxWrist=Math.max(maxWrist,a['hand'+s].angleTo(r.bones['hand'+s].quaternion));const j=s==='L'?0:1;const now=pos('hand'+s);now.y-=pair.target.group.position.y-root.y;maxAnchor=Math.max(maxAnchor,now.distanceTo(p[j]));}
  for(const [n,q] of Object.entries(a))if(!keys.includes(n)&&!['handL','handR'].includes(n))assert(q.angleTo(r.bones[n].quaternion)<1e-6,'non-hand pose preserved '+n);
  assert(r.skeleton.boneMatrices.every(Number.isFinite));
 }
 assert(moved.size===30,'all finger joints actually change');assert(maxFinger<28*Math.PI/180+1e-6);assert(maxWrist<9*Math.PI/180);assert(maxAnchor<1e-5);assert(minSurface>=-1e-6);
 for(const t of [0,4.25,8.55,12,16]){pair.apply(t,'v4plus');const a=snap();pair.apply(t,'v4hands');for(const [n,q] of Object.entries(a))assert(q.angleTo(r.bones[n].quaternion)<1e-6);}
 pair.apply(6.87,'v4hands');const a=snap();pair.apply(16,'v4hands');pair.apply(6.87,'v4hands');for(const [n,q] of Object.entries(a))assert(q.angleTo(r.bones[n].quaternion)<1e-6);
 console.log(JSON.stringify({moved:[...moved],samples:517,maxWrist,maxFinger,maxAnchor,minSurface,maxLift}));
}finally{pair.dispose();}
