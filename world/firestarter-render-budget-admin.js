// FIRESTARTER-only raster budget. Avoid reallocating the WebGL drawing buffer
// during the authoritative 16-second audio clock. Use recent idle frame times.
export function createFirestarterRenderBudget(renderer){
 let base=null,history=[],selected=null;
 function observe(seconds){
  if(base!==null||!Number.isFinite(seconds)||seconds<=0||seconds>10)return;
  history.push(seconds*1000);if(history.length>12)history.shift();
 }
 function start(){
  if(base!==null)return false;
  base=renderer.getPixelRatio();selected=base;
  const recent=history.slice(-6);
  if(recent.length>=3&&recent.filter(ms=>ms>48).length>=Math.ceil(recent.length*.67)){
   const median=[...recent].sort((a,b)=>a-b)[Math.floor(recent.length/2)];
   selected=Math.max(Math.min(base,Math.max(.75,base*.70)),base*(median>100?.70:.85));
  }
  if(selected<base-1e-6){renderer.setPixelRatio(selected);return true;}
  return false;
 }
 function restore(){
  if(base!==null&&renderer.getPixelRatio()!==base)renderer.setPixelRatio(base);
  base=null;selected=null;history=[];
 }
 return {observe,start,restore,get active(){return base!==null;}};
}
