import {createArrest2FloorGuard,createUsagiArrest2FloorGuard} from './arrest2-floor-guard.mjs?v=felix-ground5';
import {ARREST2_MOTION} from './motion-academy-products.js';
import {bindLiveUsagiArrest,loadArrestMotion} from './usagi-arrest-player.js?v=gun-clearance3';

const audioFile=new URL('./assets/motion/arrest-41s.m4a',import.meta.url);

import {createArrest2FormationSession} from './arrest2-formation-session.mjs?v=1';

export async function bindArrest2Member(T,{parent,original,canPlay,characterId='usagi',limbs,groundHeightAt,prepare}){
    if(!canPlay())throw Error('Move to a clear area and stop moving');
    const nativeRig=characterId!=='usagi';
    let motion,floorGuard,cleanup;
    try{
    cleanup=prepare?.();
    if(characterId==='leni'){
        const {bindLeniArrest2}=await import('./leni-arrest2-motion.js?v=master-polish1');
        motion=await bindLeniArrest2(T,original);
    }else if(nativeRig){
        const {bindPmxArrest2Source}=await import('./pmx-arrest2-source.mjs?v=master-polish1');
        motion=await bindPmxArrest2Source(T,original,canPlay);
    }else{
        motion=bindLiveUsagiArrest(T,original,limbs,await loadArrestMotion(ARREST2_MOTION),ARREST2_MOTION);
    }
    if(!canPlay())throw Error('Playback was cancelled');
    floorGuard=nativeRig?createArrest2FloorGuard(T,{mesh:original,player:parent,groundHeightAt}):createUsagiArrest2FloorGuard(T,{rig:original,limbs,player:parent,groundHeightAt});
    let disposed=false;
    return {duration:motion.duration,apply(seconds){floorGuard?.clear();motion.apply(seconds);cleanup?.capture?.();floorGuard?.apply(characterId==='felix'?motion.groundClearance(seconds):null);},dispose(){
        if(disposed)return;disposed=true;
        try{floorGuard?.dispose();}finally{try{motion.dispose();}finally{cleanup?.();original.updateWorldMatrix(true,true);}}
    }};
    }catch(error){try{floorGuard?.dispose();}finally{try{motion?.dispose();}finally{cleanup?.();}}throw error;}
}

export async function startArrest2(T,{members,canPlay,onError,onStop,primedAudio=null,primedPlay=null,...main}){
    if(!canPlay())throw Error('Move to a clear area and stop moving');
    const audio=primedAudio??new Audio(audioFile);
    audio.preload='auto';
    return createArrest2FormationSession({
        members:members??[main],audio,canPlay,onError,onStop,primedPlay,
        bindMember:member=>bindArrest2Member(T,{...member,canPlay})
    });
}
