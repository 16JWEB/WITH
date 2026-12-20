// The same authenticated, same-origin admin frame boundary as the world.
export function canUseArrestEarlyPressureReview(env=globalThis){
 try{
  const w=env.window;
  return !!w&&new URLSearchParams(w.location.search).get('admin')==='1'&&
   w.parent!==w&&w.parent.location.origin===w.location.origin&&w.parent.withWorldAccess?.(w)===true;
 }catch{return false;}
}
