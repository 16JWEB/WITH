import {ikMath} from './limb-ik.mjs';
import {createInteractionFrames} from './interaction-frames.mjs';
import {createPalmAlignment} from './palm-alignment.mjs';
function verify(make,m,frames){
 let n=0;const check=(v,s)=>{if(!v)throw Error(s);n++;};
 for(const profile of ["male","female","usagi"])for(const side of ["L","R"])for(let i=0;i<360;i++){
 const a=i*Math.PI/180,radial=[Math.cos(a),Math.sin(a),0],object={position:[.1,.2,.3],rotation:[0,0,0,1],capsule:{a:[0,0,-.1],b:[0,0,.1],radius:.02}},p=make({profile,proportions:{palm:.08}},frames,m).plan({side,object,radial});
 const goal=p.resolved.goal,normal=m.rotate(goal.rotation,[0,-1,0]),shaft=m.rotate(goal.rotation,[side==="L"?1:-1,0,0]),r=frames.measure(goal,p.request.effectorOffset,p.resolved.contact);
 check(r.positionM<1e-10,"contact");check(r.rotationDeg<1e-6,"rotation");check(m.dot(normal,radial)<-1+1e-10,"normal");check(Math.abs(m.dot(shaft,[0,0,1]))<1e-10,"shaft");check(Math.abs(m.len(m.sub(p.resolved.approach.position,goal.position))-.03)<1e-10,"approach");
 }
 return n;
}
const m=ikMath(),frames=createInteractionFrames(m);
console.log('A09c3 palm assertions:',verify(createPalmAlignment,m,frames));
