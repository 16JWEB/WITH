import {readFile} from 'node:fs/promises';
const load=async path=>import('data:text/javascript;base64,'+Buffer.from(await readFile(new URL(path,import.meta.url))).toString('base64'));
const {createFirestarterPlayback}=await load('../world/firestarter-playback-admin.js');
const {firestarterDancePose,FIRESTARTER_DURATION}=await load('../world/firestarter-dance-admin.js');
function verifyPlayback(createFirestarterPlayback,firestarterDancePose,FIRESTARTER_DURATION){
 const assert=(v,m)=>{if(!v)throw Error(m);};
 let clock=0,media=0,ready=true,startOK=true,stops=0,errors=[];
 const audio={get ready(){return ready;},start(){media=0;return startOK;},stop(){stops++;},time(){return media;}};
 const session=createFirestarterPlayback(audio,{now:()=>clock,onError:m=>errors.push(m)});
 const finite=x=>typeof x==='number'?Number.isFinite(x):!x||typeof x!=='object'||Object.values(x).every(finite);
 assert(!session.active&&session.time()===null,'initial inactive');
 ready=false;assert(!session.start()&&!session.active,'missing audio blocks dance');ready=true;
 startOK=false;assert(!session.start()&&!session.active,'failed start');startOK=true;
 assert(session.start(),'start');assert(FIRESTARTER_DURATION===16,'duration');
 for(let i=0;i<=480;i++){media=i/30;clock=i*1000/30;const t=session.time();assert(t===media,'clock frame '+i);const p=firestarterDancePose(t);assert(finite(p)&&p.arms?.length===2&&p.legs?.length===2,'pose '+i);}
 clock+=11000;assert(session.time()===16&&session.active,'natural end not stall');session.stop();assert(session.time()===null,'stop');
 assert(session.start(),'restart');media=2;assert(session.time()===2,'advance');media=1.9;assert(session.time()===2,'no backwards clock');
 clock+=9000;assert(session.time()===2&&session.active,'buffering freezes pose');clock+=1000;assert(session.time()===2&&!session.active&&errors.length===1,'stall abort');
 assert(session.start(),'restart after stall');media=3;assert(session.time()===3,'advance again');media=null;assert(session.time()===3&&!session.active&&errors.length===2,'unexpected stop abort');
 assert(session.start(),'restart after error');media=30;assert(session.time()===16,'clamp');session.stop();
 return {frames:481,nonfinite:0,errors:errors.length,checks:'missing, failed start, exact 481 frames, end, restart, monotonic, buffering, stall, unexpected stop, clamp'};
}
console.log(JSON.stringify(verifyPlayback(createFirestarterPlayback,firestarterDancePose,FIRESTARTER_DURATION)));
