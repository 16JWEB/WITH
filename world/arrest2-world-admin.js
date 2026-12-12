import {ARREST2_MOTION} from './motion-academy-products.js';
import {createArrestRig,loadArrestMotion} from './usagi-arrest-player.js';

const audioFile=new URL('./assets/motion/arrest-41s.m4a',import.meta.url);
const loopPauseMs=1000, endingHoldMs=250;

export async function startArrest2(T,{parent,original,canPlay,characterId='usagi',productId='arrest2'}){
    if(!canPlay())throw Error('Move to a clear area and stop moving');
    const firestarter=productId==='firestarter'
        ?await import('./firestarter-motion.mjs')
        :null;
    const audio=new Audio(firestarter?new URL(firestarter.FIRESTARTER_AUDIO,import.meta.url):audioFile);
    audio.preload='auto';
    const nativeRig=characterId!=='usagi';
    let motion;
    if(firestarter){
        const clip=await firestarter.loadFirestarterMotion();
        motion=nativeRig?firestarter.bindHumanoidFirestarter(T,original,clip,original.parent):firestarter.createUsagiFirestarter(T,clip);
    }else if(characterId==='leni'){
        const {bindLeniArrest2}=await import('./leni-arrest2-motion.js');
        motion=await bindLeniArrest2(T,original);
    }else if(nativeRig){
        const {bindSharedDance,decodeSharedDance}=await import('./shared-dance-retarget.mjs');
        const response=await fetch(new URL('./assets/motion/arrest2-shared.motion',import.meta.url));
        if(!response.ok)throw Error('Shared dance motion unavailable');
        motion=bindSharedDance(T,original,decodeSharedDance(await response.arrayBuffer()));
    }else{
        motion=createArrestRig(T,await loadArrestMotion(ARREST2_MOTION),ARREST2_MOTION,{worldClearance:true});
    }
    if(!canPlay()){
        motion.dispose();
        throw Error('Playback was cancelled');
    }

    const carrier=new T.Group();
    carrier.name=firestarter?'FIRESTARTER':'Arrest2 rehearsal';
    if(!nativeRig)carrier.add(motion.group);
    let active=true;
    let timer=null;
    let endedAt=null;
    let started=false;
    let previousVisibility=original.visible;

    function stop(){
        if(!active)return;
        active=false;
        clearTimeout(timer);
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
        carrier.removeFromParent();
        if(started)original.visible=previousVisibility;
        motion.dispose();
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
            }catch{stop();}
        },loopPauseMs);
    };
    audio.onerror=stop;
    try{
        await audio.play();
        if(!active||!canPlay()){
            stop();
            throw Error('Playback was cancelled');
        }
        previousVisibility=original.visible;
        if(!nativeRig)original.visible=false;
        started=true;
        if(!nativeRig)parent.add(carrier);
        motion.apply(audio.currentTime);
        return {
            get active(){return active;},
            tick(){
                if(!active)return;
                if(endedAt!==null&&motion.applyLoopTransition){
                    motion.applyLoopTransition((performance.now()-endedAt-endingHoldMs)/(loopPauseMs-endingHoldMs));
                    return;
                }
                motion.apply(Math.min(audio.currentTime,motion.duration));
            },
            stop
        };
    }catch(error){
        stop();
        throw error;
    }
}
