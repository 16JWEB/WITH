import {createArrest2FloorGuard,createUsagiArrest2FloorGuard} from './arrest2-floor-guard.mjs?v=retarget-420';
import {requireDanceRigProfile} from './dance-rig-profiles.mjs?v=retarget-420';
import {bindSharedLandmarkPose} from './firestarter-motion.mjs?v=retarget-420';
import {loadArrestLandmarkMotion} from './arrest2-shared-motion.mjs?v=retarget-420';
import {withApprenticeGroundBind} from '../apprentice-ground-bind.mjs?v=1';
import {bindArrestHandCues} from './arrest2-quick-fix.mjs?v=retarget-420';
import {resolveDanceSkeleton} from './shared-dance-retarget.mjs?v=retarget-420';
import {loadArrest2Head,bindArrest2Head} from './arrest2-head-track.mjs?v=retarget-420';
import {accentKnee,arrestV006KneeGain,arrestV006Enabled} from './arrest2-v006-review.mjs?v=retarget-420';

import {bindArrestCoreReview} from '../arrest2-core-review.mjs';
import {bindArrestPelvisReview} from '../arrest2-pelvis-review.mjs?v=neon-planted-389';
import {loadOverheadReference,bindOverheadReview} from '../arrest2-overhead-review.mjs?v=neon-planted-389';

import {bindArrestMeshTargets} from '../arrest2-mesh-target-review.mjs?v=neon-planted-389';

import {bindArrestOverheadFaceAccent} from './arrest2-overhead-face-accent.mjs?v=retarget-420';

import {bindArrestRebound} from './arrest2-rebound-accent.mjs?v=retarget-420';

import {bindArrestHeadBeat} from '../arrest2-head-beat-test.mjs?v=1';

const loopPauseMs=1000, endingHoldMs=250;
const audioFile=new URL('../assets/motion/arrest-41s.m4a',import.meta.url);

export async function createArrest2Pose(T,{parent,original,canPlay=()=>true,characterId='usagi',limbs,groundHeightAt=()=>0,floorRoot=original.parent,coreReview=true,pelvisReview=true,overheadReview=true,meshReview=true,faceAccent=true,reboundReview=true,headBeatTest=false,rootTravel=true}){
    const profile=requireDanceRigProfile(characterId);
    const nativeRig=profile.family==='pmx',compact=profile.family==='compact';
    const overheadSource=nativeRig&&overheadReview?await loadOverheadReference():null;
    if(!canPlay())throw Error('Playback was cancelled');
    let motion;
    if(nativeRig){
        const {bindPmxArrest2Source}=await import('./pmx-arrest2-source.mjs?v=retarget-420');
        motion=await bindPmxArrest2Source(T,original,canPlay,{mapping:profile.mapping});
    }else{
        const [clip,headTrack]=await Promise.all([loadArrestLandmarkMotion(T),loadArrest2Head()]);
        if(!canPlay())throw Error('Playback was cancelled');
        const bind=()=>bindSharedLandmarkPose(T,{deferSurface:true,characterId,original,limbs,clip,floorRoot,groundHeightAt,rootTravel:compact&&rootTravel});
        const base=withApprenticeGroundBind(original,bind);
        try{
            const {mapping:m}=resolveDanceSkeleton(original,profile.mapping);
            const neckRest=m.neck?.quaternion.clone();
            const head=m.neck&&m.head?bindArrest2Head(T,original,headTrack,m):null;
            const hands=bindArrestHandCues(T,original,profile.mapping);
            const leftLeg=[m.thighL,m.shinL,m.footL];
            const review=arrestV006Enabled();
            motion={...base,apply(seconds){
                if(neckRest)m.neck.quaternion.copy(neckRest);
                base.apply(seconds);
                head?.(seconds);
                hands(seconds);
                const gain=review?arrestV006KneeGain(seconds):0;
                if(gain){
                    const forward=m.thighL.getWorldPosition(new T.Vector3()).sub(m.thighR.getWorldPosition(new T.Vector3())).cross(new T.Vector3(0,1,0)).normalize();
                    accentKnee(T,leftLeg,forward,gain);
                }
            },dispose(){
                if(neckRest)m.neck.quaternion.copy(neckRest);
                base.dispose();
            }};
        }catch(error){base.dispose();throw error;}
    }
    const accent=headBeatTest?bindArrestHeadBeat(T,original,compact?limbs:null):
        faceAccent?bindArrestOverheadFaceAccent(T,original,profile.mapping):null;
    if(!canPlay()){
        motion.dispose();
        throw Error('Playback was cancelled');
    }

    const floorGuard=nativeRig?createArrest2FloorGuard(T,{mesh:original,player:parent,groundHeightAt}):compact?createUsagiArrest2FloorGuard(T,{rig:original,limbs,player:parent,groundHeightAt}):null;
    let core,pelvis,overhead,meshTargets;
    if(overheadSource&&meshReview)meshTargets=bindArrestMeshTargets(T,original);
    if(overheadSource)overhead=bindOverheadReview(T,original,overheadSource);
    if(nativeRig&&pelvisReview)pelvis=bindArrestPelvisReview(T,original,{overhead:!!overhead});
    if(nativeRig&&coreReview)core=bindArrestCoreReview(T,original);
    const rebound=reboundReview?bindArrestRebound(T,original,profile.mapping):null;
    function apply(seconds){rebound?.clear();accent?.clear();meshTargets?.clear();pelvis?.clear();overhead?.clear();core?.clear();floorGuard?.clear();motion.apply(seconds);floorGuard?.apply(motion.groundClearance?.(seconds)??null);core?.apply(seconds);overhead?.apply(seconds);pelvis?.apply(seconds);meshTargets?.apply(seconds);accent?.apply(seconds);rebound?.apply(seconds);motion.syncSurface?.();}
    const applyLoopTransition=motion.applyLoopTransition?(progress)=>{
        rebound?.clear();accent?.clear();meshTargets?.clear();pelvis?.clear();overhead?.clear();core?.clear();floorGuard?.clear();
        motion.applyLoopTransition(progress);
        floorGuard?.apply(null);
    }:null;
    return {duration:motion.duration,headBeatRevision:accent?.revision??null,reboundStats:rebound?.stats??null,upperBodyRevision:motion.upperBodyRevision??null,coreRevision:core?.revision??null,coreStats:core?.stats??null,pelvisRevision:pelvis?.revision??null,pelvisStats:pelvis?.stats??null,overheadRevision:overhead?.revision??null,overheadStats:overhead?.stats??null,meshTargetRevision:meshTargets?.revision??null,meshTargetStats:meshTargets?.stats??null,apply,applyLoopTransition,dispose(){rebound?.clear();accent?.clear();meshTargets?.clear();pelvis?.clear();overhead?.clear();core?.clear();floorGuard?.dispose();motion.dispose();original.updateWorldMatrix(true,true);}};

}

export async function startArrest2(T,{parent,original,canPlay,characterId='usagi',limbs,groundHeightAt,primedAudio=null,primedPlay=null,onError=()=>{},headBeatTest=false}){
    if(!canPlay())throw Error('Move to a clear area and stop moving');
    const audio=primedAudio??new Audio(audioFile);
    audio.preload='auto';
    // Owner visual review: V007/V008 overhead arm candidates cause shoulder/arm jitter.
    // Restore the pre-overhead V006 playback; keep the candidate layers available for offline review and preserve the pinky cue.
    const {createDancePose}=await import('./common-dance-engine.mjs?v=retarget-420');
    const motion=await createDancePose(T,{id:'arrest2',parent,original,canPlay,characterId,limbs,groundHeightAt,headBeatTest});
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
