import {createAdaptiveGrasp} from './adaptive-grasp.mjs';
import {createPalmAlignment} from './palm-alignment.mjs';
import {createInteractionFrames} from './interaction-frames.mjs';
import {ikMath} from './limb-ik.mjs';
function verify(make){
 let n=0;const check=(v,s)=>{if(!v)throw Error(s);n++;};
 const alignment={plan:s=>({request:{side:s.side,anchor:s.x}})};
 const grasp={solve:({requests,pose})=>{const reports=Object.fromEntries(requests.map(r=>[r.side,{status:r.anchor===0?"proxy-ready":"grip-unmet",residual:{positionM:0,rotationDeg:0},gaps:{index:r.anchor},proxyCollisionWithinTolerance:r.anchor!==-1}]));return {pose,reports,allProxyGraspsReady:requests.every(r=>r.anchor===0)};}};
 const e=make({alignment,grasp});
 for(let i=1;i<=360;i++){
 const hands=[{side:"L",samples:[{x:i/1000},{x:-1},{x:0}]},{side:"R",samples:[{x:0}]}],pose={a:[0,0,0,1]};
 const r=e.solve({object:{},hands,pose});check(r.selectedIndex===2,"ready");check(r.allProxyGraspsReady,"ready status");check(r.diagnostics.length===3,"count");check(r.pose===pose&&!r.attachmentAuthorized,"scope");
 const b=e.solve({object:{},hands,maxCandidates:2});check(b.selectedIndex===0&&b.truncated,"safe bounded selection");
 }
 return n;
}
console.log('A09c4 policy assertions:',verify(createAdaptiveGrasp));
const m=ikMath(),frames=createInteractionFrames(m),object={position:[0,0,0],rotation:[0,0,0,1],capsule:{a:[0,0,-.1],b:[0,0,.1],radius:.02}};
for(const profile of ['male','female','usagi']){
 const alignment=createPalmAlignment({profile,proportions:{palm:.08}},frames,m);
 const grasp={solve:({requests})=>({reports:Object.fromEntries(requests.map(r=>[r.side,{status:'grip-unmet',residual:{positionM:0,rotationDeg:0},gaps:{index:Math.abs(r.anchor.position[0])},proxyCollisionWithinTolerance:true}])),allProxyGraspsReady:false})};
 const r=createAdaptiveGrasp({alignment,grasp}).solve({object,hands:[{side:'L',samples:[{radial:[1,0,0]},{radial:[0,1,0]}]}]});
 if(r.selectedIndex!==1||r.allProxyGraspsReady)throw Error('anchor ranking');
}
console.log('A09c4 alignment integration: 3 synthetic profiles, grasp stub');
