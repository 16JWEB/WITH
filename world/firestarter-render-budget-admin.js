// FIRESTARTER only. Canvas backing-store reallocations can block on queued GPU
// work. Select a bounded raster budget before the media clock starts, then lock
// it for the session. Never skip, delay, rescale or rewrite the audio clock.
export function createFirestarterRenderBudget(renderer){
 let base=null,history=[];
 function observe(seconds){
  if(base!==null||!Number.isFinite(seconds)||seconds<=0)return;
  history.push(Math.min(5000,seconds*1000));if(history.length>12)history.shift();
 }
 function restore(){
  if(base!==null&&renderer.getPixelRatio()!==base)renderer.setPixelRatio(base);
  base=null;history=[];
 }
 function start(){
  if(base!==null)return false;
  base=renderer.getPixelRatio();
  const recent=history.slice(-8),ordered=recent.slice().sort((a,b)=>a-b);
  const median=ordered[Math.floor(ordered.length/2)]??0;
  const enough=recent.length>=3&&recent.filter(ms=>ms>48).length>=Math.ceil(recent.length*.75);
  const floor=Math.min(base,Math.max(.75,base*.70));
  const next=enough&&median>48?Math.max(floor,base*(median>100?.70:.85)):base;
  history=[];
  if(next!==base){renderer.setPixelRatio(next);return true;}return false;
 }
 return {observe,start,restore,get active(){return base!==null;}};
}
