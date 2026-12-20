import {smoothNeonWalkoffSwing} from '../neon-walkoff-swing.mjs?v=neon-walkoff-swing-1';
import {createNeonBOpeningLegs} from './neon-b-opening-legs.mjs?v=retarget-421';
import {bindNeonBArmReturnGround} from './neon-b-arm-return-ground.mjs?v=retarget-421';
import {bindNeonReturnSway,bindNeonBPlantedReveal} from './neon-return-sway.mjs?v=retarget-421';
import {createNeonBOpeningUpright} from './neon-b-opening-upright.mjs?v=retarget-421';
import {createNeonKneeAccent} from '../neon-knee-accent.mjs?v=knee-1900-1-santa-424';
import {createNeonBJumpContact} from '../neon-b-jump-contact.mjs?v=neon-planted-389-santa-424';
import {createNeonExitGrounding} from '../neon-exit-grounding.mjs?v=neon-last-step1-santa-424';
import {DUET_TRACKS} from '../duet-motion-catalog.mjs?v=neon-planted-389';
import {loadDanceMaster} from '../shared-dance-masters.mjs?v=neon-planted-389';
import {bindSharedLandmarkPose} from './firestarter-motion.mjs?v=retarget-421';

import {createNeonRetreatContact} from './neon-retreat-contact-admin.mjs?v=retarget-421';

import {createNeonMidFormation} from './neon-mid-formation.mjs?v=retarget-421';

import {withNeonOpeningAndPalms} from '../neon-opening-palm-review.mjs?v=2';
import {bridgeNeonWalkoff} from '../neon-walkoff-bridge.mjs';
import {bindNeonWalkoffPlant} from '../neon-walkoff-plant.mjs?v=neon-step-rollback-401-santa-424';
const cache=new Map(), previewCache=new Map();
// One stage unit conversion for both roles and every skeleton. Authored
// source travel is independent of target limb length; contact IK fits it.
const NEON_STAGE_METRES_PER_SOURCE_UNIT=1.75;
export function loadDuetMotion(id){
    const track=DUET_TRACKS[id];
    if(!track)throw Error('등록되지 않은 듀엣 안무');
    if(!cache.has(id)){
        cache.set(id,loadDanceMaster(id).then(({clip,support})=>{
            const contact=new Uint8Array(support,8);
            return {...smoothNeonWalkoffSwing(id,clip,contact),support:contact,rootTravelDepth:.63,stageTravelScale:NEON_STAGE_METRES_PER_SOURCE_UNIT,headMarkersFromBvh:true,softWalkoffReach:id==='duet-b'};
        }).catch(error=>{cache.delete(id);throw error;}));
    }
    return cache.get(id);
}

export async function createDuetPose(T,{id,original,characterId,limbs,floorRoot,groundHeightAt,rootTravel=true,stageYaw,selectedRigProfile,canPlay=()=>true,neonPolish=false,walkoffBridge=neonPolish,walkoffPlant=walkoffBridge}){
    if(!canPlay())throw Error('듀엣 테스트 권한이 없습니다.');
    if(neonPolish&&!previewCache.has(id))previewCache.set(id,Promise.all([loadDuetMotion(id),id==='duet-b'?loadDuetMotion('duet-a'):null]).then(([stock,a])=>withNeonOpeningAndPalms(id,stock,a)).catch(e=>{previewCache.delete(id);throw e;}));
    const baseClip=await(neonPolish?previewCache.get(id):loadDuetMotion(id));
    const clip=walkoffBridge?bridgeNeonWalkoff(id,baseClip):baseClip;
    if(!canPlay())throw Error('듀엣 재생이 취소되었습니다.');
    const {bindNeonFaceCompanion}=await import('../neon-face-companion.mjs?v=023-face1').catch(()=>({bindNeonFaceCompanion:null}));
    if(!canPlay())throw Error('NEON playback was cancelled');
    const pose=bindSharedLandmarkPose(T,{deferSurface:true,characterId,original,limbs,clip,floorRoot,groundHeightAt,rootTravel});
    const land=walkoffPlant?bindNeonWalkoffPlant(T,{selectedRigProfile,id,original,characterId,limbs,floorRoot,groundHeightAt,pose}):null;
    const face=bindNeonFaceCompanion?.(original,id);
    const groundB=bindNeonBArmReturnGround(T,{id,original,characterId,floorRoot:floorRoot??original.parent,groundHeightAt});
    const swing=bindNeonReturnSway(T,{id,original,characterId,stageYaw});
    const plantedReveal=bindNeonBPlantedReveal(T,{id,original,characterId,stageYaw,synchronizedIntro:neonPolish});
    const openingLegs=id==='duet-b'&&!neonPolish?createNeonBOpeningLegs(T,{original,characterId}):null;
    const openingUpright=id==='duet-b'&&!neonPolish?createNeonBOpeningUpright(T,{original,characterId}):null;
    const kneeAccent=createNeonKneeAccent(T,{selectedRigProfile,id,original,characterId,limbs});
    const mid=createNeonMidFormation(T,{id,original,characterId,limbs,stageYaw});
    const exitGrounding=id==='duet-b'?createNeonExitGrounding(T,{selectedRigProfile,id,original,characterId,limbs,floorRoot:floorRoot??original.parent,groundHeightAt}):null;
    const jump=id==='duet-b'?createNeonBJumpContact(T,{selectedRigProfile,original,characterId,limbs,floorRoot:floorRoot??original.parent,groundHeightAt}):null;
    const retreat=id==='duet-b'?createNeonRetreatContact(T,{original,characterId,limbs,floorRoot:floorRoot??original.parent,groundHeightAt,clip}):null;
    return {duration:DUET_TRACKS[id].duration,apply(seconds){
        const t=Math.max(0,Math.min(seconds,DUET_TRACKS[id].duration));
        swing?.restore();plantedReveal?.restore();openingUpright?.restore();openingLegs?.restore();pose.apply(t);openingLegs?.apply(t);openingUpright?.apply(t);mid?.(t);jump?.(t);retreat?.(t);exitGrounding?.(t);kneeAccent?.(t);groundB?.(t);plantedReveal?.(t);swing?.(t);land?.(t);face?.apply(t);pose.syncSurface?.();
    },dispose(){try{face?.dispose();}finally{swing?.restore();plantedReveal?.restore();openingUpright?.restore();openingLegs?.restore();pose.dispose();}}};
}

export async function startDuet(T,{id,original,characterId,limbs,groundHeightAt,stageYaw,canPlay,primedAudio,primedPlay,neonPolish=false,loop=true,onError=()=>{},onStop=()=>{}}){
    const audio=primedAudio;
    let pose=null,active=true;
    function stop(){
        if(!active)return;
        active=false;audio.loop=false;audio.onended=null;audio.onerror=null;audio.pause();audio.removeAttribute('src');audio.load();pose?.dispose();onStop();
    }
    try{
        const {createDancePose}=await import(characterId==='santa-tpose-candidate'?'./common-dance-engine.mjs?v=retarget-421-santa-424':'./common-dance-engine.mjs?v=retarget-421');
        pose=await createDancePose(T,{id,original,characterId,limbs,groundHeightAt,stageYaw,canPlay,neonPolish});
        const error=await primedPlay;if(error)throw error;
        if(!canPlay())throw Error('듀엣 재생이 취소되었습니다.');
        audio.currentTime=0;audio.loop=loop;audio.volume=1;if(audio.paused)await audio.play();
        if(!canPlay())throw Error('듀엣 재생이 취소되었습니다.');
        audio.onended=stop;audio.onerror=()=>{stop();onError(Error('듀엣 음원 로딩 실패'));};
        pose.apply(0);
        return {danceId:id,get active(){return active;},get time(){return audio.currentTime;},tick(){if(!active)return false;if(!canPlay()){stop();return false;}pose.apply(Math.min(audio.currentTime,pose.duration));return true;},stop};
    }catch(error){stop();throw error;}
}
