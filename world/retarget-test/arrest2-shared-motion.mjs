// Common Arrest landmark preparation and support intervals.
import {loadDanceMaster} from '../shared-dance-masters.mjs?v=neon-planted-389';
import {decodeSharedDance} from './shared-dance-retarget.mjs?v=retarget-420';
import {polishMasterPositions} from './arrest2-motion-polish.mjs?v=retarget-420';
import {ARREST2_SOURCE} from '../arrest2-source-metadata.mjs?v=arrest-support-v004';
import {adminArrestV005Buffer} from './arrest2-knee-v005-admin.mjs?v=retarget-420';

let arrestSource;
export async function loadArrestLandmarkMotion(T){
 arrestSource??=loadDanceMaster('arrest2').then(master=>{
  const clip=decodeSharedDance(adminArrestV005Buffer(master.raw,'shared'));
  if(clip.fps!==ARREST2_SOURCE.fps||clip.count!==ARREST2_SOURCE.frames)throw Error('체포 시간축 불일치');
  const support=new Uint8Array(clip.count*3);
  for(const [side,ranges] of ARREST2_SOURCE.contact.entries())for(const [a,b] of ranges){
   for(let k=a;k<b;k++)support[k*3+side]=Math.max(support[k*3+side],Math.round(255*Math.min(1,(k-a+1)/4,(b-k)/4)));
  }
  return {...clip,rootTravelDepth:.63,cuts:ARREST2_SOURCE.cuts,support,positions:polishMasterPositions(T,clip.positions,clip.count)};
 }).catch(e=>{arrestSource=null;throw e;});
 return arrestSource;
}
