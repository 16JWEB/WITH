// V2-9 conservative contact diagnostic. Horizontal root correction only.
import {createV29Unlocked as createTrial} from './human-dance-v29-unlocked-admin.mjs';
export function createV29Trial(T,data){
 const trial=createTrial(T,data),t=trial.target,b=t.rig.bones,V=()=>new T.Vector3();
 const feet=new Map(data.rows.map(r=>[r.frame,r.feet??[]]));
 const states=new Map(),contacts=[];
 const sample=(f,s)=>feet.get(f)?.find(x=>x.side===s);
 // A stationary observed heel AND toe for consecutive frames is a contact proxy.
 // Only the non-jump clip; never lock during flight or across missing observations.
 for(let side=0;side<2;side++){
  let run=[];
  const flush=()=>{if(run.length>=3)contacts.push({side,start:run[0],end:run.at(-1)});run=[];};
  for(let f=350;f<=381;f++){
   const a=sample(f-1,side),c=sample(f,side);
   if(a&&c&&Math.hypot(...a.heel.map((v,i)=>v-c.heel[i]))<=4&&Math.hypot(...a.toe.map((v,i)=>v-c.toe[i]))<=4){
    if(!run.length)run.push(f-1);run.push(f);
   }else flush();
  }flush();
 }
 function foot(side){return b['foot'+(side===0?'L':'R')].getWorldPosition(V());}
 for(const [start,end] of trial.segments)for(let f=start;f<=end;f+=.25){
  const state=trial.apply(f);states.set(f,{state,p:[foot(0),foot(1)]});
 }
 const corrections=new Map();
 for(const [f,{p}] of states){
  const c=V();let total=0;
  for(const run of contacts){
   if(f<run.start||f>run.end)continue;
   const w=Math.min(1,(f-run.start)/.75,(run.end-f)/.75);
   if(w<=0)continue;
   const delta=states.get(run.start).p[run.side].clone().sub(p[run.side]);delta.y=0;
   if(delta.length()>.05)delta.setLength(.05);
   c.addScaledVector(delta,w);total+=w;
  }
  if(total>1)c.divideScalar(total);
  corrections.set(f,c);
 }
 function apply(f){
  const state=trial.apply(f),a=Math.floor(f*4)/4,z=Math.ceil(f*4)/4;
  const c=V().lerpVectors(corrections.get(a)??V(),corrections.get(z)??V(),(f-a)*4);
  t.group.position.add(c);t.group.updateMatrixWorld(true);t.rig.skeleton.update();
  return {...state,rootX:t.group.position.x,contactCorrection:c.length()};
 }
 let before=0,after=0,n=0;
 for(const run of contacts)for(let f=run.start+.25;f<=run.end;f+=.25){
  const p=states.get(f-.25).p[run.side],q=states.get(f).p[run.side];
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  before+=dist(p,q);after+=dist(p.clone().add(corrections.get(f-.25)),q.clone().add(corrections.get(f)));n++;
 }
 return {...trial,apply,contacts,slip:{before,after,pairs:n}};
}
