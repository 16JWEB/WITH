// WITH admin-only world backdancers. Never persists a selection or modifies player travel.
import {formation} from './master-motion-admin.js?v=1';
import {createHumanFirestarter} from './master-motion-firestarter-admin.js?v=3';
const SPACING=2.8,RADIUS=1.1,PLAYER_CLEARANCE=1.35,MIN_Z=-.55,MAX_Z=2.55;
const finitePoint=p=>p&&[p.x,p.y,p.z].every(Number.isFinite);
function point(anchor,heading,x,z){const c=Math.cos(heading),s=Math.sin(heading);return {x:anchor.x+x*c+z*s,z:anchor.z-x*s+z*c};}
function distanceToSegment(p,a,b){const dx=b.x-a.x,dz=b.z-a.z,l=dx*dx+dz*dz,u=l?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/l)):0;return Math.hypot(p.x-a.x-u*dx,p.z-a.z-u*dz);}
export function reserveDanceSpace({count,anchor,heading,limit,heightAt,canTraverse}){
 if(!Number.isInteger(count)||count<1||count>3||!finitePoint(anchor)||!Number.isFinite(heading)||!Number.isFinite(limit))return null;
 const slots=formation(count,{spacing:SPACING}),corridors=[];
 for(const [x,,z] of slots){
  const a=point(anchor,heading,x,z+MIN_Z),b=point(anchor,heading,x,z+MAX_Z);
  if([a,b].some(p=>Math.abs(p.x)+RADIUS>limit||Math.abs(p.z)+RADIUS>limit)||!canTraverse(a,b,RADIUS))return null;
  // Cover the measured full-frame swept skin envelope plus margin.
  for(let ix=-2;ix<=2;ix++)for(let iz=0;iz<=8;iz++){
   const p=point(anchor,heading,x+ix*RADIUS/2,z+MIN_Z+(MAX_Z-MIN_Z)*iz/8);
   const y=heightAt(p.x,p.z);if(!Number.isFinite(y)||Math.abs(y-anchor.y)>.035)return null;
  }
  if(distanceToSegment(anchor,a,b)<RADIUS+PLAYER_CLEARANCE)return null;
  corridors.push({a,b});
 }
 return {slots,corridors};
}
export function createWorldBackdancers(T,{scene,canAccess,limit,heightAt,canTraverse,onBlocked=()=>{},compact=false}){
 if(!canAccess())throw Error('Admin required');
 const human=createHumanFirestarter(T);let count=0,active=null,clip=null,lastFrame=-1,lastTime=-1,plan=null;
 function stop(){active?.dispose();active=null;plan=null;lastFrame=lastTime=-1;}
 function select(n){if(!canAccess()){stop();count=0;return false;}if(!Number.isInteger(n)||n<0||n>3)return false;stop();count=n;return true;}
 function prepare(anchor,heading){
  stop();if(!canAccess())return false;if(count===0)return true;
  plan=reserveDanceSpace({count,anchor,heading,limit,heightAt,canTraverse});if(!plan){onBlocked('백댄서에게 충분한 평평한 공간이 필요합니다.');return false;}
  try{clip??=human.createClip();active=human.createFormation({count,canAccess,clip,spacing:SPACING,anchor,heading,sharedSolve:true});
   for(const e of active.entries)scene.add(e.rig.group);if(!active.seek(0))throw Error('Backdancer initial seek failed');lastFrame=0;lastTime=0;return true;
  }catch(e){stop();onBlocked('백댄서 초기화 실패');console.warn('Backdancers',e);return false;}
 }
 function tick(time,player){
  if(!active)return true;if(!canAccess()||!finitePoint(player)){stop();return false;}
  // The player may be displaced by collision resolution; never drag a
  // dancer across its reserved envelope to catch up with the player.
  if(plan.corridors.some(({a,b})=>distanceToSegment(player,a,b)<RADIUS+PLAYER_CLEARANCE)){
   stop();onBlocked('백댄서 공간 간섭으로 해제했습니다.');return false;
  }
  if(!Number.isFinite(time)){stop();return false;}
  const t=Math.max(0,Math.min(16,time)),frame=Math.min(480,Math.floor(t*30+1e-7));
  // Native 30 fps reference, 30 evaluations/sec maximum on compact devices.
  // On desktop retain fractional interpolation; both use the same source clock.
  const sample=compact?frame/30:t;
  if(compact&&frame===lastFrame||sample===lastTime)return true;
  const ok=sample<lastTime||sample-lastTime>.3?active.seek(sample):active.apply(sample);
  if(!ok){stop();return false;}lastFrame=frame;lastTime=sample;return true;
 }
 return {select,prepare,tick,stop,get count(){return count;},get active(){return !!active;}};
}
