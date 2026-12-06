// WITH admin-only world backdancers. Never persists a selection or modifies player travel.
import {formation} from './master-motion-admin.js?v=1';
import {createHumanFirestarter} from './master-motion-firestarter-admin.js?v=4';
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
 const human=createHumanFirestarter(T);let count=0,active=null,clip=null,lastFrame=-1,lastTime=-1,plan=null,metrics=null;
 const projected=new T.Vector3();
 // Fit a conservative swept-stage envelope, not a single frame of the dance.
 // The world retains its existing obstacle/terrain camera clearance checks.
 function frameCamera(target,camera){
  if(!active||!plan||!canAccess())return null;
  let minX=target.x-1,maxX=target.x+1,minY=target.y-1.2,maxY=target.y+1.2,minZ=target.z-1,maxZ=target.z+1;
  for(const {a,b} of plan.corridors){minX=Math.min(minX,a.x-RADIUS,b.x-RADIUS);maxX=Math.max(maxX,a.x+RADIUS,b.x+RADIUS);minZ=Math.min(minZ,a.z-RADIUS,b.z-RADIUS);maxZ=Math.max(maxZ,a.z+RADIUS,b.z+RADIUS);}
  for(const e of active.entries){const y=e.origin.y;minY=Math.min(minY,y-.15);maxY=Math.max(maxY,y+2.65);}
  target.set((minX+maxX)/2,(minY+maxY)/2,(minZ+maxZ)/2);
  const halfAngle=Math.min(camera.fov*Math.PI/360,Math.atan(Math.tan(camera.fov*Math.PI/360)*Math.max(.15,camera.aspect)));
  const radius=Math.hypot(maxX-minX,maxY-minY,maxZ-minZ)/2;
  return {distance:radius/Math.sin(halfAngle)*1.08, radius};
 }
 function observe(now,renderer,camera,mediaTime,sourceTime){
  if(!active||!metrics||!canAccess()||!Number.isFinite(now))return;
  if(metrics.last!==null){const dt=now-metrics.last;if(dt>0){metrics.frames++;metrics.elapsed+=dt;metrics.worst=Math.max(metrics.worst,dt);if(dt>50)metrics.slow++;}}
  metrics.last=now;
  if(Number.isFinite(mediaTime)&&Number.isFinite(sourceTime)&&lastTime>=0){metrics.audioSamples++;metrics.audioMax=Math.max(metrics.audioMax,Math.abs(mediaTime-lastTime));metrics.clockMax=Math.max(metrics.clockMax,Math.abs(sourceTime-lastTime));}
  if(now-metrics.lastSample<250)return;metrics.lastSample=now;
  const info=renderer.info;metrics.peakCalls=Math.max(metrics.peakCalls,info.render.calls);metrics.peakTriangles=Math.max(metrics.peakTriangles,info.render.triangles);metrics.peakGeometries=Math.max(metrics.peakGeometries,info.memory.geometries);metrics.peakTextures=Math.max(metrics.peakTextures,info.memory.textures);
  const heap=globalThis.performance?.memory?.usedJSHeapSize;if(Number.isFinite(heap))metrics.peakHeap=Math.max(metrics.peakHeap??0,heap);
  camera.updateMatrixWorld();metrics.cameraSamples++;let visible=0;
  for(const e of active.entries){let inside=true;for(const n of ['head','handL','handR','footL','footR']){e.rig.bones[n].getWorldPosition(projected);projected.project(camera);if(![projected.x,projected.y,projected.z].every(Number.isFinite)||Math.abs(projected.x)>1||Math.abs(projected.y)>1||Math.abs(projected.z)>1){inside=false;break;}}if(inside)visible++;}
  metrics.minVisible=Math.min(metrics.minVisible,visible);
 }
 function report(renderer){if(!metrics)return null;const m=metrics;return {count:m.count,compact,active:!!active,frames:m.frames,fps:m.elapsed?1000*m.frames/m.elapsed:null,worstMs:m.worst,slowFrames:m.slow,audioSamples:m.audioSamples,audioMaxMs:m.audioSamples?m.audioMax*1000:null,clockMaxMs:m.audioSamples?m.clockMax*1000:null,cameraSamples:m.cameraSamples,minVisible:m.cameraSamples?m.minVisible:null,peakCalls:m.peakCalls,peakTriangles:m.peakTriangles,peakGeometries:m.peakGeometries,peakTextures:m.peakTextures,peakHeapBytes:m.peakHeap,baselineGeometries:m.baselineGeometries,baselineTextures:m.baselineTextures,nowGeometries:renderer?.info.memory.geometries??null,nowTextures:renderer?.info.memory.textures??null};}
 function stop(){active?.dispose();active=null;plan=null;lastFrame=lastTime=-1;}
 function select(n){if(!canAccess()){stop();count=0;return false;}if(!Number.isInteger(n)||n<0||n>3)return false;stop();count=n;return true;}
 function prepare(anchor,heading,renderer){
  stop();if(!canAccess())return false;if(count===0)return true;
  plan=reserveDanceSpace({count,anchor,heading,limit,heightAt,canTraverse});if(!plan){onBlocked('백댄서에게 충분한 평평한 공간이 필요합니다.');return false;}
  try{clip??=human.createClip();active=human.createFormation({count,canAccess,clip,spacing:SPACING,anchor,heading,sharedSolve:true});
   for(const e of active.entries)scene.add(e.rig.group);if(!active.seek(0))throw Error('Backdancer initial seek failed');lastFrame=0;lastTime=0;metrics={count,frames:0,elapsed:0,worst:0,slow:0,last:null,lastSample:-Infinity,audioSamples:0,audioMax:0,clockMax:0,cameraSamples:0,minVisible:count,peakCalls:0,peakTriangles:0,peakGeometries:0,peakTextures:0,peakHeap:null,baselineGeometries:renderer?.info.memory.geometries??null,baselineTextures:renderer?.info.memory.textures??null};return true;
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
 return {select,prepare,tick,stop,observe,report,frameCamera,get count(){return count;},get active(){return !!active;}};
}
