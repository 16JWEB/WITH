// FIRESTARTER-only adaptive raster budget; never modify animation or audio time.
export function createFirestarterRenderBudget(renderer){
 let base=null,slow=0,cooldown=0,ema=0;
 const restore=()=>{if(base!==null&&renderer.getPixelRatio()!==base)renderer.setPixelRatio(base);base=null;slow=0;cooldown=0;ema=0;};
 function start(){restore();base=renderer.getPixelRatio();}
 function tick(seconds){if(base===null||!Number.isFinite(seconds)||seconds<=0)return;
  const ms=seconds*1000;ema=ema?ema*.75+ms*.25:ms;cooldown=Math.max(0,cooldown-ms);
  slow=ms>48?slow+1:0;
  const current=renderer.getPixelRatio(),floor=Math.min(base,Math.max(.75,base*.70));
  if(!cooldown&&slow>=3&&ema>48&&current>floor+1e-6){
   renderer.setPixelRatio(Math.max(floor,current*.85));slow=0;cooldown=1500;
  }
 }
 return {start,tick,restore,get active(){return base!==null;}};
}
