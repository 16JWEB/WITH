import {DUET_TRACKS} from './duet-motion-catalog.mjs?v=neon-023-exit1';
import {decodeSharedDance} from './shared-dance-retarget.mjs?v=vroid-dance1';
import {bindHumanoidFirestarter,bindLiveUsagiFirestarter} from './firestarter-motion.mjs?v=duet-runtime2';

import {createNeonRetreatContact} from './neon-retreat-contact-admin.mjs?v=neon-023-ground1';

const cache=new Map();
export function loadDuetMotion(id){
    const track=DUET_TRACKS[id];
    if(!track)throw Error('등록되지 않은 듀엣 안무');
    if(!cache.has(id)){
        const fetchAsset=path=>fetch(new URL(path,import.meta.url),{cache:'no-cache'}).then(response=>{
            if(!response.ok)throw Error('듀엣 모션 파일을 불러올 수 없습니다.');
            return response.arrayBuffer();
        });
        cache.set(id,Promise.all([fetchAsset(track.motion),fetchAsset(track.support)]).then(([motion,support])=>{
            const clip=decodeSharedDance(motion),header=new DataView(support);
            if(Math.abs(clip.count/clip.fps-track.duration)>1/clip.fps||support.byteLength!==8+3*clip.count||header.getUint32(0)!==0x57465331||header.getUint32(4,true)!==clip.count)throw Error('듀엣 안무 시간축 또는 접지 파일 불일치');
            return {...clip,support:new Uint8Array(support,8),rootTravelDepth:.63,headMarkersFromBvh:true};
        }).catch(error=>{cache.delete(id);throw error;}));
    }
    return cache.get(id);
}

export async function createDuetPose(T,{id,original,characterId,limbs,floorRoot,groundHeightAt,canPlay=()=>true}){
    if(!canPlay())throw Error('듀엣 테스트 권한이 없습니다.');
    const clip=await loadDuetMotion(id);
    if(!canPlay())throw Error('듀엣 재생이 취소되었습니다.');
    const pose=characterId==='usagi'
        ?bindLiveUsagiFirestarter(T,original,limbs,clip,{heightAt:groundHeightAt})
        :bindHumanoidFirestarter(T,original,clip,floorRoot??original.parent,{rootTravel:true});
    const retreat=id==='duet-b'?createNeonRetreatContact(T,{original,characterId,limbs,floorRoot:floorRoot??original.parent,groundHeightAt}):null;
    return {duration:DUET_TRACKS[id].duration,apply(seconds){
        const t=Math.max(0,Math.min(seconds,DUET_TRACKS[id].duration));
        pose.apply(t);retreat?.(t);
    },dispose(){pose.dispose();}};
}

export async function startDuet(T,{id,original,characterId,limbs,groundHeightAt,canPlay,primedAudio,primedPlay,onError=()=>{},onStop=()=>{}}){
    const audio=primedAudio;
    let pose=null,active=true;
    function stop(){
        if(!active)return;
        active=false;audio.loop=false;audio.onended=null;audio.onerror=null;audio.pause();audio.removeAttribute('src');audio.load();pose?.dispose();onStop();
    }
    try{
        pose=await createDuetPose(T,{id,original,characterId,limbs,groundHeightAt,canPlay});
        const error=await primedPlay;if(error)throw error;
        if(!canPlay())throw Error('듀엣 재생이 취소되었습니다.');
        audio.currentTime=0;audio.loop=true;audio.volume=1;if(audio.paused)await audio.play();
        if(!canPlay())throw Error('듀엣 재생이 취소되었습니다.');
        audio.onended=stop;audio.onerror=()=>{stop();onError(Error('듀엣 음원 로딩 실패'));};
        pose.apply(0);
        return {danceId:id,get active(){return active;},get time(){return audio.currentTime;},tick(){if(!active)return false;if(!canPlay()){stop();return false;}pose.apply(Math.min(audio.currentTime,pose.duration));return true;},stop};
    }catch(error){stop();throw error;}
}
