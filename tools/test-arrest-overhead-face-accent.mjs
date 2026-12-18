import assert from 'node:assert/strict';
import {ARREST_OVERHEAD_MATCHES,overheadFaceAccent as cue} from '../world/arrest2-overhead-face-accent.mjs';
assert.deepEqual(ARREST_OVERHEAD_MATCHES,[26.8,27.6,28,30,31.2]);
assert(cue(26.8).depth>.10&&cue(28).depth<0&&cue(31.2).depth>.15);
assert(cue(28).lift>3&&cue(31.2).lift>3);
assert.equal(cue(28.24).lift,0);assert.equal(cue(31.45).lift,0);
let p=cue(0);
for(let f=0;f<2472;f++){
 const t=f/60,q=cue(t);
 assert([q.depth,q.lift,q.weight].every(Number.isFinite));
 assert(Math.abs(q.depth)<.23&&q.lift>=0&&q.lift<4&&q.weight>=0&&q.weight<=1);
 if(t<=26.67||(t>=28.23&&t<=29.84)||t>=31.49)assert.deepEqual(q,{depth:0,lift:0,weight:0});
 assert(Math.abs(p.depth-q.depth)<.04&&Math.abs(p.lift-q.lift)<1.1);
 p=q;
}
console.log('Five exact photo timestamps; timed front/back separation and two bounded chin accents; no changes outside the two phrases.');
