import assert from 'node:assert/strict';
import {characterZoomFrame} from '../world/character-zoom-framing.mjs';
let checked=0;
for(const [id,height,width,depth,humanoid] of [['usagi',2.808,1.845,1.584,false],['leni',2.42,.94,.50,true],['felix',2.61,.96,.52,true]]){
 for(const aspect of [.45,.55,1,1.7,2.2])for(const pitch of [-.35,0,.3,.6]){
  const p={height,width,depth,humanoid,aspect,fov:58,pitch,baseY:1.08};
  const far=characterZoomFrame({...p,distance:8});
  assert.equal(far.distance,8);assert.equal(far.focusY,p.baseY);
  let last=Infinity,lastY=-Infinity;
  for(let i=0;i<=120;i++){
   const distance=8-i*.05,r=characterZoomFrame({...p,distance});
   assert(Number.isFinite(r.distance)&&Number.isFinite(r.focusY),id);
   assert(r.distance<=last+1e-9,id+' reversed zoom');
   assert(r.focusY>=lastY-1e-9,id+' reversed target');
   last=r.distance;lastY=r.focusY;checked++;
  }
  const near=characterZoomFrame({...p,distance:2});
  assert(near.focusY>height*.65&&near.distance<8,id+' close framing');
 }
}
const rock=characterZoomFrame({height:.5,width:.6,depth:.5,humanoid:false,small:true,baseY:1.08,distance:2,aspect:.45,fov:58,blend:1});assert.equal(rock.focusY,.26);
console.log('Continuous framing cases passed:',checked);
