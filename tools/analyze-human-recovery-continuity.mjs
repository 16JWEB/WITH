import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
const D=180/Math.PI,accents=[6.87,7.18,7.53,7.79,8.01];
const mag=v=>Math.hypot(...v),sub=(a,b)=>a.map((x,i)=>x-b[i]);
const unit=q=>{const n=mag(q);assert(n>1e-9&&Number.isFinite(n));return q.map(x=>x/n);};
function omega(a,b,h){
 a=unit(a);b=unit(b);if(a.reduce((s,x,i)=>s+x*b[i],0)<0)b=b.map(x=>-x);
 const [x,y,z,w]=[-a[0],-a[1],-a[2],a[3]],[X,Y,Z,W]=b;
 const v=[w*X+x*W+y*Z-z*Y,w*Y-x*Z+y*W+z*X,w*Z+x*Y-y*X+z*W],real=w*W-x*X-y*Y-z*Z,m=mag(v);
 return m<1e-12?[0,0,0]:v.map(k=>k/m*2*Math.atan2(m,real)*D/h);
}
const pctl=(a,p)=>{a.sort((x,y)=>x-y);return a[Math.floor((a.length-1)*p)]??0;};
const zone=t=>accents.some(a=>Math.abs(t-a)<.09)?'accent':'transition';
function analyze(meta,poses){
 const {rate,count,names,stride}=meta;assert(rate>0&&count>2&&stride===names.length*10&&poses.length===count*stride);const h=1/rate;
 const stats={},events=[],rootEvents=[];
 for(let k=0;k<names.length;k++){
  const name=names[k],vel=[],acc=[],outside=[],peak=[];let prev=null;
  const q=i=>Array.from(poses.subarray(i*stride+k*10+3,i*stride+k*10+7));
  for(let i=1;i<count;i++){const t=i*h,v=omega(q(i-1),q(i),h),speed=mag(v);vel.push(speed);if(prev){const a=mag(sub(v,prev))/h;acc.push(a);(zone(t)==='transition'?outside:peak).push(a);events.push({name,t,zone:zone(t),speed,acceleration:a});}prev=v;}
  stats[name]={speedP95:pctl(vel,.95),speedMax:pctl(vel,1),accelerationP95:pctl(acc,.95),accelerationMax:pctl(acc,1),transitionAccelerationP95:pctl(outside,.95),accentAccelerationP95:pctl(peak,.95)};
 }
 let prior=null;
 for(let i=1;i<count;i++){const p=j=>Array.from(poses.subarray(j*stride,j*stride+3)),v=sub(p(i),p(i-1)).map(x=>x/h);if(prior)rootEvents.push({t:i*h,speed:mag(v),acceleration:mag(sub(v,prior))/h});prior=v;}
 const top=(xs,n=20)=>xs.sort((a,b)=>b.acceleration-a.acceleration).slice(0,n);
 return {mode:meta.mode,rate,count,stats,transitionPeaks:top(events.filter(x=>x.zone==='transition')),accentPeaks:top(events.filter(x=>x.zone==='accent')),rootPeaks:top(rootEvents,10)};
}
// Synthetic constant velocity and sign-flip invariance sanity checks.
const q=t=>[0,Math.sin(t/2),0,Math.cos(t/2)];
assert(Math.abs(omega(q(0),q(.01),.01)[1]-D)<1e-7);
assert(mag(sub(omega(q(0),q(.01),.01),omega(q(0),q(.01).map(x=>-x),.01)))<1e-7);
const dir=process.argv[2];if(!dir)throw Error('Pass path to downloaded human-recovery-evidence artifact directory');
for(const mode of ['next','v4floor','v5stable']){const meta=JSON.parse(await readFile(resolve(dir,mode+'.json'),'utf8')),b=await readFile(resolve(dir,mode+'.bin'));const a=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));console.log(JSON.stringify(analyze(meta,a),null,2));}
