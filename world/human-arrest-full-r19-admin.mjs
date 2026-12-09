// Full-length REVIEW candidate. Existing 10Hz reference identity is unverified
// outside the annotated exception. Never describe resampling as new inference.
import {donorSample,donorAnchors} from './human-arrest-donor-r16-admin.mjs?v=18';
const FIRST=774,LAST=885,FADE=6;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const mix=(a,b,t)=>a+(b-a)*t;
const mid=(a,b)=>a.map((v,k)=>(v+b[k])/2);
const hip=p=>mid(p[6],p[9]);
const torso=p=>{const a=mid(p[0],p[3]),b=hip(p);return Math.hypot(a[0]-b[0],a[1]-b[1]);};
const median=a=>a.slice().sort((a,b)=>a-b)[Math.floor(a.length/2)];
export function donorWeightAt(f){
 if(f<FIRST||f>LAST)return 0;
 const t=clamp(Math.min((f-FIRST)/FADE,(LAST-f)/FADE),0,1);
 return t*t*(3-2*t);
}
export function composeFullR19(data){
 const source=data.frames,rows=[];let i=0;
 for(let f=0;f<1236;f++){
  while(i+1<source.length&&source[i+1].frame<=f)i++;
  const a=source[i],z=source[Math.min(i+1,source.length-1)];
  const u=z.frame===a.frame||a.frame<350&&z.frame>=350?0:(f-a.frame)/(z.frame-a.frame);
  rows.push({frame:f,points:a.points.map((p,j)=>p.map((v,k)=>mix(v,z.points[j][k],u))),flags:a.flags.map((v,j)=>u===0?v:Math.max(1,v,z.flags[j])),provenance:u===0?'legacy_10hz_candidate':'legacy_interpolation'});
 }
 const neighbor=rows.filter(r=>((r.frame>=744&&r.frame<774)||(r.frame>885&&r.frame<=915))&&[0,3,6,9].every(j=>r.flags[j]!==2)).map(r=>torso(r.points)).filter(v=>v>10);
 const donorTorso=median(donorAnchors.filter(r=>!r.uncertain).map(r=>torso(r.points)));
 const ratio=clamp((neighbor.length?median(neighbor):torso(rows[FIRST].points))/Math.max(1,donorTorso),.4,2.5);
 const firstHip=hip(rows[FIRST].points),lastHip=hip(rows[LAST].points),d0=hip(donorSample(FIRST).points),d1=hip(donorSample(LAST).points);
 // Preserve relative hip movement but align the donor's camera position to
 // the primary candidate at both ends. No cross-person palm data is used.
 for(let f=FIRST;f<=LAST;f++){
  const w=donorWeightAt(f);if(w<=0)continue;
  const t=(f-FIRST)/(LAST-FIRST),r=rows[f],d=donorSample(f);
  const shift=firstHip.map((v,k)=>mix(v,lastHip[k],t)-ratio*mix(d0[k],d1[k],t));
  const p=d.points.map(x=>x.map((v,k)=>clamp(v*ratio+shift[k],-250,k===0?1500:950)));
  r.points=r.points.map((x,j)=>x.map((v,k)=>mix(v,p[j][k],w)));
  r.flags=r.flags.map((v,j)=>w<1?2:Math.max(1,d.flags[j]));
  r.provenance=w<1?'donor_transition_estimate':'user_marked_donor_estimate';
 }
 return {...data,frames:rows};
}
