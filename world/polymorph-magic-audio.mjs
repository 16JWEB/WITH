// Original synthesized cues; no media downloads or background music.
const cues={
 rock:[[0,170,95,.12,'triangle'],[.08,290,120,.12,'sine']],
 tulip:[[0,440,660,.18,'sine'],[.10,660,880,.20,'sine'],[.20,880,1100,.24,'sine']],
 reveal:[[0,523,659,.24,'sine'],[.12,659,784,.26,'sine'],[.24,784,1047,.40,'sine']],
 leni:[[0,392,587,.20,'triangle'],[.12,587,880,.25,'sine']],
 felix:[[0,330,494,.16,'triangle'],[.10,494,740,.28,'sine']],
 restore:[[0,740,440,.18,'sine'],[.12,440,220,.22,'sine']],
 summon:[[0,261,392,.20,'triangle'],[.14,392,784,.35,'sine']],
 dismiss:[[0,659,330,.35,'sine']]
};
export function createMagicAudio({canPlay=()=>true,volume=.35}={}){
 let ctx=null,master=null,voices=new Set(),generation=0;
 function unlock(){if(!canPlay())return;try{if(!ctx){const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;if(!Audio)return;ctx=new Audio();master=ctx.createGain();master.gain.value=Math.max(0,Math.min(.5,volume));master.connect(ctx.destination);}if(ctx.state==='suspended')void ctx.resume().catch(()=>{});}catch{}}
 function stop(){generation++;for(const o of voices)try{o.stop();}catch{}voices.clear();}
 async function play(kind){if(!canPlay()||document.hidden||!cues[kind])return;unlock();if(!ctx)return;const token=++generation;try{if(ctx.state==='suspended')await ctx.resume();if(token!==generation||ctx.state!=='running'||!canPlay()||document.hidden)return;const now=ctx.currentTime+.015;for(const [delay,from,to,duration,type] of cues[kind]){const o=ctx.createOscillator(),g=ctx.createGain(),t=now+delay;o.type=type;o.frequency.setValueAtTime(from,t);o.frequency.exponentialRampToValueAtTime(to,t+duration);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.11,t+.025);g.gain.exponentialRampToValueAtTime(.0001,t+duration);o.connect(g);g.connect(master);voices.add(o);o.onended=()=>{voices.delete(o);o.disconnect();g.disconnect();};o.start(t);o.stop(t+duration+.01);}}catch{}}
 return {unlock,play,stop,dispose(){stop();if(ctx)void ctx.close().catch(()=>{});ctx=master=null;}};
}
