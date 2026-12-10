import assert from 'node:assert/strict';
import {createProfile} from './profiles.mjs';
import {createSkeleton} from './skeleton.mjs';
import {createMotionSchema} from './motion-schema.mjs';
import {motionInterpolation,createMotionSampler} from './motion-sampler.mjs';
import {createMotionSync,createSyncTransport} from './motion-sync.mjs';
function verifySync(make,transport){
 let n=0,max=0;const check=(v,s)=>{if(!v)throw Error(s);n++;};
 const s=make({duration:16,audioOffset:.125,audioScale:1.001,audioDuration:17,events:[{id:"start",type:"cue",time:0},{id:"a",type:"hit",time:1},{id:"b",type:"hit",time:1},{id:"end",type:"cue",time:16}],beats:[{time:0,beat:0},{time:4,beat:8},{time:8,beat:14},{time:16,beat:30}]});
 for(const fps of [30,60,120,240]){
  const t=transport(s);t.play(100);let e=[];
  for(let i=0;i<=16*fps;i++){
   const r=t.tick(100+i/fps),expected=i/fps,err=Math.abs(r.time-expected);max=Math.max(max,err);
   check(err<1e-8,"clock drift");check(Math.abs(r.audio.rawTime-(.125+expected*1.001))<1e-8,"offset scale");
   check(Math.abs(s.motionAtAudio(r.audio.rawTime).time-r.time)<1e-8,"clock inverse");e.push(...r.events.map(x=>x.id));
  }
  // Floating-point accumulated endpoint may fall just below duration; next clock tick settles it.
  e.push(...t.tick(117).events.map(x=>x.id));
  check(e.join(",")==="start,a,b,end","events once in stable order");
 }
 const t=transport(s);t.play(0);t.tick(1);t.pause(1.5);check(t.tick(5).time===1.5,"paused");
 t.setRate(5,2);t.play(5);check(t.tick(6).time===3.5,"rate change");
 const seek=t.seek(6,0);check(seek.events.length===0&&seek.discontinuity,"seek suppresses replay");check(t.tick(6.5).events.map(x=>x.id).join(",")==="a,b","events after seek");
 const a=t.state().audio.time;check(t.recommendAudio(a+.01).action==="keep","deadband");check(t.recommendAudio(a+.08).rate<2*1.001,"ahead slow");check(t.recommendAudio(a-.08).rate>2*1.001,"behind accelerate");check(t.recommendAudio(a+.2).action==="seek","hard drift");
 check(s.beatAt(2).beat===4&&s.beatAt(6).beat===11&&s.beatAt(6).bpm===90,"variable beat grid");
 const pre=make({duration:2,audioOffset:-.5,audioDuration:1});check(pre.audioAt(0).phase==="pre-roll"&&pre.audioAt(0).time===0,"negative offset");check(pre.audioAt(2).phase==="ended","audio end");
 let bad=false;try{t.tick(0);}catch{bad=true;}check(bad,"monotonic clock");
 return {checks:n,maxClockErrorSeconds:max};
}
const pure=verifySync(createMotionSync,createSyncTransport);let n=pure.checks;
const check=(v,s)=>{assert.ok(v,s);n++;};
for(const id of ['male','female','usagi']){
 const skeleton=createSkeleton(createProfile(id)),schema=createMotionSchema(skeleton),a=value=>({value,kind:'authored',confidence:null,sourceId:'fixture'});
 const frame=(time)=>({time,root:a([time,0,0]),joints:{index2L:a([0,0,0,1])},contacts:{}});
 const clip={schema:'WITH_MOTION_V1',units:'m',axes:'RH_Y_UP_Z_FORWARD',rotation:'LOCAL_REST_DELTA_XYZW',timeUnit:'s',skeletonId:id+'-synthetic-v1',clipId:'fixture',category:'dance',sources:[{id:'fixture',kind:'synthetic',reference:'fixture',method:'generated',license:'project-authored'}],frames:[frame(0),frame(.1),frame(.2)]};
 const sampler=createMotionSampler(schema,motionInterpolation(),clip),sync=createMotionSync({duration:sampler.duration,audioOffset:.04,events:[{id:'hit',type:'beat',time:.1}]}),transport=createSyncTransport(sync);
 transport.play(0);const state=transport.tick(.1),f=sampler.sample(state.time),p=schema.framePose(f,{missingPolicy:'rest'});
 check(Math.abs(p.root[0]-.1)<1e-9,'sample and transport alignment');
 check(Math.abs(state.audio.time-.14)<1e-9&&state.events.length===1,'audio offset and cue');
 check(Number.isFinite(skeleton.forward(p.pose,p.root).index3L.position[0]),'FK playback');
 check(!transport.audioPlaybackVerified,'scope');
}
console.log('A06d sync assertions:',n,'pure:',pure);
