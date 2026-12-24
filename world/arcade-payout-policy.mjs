// Preserve the original scoring components, scale the rounded total exactly once.
export const ROUND_CAPS=Object.freeze({
 abc:Object.freeze({practice:5,normal:90,hard:124,hell:169}),
 catch:Object.freeze({normal:338,hard:703,hell:1125}),
 alchemist:Object.freeze({normal:439,hard:914,hell:1463}),
 matching:Object.freeze({normal:338,hard:703,hell:1013})
});
export function scaleParts(parts,oldCap,cap){
 let raw=0,total=0;const scaled={};
 for(const [key,n] of Object.entries(parts)){
  raw+=n;const next=Math.round(raw*cap/oldCap);
  scaled[key]=next-total;total=next;
 }
 return {...scaled,raw:total,amount:Math.min(cap,total)};
}
// Guide only. The payout rounds the aggregate and its displayed component differences.
export function scaledRate(n,oldCap,cap){return (Math.round(n*cap/oldCap*100)/100).toString();}
