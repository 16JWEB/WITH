import test from 'node:test';
import assert from 'node:assert/strict';
import {createArrest2FormationSession as start} from '../arrest2-formation-session.mjs';
function fixture({failBind=-1,failApply=-1}={}){
 const audio={currentTime:0,plays:0,async play(){this.plays++},pause(){},removeAttribute(){},load(){}};
 const traces=[],disposed=[],errors=[];let stopped=0,pending=null,allowed=true;
 const opts={members:['usagi','leni','felix','usagi','felix'].map((id,i)=>({id,i})),audio,canPlay:()=>allowed,onError:m=>errors.push(m),onStop:()=>stopped++,schedule:cb=>{pending=cb;return 1},cancel:()=>{pending=null},bindMember:async m=>{
  if(m.i===failBind)throw Error('bind failure');
  return {duration:41.2,apply(t){if(m.i===failApply&&t>0)throw Error('pose failure');traces.push([m.i,t]);},dispose(){disposed.push(m.i);}};
 }};
 return {opts,audio,traces,disposed,errors,get stopped(){return stopped},get pending(){return pending},deny(){allowed=false}};
}
test('five members share exactly one clock and repeat without duplicate sampling',async()=>{
 const f=fixture(),s=await start(f.opts);
 assert.equal(s.count,5);assert.equal(f.audio.plays,1);assert.equal(f.traces.length,5);
 f.audio.currentTime=12.3;assert.ok(s.tick());assert.ok(f.traces.slice(-5).every(x=>x[1]===12.3));
 const n=f.traces.length;s.tick();assert.equal(f.traces.length,n);
 f.audio.onended();assert.ok(s.gap);await f.pending();assert.equal(f.audio.plays,2);assert.equal(s.gap,false);
 s.tick();assert.ok(f.traces.slice(-5).every(x=>x[1]===0));
 s.stop();s.stop();assert.equal(f.disposed.length,5);assert.equal(f.stopped,1);
});
test('partial preparation is rolled back before audio plays',async()=>{
 const f=fixture({failBind:2});await assert.rejects(()=>start(f.opts));assert.equal(f.disposed.length,2);assert.equal(f.audio.plays,0);
});
test('runtime errors and cancellation restore all five members',async()=>{
 const f=fixture({failApply:3}),s=await start(f.opts);
 f.audio.currentTime=3;assert.equal(s.tick(),false);assert.equal(f.disposed.length,5);assert.equal(f.errors.length,1);
 const g=fixture(),t=await start(g.opts);g.deny();assert.equal(t.tick(),false);assert.equal(g.disposed.length,5);
});

test('preactivated audio resets silent preparation to the common zero frame',async()=>{
 const f=fixture();
 Object.assign(f.audio,{currentTime:8,volume:0,paused:false});
 const session=await start({...f.opts,primedPlay:Promise.resolve(null)});
 assert.equal(f.audio.currentTime,0);assert.equal(f.audio.volume,1);
 assert.equal(f.audio.plays,0);
 assert.equal(f.traces.length,5);assert.ok(f.traces.every(x=>x[1]===0));
 session.stop();assert.equal(f.disposed.length,5);
});
test('rejected audio activation rolls back all prepared members',async()=>{
 const f=fixture();
 await assert.rejects(()=>start({...f.opts,primedPlay:Promise.resolve(Error('activation denied'))}),/activation denied/);
 assert.equal(f.disposed.length,5);assert.equal(f.audio.plays,0);
});
