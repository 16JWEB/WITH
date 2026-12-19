// Admin-only experimental PMX adapter for the existing human recovery clip.
import {loadFirestarterMotion,bindSharedLandmarkPose,FIRESTARTER_DURATION,FIRESTARTER_AUDIO} from './firestarter-motion.mjs?v=firestarter-kick-flow-test1';
import {defs} from './master-motion-admin.js';
import {repeatDeadline,repeatDue} from './formation-dance-clock-admin.mjs?v=2';
let pending=null;
const sourceCaches=new WeakMap();
export function getSharedFirestarterSource(T,clip){
 let byClip=sourceCaches.get(T);if(!byClip){byClip=new WeakMap();sourceCaches.set(T,byClip);}if(byClip.has(clip))return byClip.get(clip);
 const names=clip.names,idx=new Map(names.map((n,i)=>[n,i]));if(!Number.isFinite(clip.rate)||clip.rate<=0||!Number.isFinite(clip.duration)||clip.duration<0||clip.count<1||clip.stride!==names.length*10||clip.poses.length!==clip.count*clip.stride||!clip.poses.every(Number.isFinite))throw Error('안무 데이터 오류');
 const V=()=>new T.Vector3(),Q=()=>new T.Quaternion(),local={},world={},pos={},mirrored={},tmp=Q(),v=V(),identity=Q(),done=new Set();
 for(const n of names){local[n]=Q();world[n]=Q();pos[n]=V();mirrored[n]=Q();}
 const parent=n=>n==='@group'?null:n==='root'?'@group':n==='scapulaL'||n==='scapulaR'?'clavicle'+n.slice(-1):n==='upperArmL'||n==='upperArmR'?'scapula'+n.slice(-1):defs[n]?.parent;
 const ordered=[],visiting=new Set();function visit(n){if(done.has(n))return;if(visiting.has(n)||!idx.has(n))throw Error('Invalid source hierarchy '+n);visiting.add(n);const p=parent(n);if(p)visit(p);visiting.delete(n);done.add(n);ordered.push(n);}for(const n of names)visit(n);
 let last=NaN,evaluations=0,hits=0;const result={pos,mirrored};const source={sample(t){const f=Math.max(0,Math.min(clip.count-1,Math.min(clip.duration,Math.max(0,t))*clip.rate));if(f===last){hits++;return result;}const i=Math.floor(f),j=Math.min(i+1,clip.count-1),u=f-i;for(const n of names){const k=idx.get(n)*10,a=i*clip.stride+k,b=j*clip.stride+k;local[n].fromArray(clip.poses,a+3).slerp(tmp.fromArray(clip.poses,b+3),u).normalize();pos[n].fromArray(clip.poses,a).lerp(v.fromArray(clip.poses,b),u);}for(const n of ordered){const p=parent(n),q=world[n];q.copy(p?world[p]:identity).multiply(local[n]);mirrored[n].set(q.x,-q.y,-q.z,q.w).normalize();}last=f;evaluations++;return result;},get evaluations(){return evaluations;},get hits(){return hits;}};byClip.set(clip,source);return source;
}
export const preloadLeniFirestarter=()=>loadFirestarterMotion();
function createLegacyLeniFirestarter(T,{mesh,group,clip,canAccess,notify=()=>{},externalClock=false,rootTravel=true}){
 const bones=mesh.skeleton.bones,byName=new Map(bones.map(b=>[b.name,b])),find=(n,i)=>{const b=externalClock?byName.get(n)||byName.get(n.replace(/[０-９]/g,c=>String(c.charCodeAt(0)-65296))):bones[i];if(!b||!externalClock&&b.name!==n)throw Error('PMX 골격 불일치: '+n);return b;};
 const bind=bones.map(b=>({p:b.position.clone(),q:b.quaternion.clone(),s:b.scale.clone()}));
 const baseP=group.position.clone(),baseQ=group.quaternion.clone();
 const source=getSharedFirestarterSource(T,clip),V=()=>new T.Vector3(),Q=()=>new T.Quaternion();
 const map=[];
 function add(n,j,i,child=null,axis=null,childName=null,optional=false){let b;try{b=find(j,i);}catch(e){if(externalClock&&optional)return;throw e;}let correction=Q();if(child&&axis){const target=externalClock?(childName?byName.get(childName)||byName.get(childName.replace(/[０-９]/g,c=>String(c.charCodeAt(0)-65296))):null):bones[child];if(target){const v=target.getWorldPosition(V()).sub(b.getWorldPosition(V())).normalize();const meshQ=mesh.getWorldQuaternion(Q());v.applyQuaternion(meshQ.invert());if(v.lengthSq()>.8)correction.setFromUnitVectors(new T.Vector3(...axis),v);}}map.push({n,b,inverseCorrection:correction.invert()});}
 mesh.updateMatrixWorld(true);
 add('pelvis','腰',4);add('spine','上半身',11);add('spine2','上半身2',12,null,null,null,true);add('upperChest','上半身3',13,null,null,null,true);add('pelvis','下半身',14);add('neck','首',33);add('head','頭',34);
 for(const [s,j,k,leg,arm,twist,hand,finger] of [['R','右',36,25,38,39,48,50],['L','左',66,29,68,69,78,80]]){
  const d=s==='L'?1:-1;
  add('clavicle'+s,j+'肩',k);
  add('upperArm'+s,j+'腕',arm,arm+5,[d,0,0],j+'ひじ');
  add('upperArm'+s,j+'腕捩',twist,arm+5,[d,0,0],j+'ひじ',true);
  add('forearm'+s,j+'ひじ',arm+5,hand,[d,0,0],j+'手首');
  add('forearm'+s,j+'手捩',arm+6,hand,[d,0,0],j+'手首',true);
  add('hand'+s,j+'手首',hand,finger+6,[d,0,0],j+'中指１');
  add('thigh'+s,j+'足D',leg,leg+1,[0,-1,0],j+'ひざD');add('shin'+s,j+'ひざD',leg+1,leg+2,[0,-1,0],j+'足首D');add('foot'+s,j+'足首D',leg+2,leg+3,[0,0,1],j+'足先EX');add('toe'+s,j+'足先EX',leg+3);
  for(const [z,f] of ['pinky','ring','middle','index','thumb'].entries())for(let p=1;p<=3;p++){const i=finger+z*3+p-1;const digit=['小指','薬指','中指','人指','親指'][z],num='０１２３'[f==='thumb'?p-1:p];add(f+p+s,j+digit+num,i,p<3?i+1:null,p<3?[d,0,0]:null,p<3?j+digit+'０１２３'[f==='thumb'?p:p+1]:null,true);}
 }
 const depth=b=>{let d=0;while(b.parent?.isBone){d++;b=b.parent;}return d;};map.sort((a,b)=>depth(a.b)-depth(b.b));
 const restMeshQ=Q(),parentQ=Q(),want=Q(),c=find('センター',2),centerIndex=bones.indexOf(c);
 const audio=externalClock?null:new Audio(new URL('./assets/firestarter/FIRESTARTER_16s.m4a',import.meta.url).href);if(audio)audio.preload='auto';let active=false,gap=0,startAt=0,tailAt=0,serial=0,media=false,wait=false,sampleTime=0,cycle=0;
 const restore=()=>{for(let i=0;i<bones.length;i++){bones[i].position.copy(bind[i].p);bones[i].quaternion.copy(bind[i].q);bones[i].scale.copy(bind[i].s);}group.position.copy(baseP);group.quaternion.copy(baseQ);group.updateMatrixWorld(true);};
 // Rotation-only mapping keeps target native bone lengths. Root travel is visual-only and bounded.
 const scale=group.scale.x,rootScale=1.45/scale;
 function apply(t){sampleTime=t;
  const {pos,mirrored}=source.sample(t);
  group.position.copy(baseP);group.quaternion.copy(baseQ);mesh.updateWorldMatrix(true,true);mesh.getWorldQuaternion(restMeshQ);
  for(const {n,b,inverseCorrection} of map){
   // The PMX rest arms are A-shaped; align their native axes to the source rest directions.
   want.copy(restMeshQ).multiply(mirrored[n]).multiply(inverseCorrection);
   b.parent.getWorldQuaternion(parentQ);b.quaternion.copy(parentQ.invert().multiply(want)).normalize();b.updateWorldMatrix(false,false);
  }
  const pelvis=pos.pelvis,root=pos.root,g=pos['@group'];
  const dy=(pelvis.y-.94+root.y+g.y)*rootScale;
  c.position.copy(bind[centerIndex].p);c.position.y+=T.MathUtils.clamp(dy,-8,5);
  if(rootTravel){group.position.x+=T.MathUtils.clamp(-(g.x+root.x)*1.45,-1.2,1.2);group.position.z+=T.MathUtils.clamp((g.z+root.z)*1.45,-1.2,1.2);}group.updateMatrixWorld(true);
 }
 function stop(){serial++;active=false;gap=0;wait=false;media=false;audio?.pause();restore();}
 function start(repeat=false){if(externalClock||!canAccess())return false;if(!repeat)cycle=0;const token=++serial;active=true;gap=0;tailAt=0;startAt=performance.now();wait=true;media=false;try{audio.currentTime=0;const p=audio.play();p.then(()=>{if(token===serial&&active){wait=false;media=true;startAt=performance.now();}},()=>{if(token===serial&&active){wait=false;media=false;startAt=performance.now();notify('레니 FIRESTARTER · 음원 재생 실패');}});}catch{wait=false;}apply(0);return true;}
 function update(now){if(!active)return;if(!canAccess()||document.hidden){stop();return;}if(gap){if(repeatDue(now,gap)){gap=0;cycle++;if(!start(true))stop();}return;}if(wait)return;let t;if(media&&!audio.ended&&!audio.error)t=audio.currentTime;else if(media){if(!tailAt)tailAt=now;t=16+(now-tailAt)/1000;}else t=(now-startAt)/1000;if(t>=clip.duration){sampleTime=clip.duration;audio.pause();restore();gap=repeatDeadline(now);return;}apply(t);}
 return {start,stop,update,sampleAt(t){if(!externalClock||!canAccess()||!Number.isFinite(t))return false;apply(Math.min(clip.duration,Math.max(0,t)));return true;},restore,get mappedBones(){return map.length;},get sourceStats(){return {evaluations:source.evaluations,hits:source.hits};},get active(){return active;},get sampleTime(){return sampleTime;},get gap(){return !!gap;},get ready(){return !wait&&!gap;},get cycle(){return cycle;},dispose(){stop();audio?.removeAttribute('src');audio?.load();}};
}

// All native world/preview/formation callers share the release loader above.
// The old explicit legacy clip contract remains available for historical diagnostics.
export function createLeniFirestarter(T,{mesh,group,clip,canAccess,notify=()=>{},externalClock=false,rootTravel=true,characterId='leni'}){
 if(!clip?.positions)return createLegacyLeniFirestarter(T,{mesh,group,clip,canAccess,notify,externalClock,rootTravel});
 const pose=bindSharedLandmarkPose(T,{characterId,original:mesh,clip,floorRoot:group,rootTravel});
 const audio=externalClock?null:new Audio(FIRESTARTER_AUDIO);if(audio)audio.preload='auto';
 let active=false,gap=0,startAt=0,serial=0,media=false,wait=false,sampleTime=0,cycle=0,disposed=false,evaluations=0,hits=0,last=NaN;
 const restore=()=>{pose.dispose();last=NaN;};
 function apply(t){sampleTime=t;if(last===t){hits++;return;}pose.apply(t);last=t;evaluations++;}
 function stop(){serial++;active=false;gap=0;wait=false;media=false;audio?.pause();restore();}
 function start(repeat=false){if(disposed||externalClock||!canAccess())return false;if(!repeat)cycle=0;const token=++serial;active=true;gap=0;startAt=performance.now();wait=true;media=false;restore();try{audio.currentTime=0;audio.play().then(()=>{if(token===serial&&active){wait=false;media=true;startAt=performance.now();}},()=>{if(token===serial&&active){wait=false;media=false;startAt=performance.now();notify('FIRESTARTER · 음원 재생 실패');}});}catch{wait=false;}apply(0);return true;}
 function update(now){if(!active)return;if(!canAccess()||document.hidden){stop();return;}if(gap){if(repeatDue(now,gap)){cycle++;if(!start(true))stop();}return;}if(wait)return;let t=media&&!audio.error?(audio.ended?FIRESTARTER_DURATION:audio.currentTime):(now-startAt)/1000;if(t>=FIRESTARTER_DURATION){sampleTime=FIRESTARTER_DURATION;audio.pause();restore();gap=repeatDeadline(now);return;}apply(t);}
 return {start,stop,update,sampleAt(t){if(disposed||!externalClock||!canAccess()||!Number.isFinite(t))return false;apply(Math.min(FIRESTARTER_DURATION,Math.max(0,t)));return true;},restore,get mappedBones(){return mesh.skeleton?.bones.length??0;},get sourceStats(){return {evaluations,hits};},get active(){return active;},get sampleTime(){return sampleTime;},get gap(){return !!gap;},get ready(){return !wait&&!gap;},get cycle(){return cycle;},dispose(){if(disposed)return;stop();disposed=true;audio?.removeAttribute('src');audio?.load();}};
}
