import {ARREST2_MOTION} from './motion-academy-products.js';
import {createArrestRig,loadArrestMotion} from './usagi-arrest-player.js?v=soft-hand1';

const audioFile=new URL('./assets/motion/arrest-41s.m4a',import.meta.url);

export async function startArrest2(T,{parent,original,canPlay,characterId='usagi',onError=()=>{}}){
    if(!canPlay())throw Error('Move to a clear area and stop moving');
    const audio=new Audio(audioFile);
    audio.preload='auto';
    const nativeRig=characterId!=='usagi';
    let motion;
    if(characterId==='leni'){
        const {bindLeniArrest2}=await import('./leni-arrest2-motion.js?v=headfix1');
        motion=await bindLeniArrest2(T,original);
    }else if(nativeRig){
        const {bindSharedDance,decodeSharedDance}=await import('./shared-dance-retarget.mjs?v=felix-stability2');
        const response=await fetch(new URL('./assets/motion/arrest2-shared.motion',import.meta.url));
        if(!response.ok)throw Error('Shared dance motion unavailable');
        const clip=decodeSharedDance(await response.arrayBuffer());
        if(clip.fps!==ARREST2_MOTION.fps||clip.count!==ARREST2_MOTION.frameCount)throw Error('체포2 공통 안무 길이 불일치');
        motion=bindSharedDance(T,original,clip);
        if(new URLSearchParams(location.search).has('pmxVerify'))console.info('Felix Arrest2 retarget diagnostics',motion.diagnostics);
    }else{
        motion=createArrestRig(T,await loadArrestMotion(ARREST2_MOTION),ARREST2_MOTION);
    }
    if(!canPlay()){
        motion.dispose();
        throw Error('Playback was cancelled');
    }

    const carrier=new T.Group();
    carrier.name='Arrest2 rehearsal';
    if(!nativeRig)carrier.add(motion.group);
    let active=true;
    let timer=null;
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
        timer=setTimeout(async()=>{
            if(!active||!canPlay()){stop();return;}
            try{
                audio.currentTime=0;
                await audio.play();
            }catch{stop();}
        },1000);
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
            tick(){if(!active)return;try{motion.apply(Math.min(audio.currentTime,motion.duration));}catch(error){stop();onError(error?.message||String(error));}},
            stop
        };
    }catch(error){
        stop();
        throw error;
    }
}
