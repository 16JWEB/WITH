// Bridge the 22.40 s source splice. Original 023 keeps walking through
// this beat; the old input stopped/accelerated both pelvis tracks here.
// Keep the exact endpoints, source audio time, Y, floor classification and
// all shoe markers on a loaded foot. The shared solver retains native lengths.
const FIRST=1326,LAST=1358,N=210;
const ease=(v)=>{v=Math.max(0,Math.min(1,v));return v*v*(3-2*v);};
const footSide=new Map([[11,0],[12,1],[13,0],[14,1],[15,0],[16,0],[17,0],[18,1],[19,1],[20,1]]);
export function bridgeNeonWalkoff(id,clip){
 if((id!=='duet-a'&&id!=='duet-b')||clip.fps!==60||clip.count<=LAST+3||clip.support?.length!==clip.count*3)return clip;
 const raw=clip.positions,out=raw.slice(),span=LAST-FIRST;
 const root=(f,c)=>(raw[f*N+27+c]+raw[f*N+30+c])*.5;
 for(const c of [0,2]){
  const p0=root(FIRST,c),p1=root(LAST,c),travel=p1-p0;
  const slope=(i)=>(root(i+2,c)-root(i-2,c))/4*span;
  let m0=slope(FIRST),m1=slope(LAST);
  if(c===0){ // lateral exit must remain monotone in the authored direction
   if(!travel)continue;
   m0=Math.max(0,Math.min(2.5,m0/travel))*travel;
   m1=Math.max(0,Math.min(2.5,m1/travel))*travel;
   const sum=Math.hypot(m0/travel,m1/travel);if(sum>3){m0*=3/sum;m1*=3/sum;}
  }
  for(let f=FIRST+1;f<LAST;f++){
   const t=(f-FIRST)/span,t2=t*t,t3=t2*t;
   const goal=(2*t3-3*t2+1)*p0+(t3-2*t2+t)*m0+(-2*t3+3*t2)*p1+(t3-t2)*m1;
   const dx=goal-root(f,c);
   for(let j=0;j<70;j++){
    const s=footSide.get(j),support=s===undefined?0:clip.support[f*3+s]/255;
    const loaded=ease((support-.25)/.51);
    const follow=s===undefined?1:j===11||j===12?1-.55*loaded:1-loaded;
    const i=f*N+j*3+c;
    out[i]=Math.round(raw[i]+dx*follow);
   }
  }
 }
 return {...clip,positions:out};
}
export const NEON_WALKOFF_BRIDGE=Object.freeze({start: FIRST, end: LAST});
