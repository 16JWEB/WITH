import {createArrest2FloorGuard,createUsagiArrest2FloorGuard} from './arrest2-floor-guard.mjs?v=2';
import {createLeniArrest2Fix} from './arrest2-quick-fix.mjs?v=parallel2';
import {ARREST2_MOTION} from './motion-academy-products.js';
import {bindLiveUsagiArrest,loadArrestMotion} from './usagi-arrest-player.js?v=codex-hands1';

const audioFile=new URL('./assets/motion/arrest-41s.m4a',import.meta.url);

export async function startArrest2(T,{parent,original,canPlay,characterId='usagi',limbs,groundHeightAt}){
    if(!canPlay())throw Error('Move to a clear area and stop moving');
    const audio=new Audio(audioFile);
    audio.preload='auto';
    const nativeRig=characterId!=='usagi';
    let motion,felixFix=null,felixRest=null;
    if(characterId==='leni'){
        const {bindLeniArrest2}=await import('./leni-arrest2-motion.js?v=codex-hands1');
        motion=await bindLeniArrest2(T,original);
    }else if(nativeRig){
        const {bindSharedDance,decodeSharedDance}=await import('./shared-dance-retarget.mjs?v=felix1');
        const response=await fetch(new URL('./assets/motion/arrest2-shared.motion',import.meta.url));
        if(!response.ok)throw Error('Shared dance motion unavailable');
        motion=bindSharedDance(T,original,decodeSharedDance(await response.arrayBuffer()));
        felixFix=createLeniArrest2Fix(T,original,{correctNeck:false});
        felixRest=original.skeleton?.bones.map(b=>({b,q:b.quaternion.clone()}))??[];
        if(felixFix.mappedHands!==2)console.warn('Arrest2 Felix hand cue mapping:',felixFix.mappedHands,'/2');
    }else{
        motion=bindLiveUsagiArrest(T,original,limbs,await loadArrestMotion(ARREST2_MOTION),ARREST2_MOTION);
    }
    if(!canPlay()){
        motion.dispose();
        throw Error('Playback was cancelled');
    }

    const floorGuard=nativeRig?createArrest2FloorGuard(T,{mesh:original,player:parent,groundHeightAt}):createUsagiArrest2FloorGuard(T,{rig:original,limbs,player:parent,groundHeightAt});
    function resetFelix(){if(felixRest)for(const {b,q} of felixRest)b.quaternion.copy(q);}
    function applyPose(seconds){floorGuard?.clear();resetFelix();motion.apply(seconds);felixFix?.(seconds);floorGuard?.apply();}
    const carrier=new T.Group();
    carrier.name='Arrest2 rehearsal';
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
        floorGuard?.dispose();
        motion.dispose();
        resetFelix();
        original.updateWorldMatrix(true,true);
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
        started=true;
        applyPose(audio.currentTime);
        return {
            get active(){return active;},
            tick(){if(active)applyPose(Math.min(audio.currentTime,motion.duration));},
            stop
        };
    }catch(error){
        stop();
        throw error;
    }
}
