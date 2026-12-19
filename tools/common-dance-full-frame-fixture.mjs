
import {resolveDanceSkeleton} from './shared-dance-retarget.mjs';
import {createStandingSoleSampler} from './firestarter-standing-soles.mjs';
import {loadDanceMaster,SHARED_DANCE_MASTERS} from './shared-dance-masters.mjs';

const sides=['L','R'],digits=['Thumb','Index','Middle','Ring','Pinky'];
const core=['pelvis','chest','head','neck',...sides.flatMap(s=>['upperArm','lowerArm','hand','thigh','shin','foot','toe'].map(n=>n+s))];
export const edges=[['pelvis','chest'],['chest','neck'],['neck','head'],...sides.flatMap(s=>[['chest','upperArm'+s],['upperArm'+s,'lowerArm'+s],['lowerArm'+s,'hand'+s],['pelvis','thigh'+s],['thigh'+s,'shin'+s],['shin'+s,'foot'+s],['foot'+s,'toe'+s]])];
const fingers=sides.flatMap(s=>digits.flatMap(d=>[1,2,3].map(i=>d+i+s)));
const mm=1e3,deg=180/Math.PI;
const len=(a,b)=>a&&b?Math.hypot(...a.map((x,i)=>x-b[i])):null;
const aq=(a,b)=>a&&b?2*Math.acos(Math.min(1,Math.abs(a.reduce((s,x,i)=>s+x*b[i],0))))*deg:null;
const xy=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
const add=(a,b,k=1)=>a.map((x,i)=>x+b[i]*k);
const sub=(a,b)=>add(a,b,-1);
const rnd=(x)=>Number.isFinite(x)?Number(x.toFixed(5)):null;
const mid=(a,b)=>a&&b?a.map((x,i)=>(x+b[i])*.5):null;
const norm=a=>Math.hypot(...a);
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
function pointSeg(p,a,b){
 if(!p||!a||!b)return Infinity;
 const d=sub(b,a),s=sub(p,a),t=Math.max(0,Math.min(1,dot(s,d)/(dot(d,d)||1)));
 return norm(sub(p,add(a,d,t)));
}
function compactMap(c,original,limbs){
 const m={pelvis:original,chest:c.native?.body??original,head:original.getObjectByName('Head')??original.getObjectByName('head')};
 for(let i=0;i<limbs.length;i++){
  const {side,arm,leg}=limbs[i];const s=side===-1||side==='L'||side==='left'?'L':side===1||side==='R'||side==='right'?'R':i===0?'L':'R';
  const [a,b,d]=arm.bones,[e,f,g,h]=leg.bones;
  Object.assign(m,{['upperArm'+s]:a,['lowerArm'+s]:b,['hand'+s]:d,['thigh'+s]:e,['shin'+s]:f,['foot'+s]:g,['toe'+s]:h});
 }
 return m;
}
function quantile(a,p){const b=a.filter(Number.isFinite).sort((x,y)=>x-y);return b.length?rnd(b[Math.floor((b.length-1)*p)]):null;}
export async function scanRig(T,context,c,id,pose,original,limbs,opts={}){
 const {clip,support}=await loadDanceMaster(id);
 const fps=Math.max(clip.fps,60),n=Math.ceil(pose.duration*fps-1e-7), compact=c.id==='usagi';
 const resolved=resolveDanceSkeleton(original);
 const m=compact?{...resolved.mapping,...compactMap(c,original,limbs??[])}:resolved.mapping;
 const usable=Object.keys(m).filter(k=>m[k]?.getWorldPosition), foot=sides.map(s=>m['foot'+s]);
 if(!foot.every(Boolean))throw Error('QA has no foot mapping: '+c.id+' '+usable.join(', '));
 c.root.updateMatrixWorld(true);
 const vec=new T.Vector3(),gq=new T.Quaternion();
 const wr=n=>n.getWorldPosition(vec).toArray();
 const B=new T.Box3().setFromObject(original,true);
 const center=wr(c.root),size=B.getSize(new T.Vector3()),h=size.y;
 if(!Number.isFinite(h)||h<=0)throw Error('QA avatar height unavailable');
 const compactSkin=compact?sides.map((s,i)=>limbs?.find(l=>l.leg.bones[2]===foot[i])?.leg?.skin):[];
 const compactBody=compact?original.getObjectByName('Sculpted seamless head and body'):null;
 const fit=compact&&compactSkin.every(x=>x?.getVertexPosition)?(i=>{
   const skin=compactSkin[i],count=skin.geometry.attributes.position.count;
   if(skin.bindMode===T.AttachedBindMode)skin.bindMatrixInverse.copy(skin.matrixWorld).invert();
   let minimum=Infinity;const stride=Math.max(1,Math.floor(count/120));
   for(let j=0;j<count;j+=stride){skin.getVertexPosition(j,vec).applyMatrix4(skin.matrixWorld);minimum=Math.min(minimum,vec.y);}
   skin.getVertexPosition(count-1,vec).applyMatrix4(skin.matrixWorld);return Math.min(minimum,vec.y);
 }):createStandingSoleSampler(T,original,foot.map(ankle=>({ankle})),{syncAttachedBind:true});
 const offsets=foot.map(b=>wr(b)[1]-B.min.y);
 const issue={},stats={sole:[],slip:[],wrist:[],finger:[],boneScale:[],jitter:[],head:[],torso:[],balance:[]},shots=[];
 const expected=new Map(), trackers={};let prev=null,prevV=null;
 const addIssue=(key,t,value,limit,detail)=>{
  if(!Number.isFinite(value)||value<=limit)return;
  const st=issue[key]??={count:0,peak:null,frames:[]};st.count++;
  const row={frame:t,time:rnd(t/fps),value:rnd(value),threshold:limit,detail};
  st.frames.push(row);
  if(!st.peak||value>st.peak.value)st.peak=row;
 };
 const supportBytes=support?new Uint8Array(support,8):null;
 for(let i=0;i<n;i++){
  const t=i/fps;pose.apply(t);c.root.updateMatrixWorld(true);
  const P={},Q={};
  for(const k of usable){
   const node=m[k];P[k]=wr(node); Q[k]=node.quaternion.toArray();
   if(!P[k].every(Number.isFinite)||!Q[k].every(Number.isFinite))throw Error('Nonfinite pose '+c.id+' '+id+' '+k+' '+i);
  }
  if(compactBody){
    // Usagi has a single continuous body surface, not independent facial or digit bones.
    for(const [k,y] of [['pelvis',.55],['chest',.92],['neck',1.18],['head',1.61]])P[k]=compactBody.localToWorld(vec.set(0,y,0)).toArray();
  }
  const bodyA=mid(P.thighL,P.thighR)??P.pelvis, bodyB=mid(P.upperArmL,P.upperArmR)??P.chest;
  const upper=bodyB??P.chest, neck=P.neck??upper, head=P.head;
  const shoulder=len(P.upperArmL,P.upperArmR)??h*.23, torsoR=Math.min(h*.11, shoulder*.36), headR=h*.075;
  const hips=P.pelvis,com=mid(hips,mid(hips,upper));
  const soles=[],anchors=[],contact=[];
  for(let j=0;j<2;j++){
   const s=sides[j],ank=P['foot'+s],toe=P['toe'+s], ground=context.groundHeightAt(ank[0],ank[2]);
   const fy=fit?.(j);const measured=Number.isFinite(fy);const sole=(measured?fy:ank[1]-offsets[j])-ground;
   soles.push(sole);anchors.push(toe??ank);
   const ix=Math.min(clip.count-1,Math.round(t*clip.fps));
   const planted=supportBytes?supportBytes[ix*3+j]>=217&&supportBytes[ix*3+2]<26:Math.abs(sole)<.035;
   contact.push(planted);
   stats.sole.push(sole*mm);
   addIssue('floor_penetration_mm',i,-sole*mm,25,s+(measured?'_skinned_sample':'_ankle_proxy'));
   if(planted&&supportBytes)addIssue('planted_gap_mm',i,sole*mm,42,s);
   if(planted&&prev?.contact[j]){
    const k='stance'+s;trackers[k]??=prev.anchors[j];
    const slide=xy(anchors[j],trackers[k])*mm;stats.slip.push(slide);addIssue('stance_drift_proxy_mm',i,slide,55,s);
   }else delete trackers['stance'+s];
   const candidates=[[P['hand'+s],'hand'],[P['lowerArm'+s],'elbow'],[mid(P['hand'+s],P['lowerArm'+s]),'forearm_center'],[mid(P['upperArm'+s],P['lowerArm'+s]),'upper_arm_center'],...fingers.filter(k=>k.endsWith('3'+s)).map(k=>[P[k],k])];
   for(const [a,key] of candidates){
    if(!a)continue;
    const headNear=head?Math.max(0,headR-pointSeg(a,head,mid(head,neck)??head)):0;
    const hullNear=bodyA&&upper?Math.max(0,torsoR-pointSeg(a,bodyA,upper)):0;
    stats.head.push(headNear*mm);stats.torso.push(hullNear*mm);
    addIssue('head_clearance_proxy_mm',i,headNear*mm,18,s+'_'+key);
    addIssue('torso_clearance_proxy_mm',i,hullNear*mm,23,s+'_'+key);
   }
  }
  const armL=[P.lowerArmL,P.handL],armR=[P.lowerArmR,P.handR];
  if(armL.every(Boolean)&&armR.every(Boolean)){
   const armDistance=Math.min(...armL.map(p=>pointSeg(p,...armR)),...armR.map(p=>pointSeg(p,...armL)),pointSeg(mid(...armL),...armR),pointSeg(mid(...armR),...armL));
   addIssue('arm_crossing_proxy_mm',i,Math.max(0,h*.055-armDistance)*mm,16,'forearm centerlines, intentional contact possible');
  }
  if(com && contact.some(Boolean)){
   const ps=contact.map((v,j)=>v?anchors[j]:null).filter(Boolean);
   const flattened=v=>[v[0],0,v[2]];const deviation=pointSeg(flattened(com),flattened(ps[0]),flattened(ps.at(-1)));
   stats.balance.push(deviation*mm); addIssue('com_support_proxy_mm',i,deviation*mm,Math.round(h*.35*mm),'pelvis/chest proxy only');
  }
  for(const [a,b] of edges){
   if(!P[a]||!P[b]||!m[a]||!m[b]||m[b].parent!==m[a])continue;
   const val=len(P[a],P[b]);const k=a+'>'+b;
   if(!expected.has(k)&&val>.005)expected.set(k,val);
   if(expected.has(k)){const delta=Math.abs(val/expected.get(k)-1)*100;stats.boneScale.push(delta);addIssue('local_bone_length_pct',i,delta,5,k);}
  }
  if(prev){
   const V={};
   for(const k of usable){
    if(!prev.P[k])continue;
    V[k]=sub(P[k],prev.P[k]);const angle=aq(Q[k],prev.Q[k]);
    if(k.startsWith('hand')){stats.wrist.push(angle);addIssue('wrist_step_deg',i,angle,38*60/fps,k);}
    if(fingers.includes(k)){stats.finger.push(angle);addIssue('finger_step_deg',i,angle,30*60/fps,k);}
    if(prevV?.[k]&&dot(V[k],prevV[k])<0){
     const amp=norm(sub(V[k],prevV[k]))*mm;stats.jitter.push(amp);addIssue('reversal_step_mm',i,amp,Math.max(14,h*mm*.025)*60/fps,k);
    }
   }
   prevV=V;
  }
  prev={P,Q,contact,anchors};
  if(opts.frames!==false)shots.push({t:rnd(t),p:Object.fromEntries(core.filter(k=>P[k]).map(k=>[k,sub(P[k],center).map(rnd)])),soles:soles.map(rnd),contact});
 }
 const summarized=Object.fromEntries(Object.entries(stats).map(([k,a])=>[k,{samples:a.length,p05:quantile(a,.05),p95:quantile(a,.95),max:quantile(a,1)}]));
 for(const v of Object.values(issue)){
  v.frames.sort((a,b)=>a.frame-b.frame||b.value-a.value);
  v.keyframes=[...v.frames].sort((a,b)=>b.value-a.value).filter((f,i,a)=>a.findIndex(q=>Math.abs(q.frame-f.frame)<=fps*.12)===i).slice(0,10);
 }
 return {avatar:c.id,id,source:{frames:clip.count,fps:clip.fps,motion:SHARED_DANCE_MASTERS[id].motion,support:!!support}, scan:{duration:pose.duration,fps,frames:n},coverage:{mapped:usable,bodyMarkerSource:compactBody?'measurements on unified body surface':'rig joints',fingers:fingers.filter(k=>usable.includes(k)).length,sole:fit?'sampled skinned lower contour':'ankle offset proxy',penetration:'bone landmark/capsule proxies, not triangle intersections',com:'pelvis/chest proxy'},height:h,summary:summarized,issues:issue,shots};
}
