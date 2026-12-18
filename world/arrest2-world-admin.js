import {createArrest2FloorGuard,createUsagiArrest2FloorGuard} from './arrest2-floor-guard.mjs?v=felix-ground5';
import {ARREST2_MOTION} from './motion-academy-products.js?v=arrest-support-v004';
import {bindLiveUsagiArrest,loadArrestMotion} from './usagi-arrest-player.js?v=hands1821-roll2-paw2';

import {loadArrestUpperBody,bindArrestUpperBody,UPPER_BODY_REVISION} from './arrest2-upper-body-review.mjs';
import {bindArrestCoreReview} from './arrest2-core-review.mjs';
import {bindArrestPelvisReview} from './arrest2-pelvis-review.mjs?v=admin304';
import {loadOverheadReference,bindOverheadReview} from './arrest2-overhead-review.mjs?v=admin304';

import {bindArrestMeshTargets} from './arrest2-mesh-target-review.mjs?v=admin305';

import {bindArrestOverheadFaceAccent} from './arrest2-overhead-face-accent.mjs?v=1';

import {bindArrestRebound} from './arrest2-rebound-accent.mjs?v=1';

import {bindArrestHeadBeat} from './arrest2-head-beat-test.mjs?v=1';

const loopPauseMs=1000, endingHoldMs=250;
const audioFile=new URL('./assets/motion/arrest-41s.m4a',import.meta.url);

export async function createArrest2Pose(T,{parent,original,canPlay=()=>true,characterId='usagi',limbs,groundHeightAt=()=>0,coreReview=true,pelvisReview=true,overheadReview=true,meshReview=true,faceAccent=true,reboundReview=true,headBeatTest=false}){
    if(characterId==='apprentice'){
        if(!original?.parent)throw Error('수제자 골격을 찾을 수 없습니다.');
        const {bindApprenticeArrest}=await import('./apprentice-dance-admin.mjs?v=ground1');
        const accent=headBeatTest?bindArrestHeadBeat(T,original):faceAccent?bindArrestOverheadFaceAccent(T,original):null;
        const motion=await bindApprenticeArrest(T,original,original.parent,{canPlay,rootTravel:false});
        const rebound=reboundReview?bindArrestRebound(T,original):null;
        if(!accent&&!rebound)return motion;
        return {...motion,headBeatRevision:accent?.revision??null,reboundStats:rebound?.stats??null,apply(seconds){rebound?.clear();accent?.clear();motion.apply(seconds);accent?.apply(seconds);rebound?.apply(seconds);},dispose(){rebound?.clear();accent?.clear();motion.dispose();}};
    }
    const nativeRig=characterId!=='usagi';
    const accent=headBeatTest?bindArrestHeadBeat(T,original,nativeRig?null:limbs):nativeRig&&faceAccent?bindArrestOverheadFaceAccent(T,original):null;
    const patch=await loadArrestUpperBody(characterId);
    const overheadSource=nativeRig&&overheadReview?await loadOverheadReference():null;
    if(!canPlay())throw Error('Playback was cancelled');
    let motion;
    if(characterId==='leni'){
        const {bindLeniArrest2}=await import('./leni-arrest2-motion.js?v=hands1821-roll2');
        motion=await bindLeniArrest2(T,original,{upperBodyPatchActive:!!patch,pinkySide:'left'});
    }else if(nativeRig){
        const {bindPmxArrest2Source}=await import('./pmx-arrest2-source.mjs?v=hands1821-roll2');
        // Felix has wider knuckle spacing in its native PMX bind.
        motion=await bindPmxArrest2Source(T,original,canPlay,{gunGap:characterId==='felix'?.30:.70});
    }else{
        const clip=await loadArrestMotion(ARREST2_MOTION);
        if(!canPlay())throw Error('Playback was cancelled');
        motion=bindLiveUsagiArrest(T,original,limbs,clip,ARREST2_MOTION);
    }
    if(!canPlay()){
        motion.dispose();
        throw Error('Playback was cancelled');
    }

    const floorGuard=nativeRig?createArrest2FloorGuard(T,{mesh:original,player:parent,groundHeightAt}):createUsagiArrest2FloorGuard(T,{rig:original,limbs,player:parent,groundHeightAt});
    let applyUpper,core,pelvis,overhead,meshTargets;
    if(overheadSource&&meshReview)meshTargets=bindArrestMeshTargets(T,original);
    if(overheadSource)overhead=bindOverheadReview(T,original,overheadSource);
    if(nativeRig&&pelvisReview)pelvis=bindArrestPelvisReview(T,original,{overhead:!!overhead});
    if(nativeRig&&coreReview)core=bindArrestCoreReview(T,original);
    try{applyUpper=bindArrestUpperBody(T,original,limbs,characterId,patch);}catch(e){floorGuard?.dispose();motion.dispose();throw e;}
    const rebound=reboundReview?bindArrestRebound(T,original,characterId==='usagi'?limbs:null):null;
    function apply(seconds){rebound?.clear();accent?.clear();meshTargets?.clear();pelvis?.clear();overhead?.clear();core?.clear();applyUpper?.clear();floorGuard?.clear();motion.apply(seconds);floorGuard?.apply(characterId==='felix'?motion.groundClearance(seconds):null);applyUpper?.apply(seconds);core?.apply(seconds);overhead?.apply(seconds);pelvis?.apply(seconds);meshTargets?.apply(seconds);accent?.apply(seconds);rebound?.apply(seconds);}
    const applyLoopTransition=motion.applyLoopTransition?(progress)=>{
        rebound?.clear();accent?.clear();meshTargets?.clear();pelvis?.clear();overhead?.clear();core?.clear();applyUpper?.clear();floorGuard?.clear();
        motion.applyLoopTransition(progress);
        floorGuard?.apply(null);
    }:null;
    return {duration:motion.duration,headBeatRevision:accent?.revision??null,reboundStats:rebound?.stats??null,upperBodyRevision:applyUpper?UPPER_BODY_REVISION:motion.upperBodyRevision??null,coreRevision:core?.revision??null,coreStats:core?.stats??null,pelvisRevision:pelvis?.revision??null,pelvisStats:pelvis?.stats??null,overheadRevision:overhead?.revision??null,overheadStats:overhead?.stats??null,meshTargetRevision:meshTargets?.revision??null,meshTargetStats:meshTargets?.stats??null,apply,applyLoopTransition,dispose(){rebound?.clear();accent?.clear();meshTargets?.clear();pelvis?.clear();overhead?.clear();core?.clear();applyUpper?.clear();floorGuard?.dispose();motion.dispose();original.updateWorldMatrix(true,true);}};

}

export async function startArrest2(T,{parent,original,canPlay,characterId='usagi',limbs,groundHeightAt,primedAudio=null,primedPlay=null,onError=()=>{},headBeatTest=false}){
    if(!canPlay())throw Error('Move to a clear area and stop moving');
    const audio=primedAudio??new Audio(audioFile);
    audio.preload='auto';
    // Owner visual review: V007/V008 overhead arm candidates cause shoulder/arm jitter.
    // Restore the pre-overhead V006 playback; keep the candidate layers available for offline review and preserve the pinky cue.
    const motion=await createArrest2Pose(T,{parent,original,canPlay,characterId,limbs,groundHeightAt,overheadReview:false,meshReview:false,headBeatTest});
    const applyPose=seconds=>motion.apply(seconds);
    const carrier=new T.Group();
    carrier.name='Arrest2 rehearsal';
    let active=true;
    let timer=null;
    let endedAt=null;
    let started=false;
    let previousVisibility=original.visible;

    function stop(){
        if(!active)return;
        active=false;
        clearTimeout(timer);
        audio.onerror=null;audio.onended=null;
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
        carrier.removeFromParent();
        if(started)original.visible=previousVisibility;
        motion.dispose();
        original.updateWorldMatrix(true,true);
    }

    audio.onended=()=>{
        if(!active)return;
        endedAt=performance.now();
        timer=setTimeout(async()=>{
            if(!active||!canPlay()){stop();return;}
            try{
                motion.applyLoopTransition?.(1);
                audio.currentTime=0;
                await audio.play();
                endedAt=null;
            }catch(error){stop();onError(error);}
        },loopPauseMs);
    };
    audio.onerror=()=>{const error=Error(audio.error?.message||'음원 로딩 실패');stop();onError(error);};
    try{
        if(primedPlay){const error=await primedPlay;if(error)throw error;audio.currentTime=0;audio.volume=1;if(audio.paused)await audio.play();}else await audio.play();
        if(!active||!canPlay()){
            stop();
            throw Error('Playback was cancelled');
        }
        previousVisibility=original.visible;
        started=true;
        applyPose(audio.currentTime);
        return {
            get active(){return active;},
            get time(){return audio.currentTime;},
            get headBeatRevision(){return motion.headBeatRevision;},
            get upperBodyRevision(){return motion.upperBodyRevision;},
            get coreRevision(){return motion.coreRevision;},
            get pelvisRevision(){return motion.pelvisRevision;},
            get overheadRevision(){return motion.overheadRevision;},
            get meshTargetRevision(){return motion.meshTargetRevision;},
            tick(){
                if(!active)return;
                if(endedAt!==null&&motion.applyLoopTransition){
                    motion.applyLoopTransition((performance.now()-endedAt-endingHoldMs)/(loopPauseMs-endingHoldMs));
                    return;
                }
                try{applyPose(Math.min(audio.currentTime,motion.duration));}catch(error){stop();onError(error);}
            },
            stop
        };
    }catch(error){
        stop();
        throw error;
    }
}
