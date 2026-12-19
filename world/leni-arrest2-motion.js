import {loadDanceMaster} from './shared-dance-masters.mjs?v=common-dance-369';
import {bakeArrestReference} from './arrest-reference-retarget.mjs';
import {requireDanceRigProfile} from './dance-rig-profiles.mjs?v=common-dance-369';
import {bindArrest2Head,loadArrest2Head} from './arrest2-head-track.mjs?v=pmx-head1';
import {polishScalars,polishQuaternions} from './arrest2-motion-polish.mjs?v=1';
import {createLeniArrest2Fix} from './arrest2-quick-fix.mjs?v=hands1821-roll2';
import {adminArrestV005Buffer,adminArrestV005Enabled} from './arrest2-knee-v005-admin.mjs?v=1';
import {createArrestV006Native} from './arrest2-v006-review.mjs';

export function decodeLeniArrest2(T,buffer,rig){
    const view=new DataView(buffer);
    if(view.byteLength<12||view.getUint32(0)!==0x574c4132)throw Error('Invalid Leni motion header');
    const headerBytes=view.getUint32(4,true),start=8+headerBytes;
    if(start>view.byteLength||headerBytes%4!==0)throw Error('Invalid Leni motion length');
    const header=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,8,headerBytes)));
    const {fps,frameCount,tracks}=header;
    if(fps!==60||frameCount!==2472||!Array.isArray(tracks)||tracks.length!==59){
        throw Error('Unexpected Leni motion channels');
    }
    const times=Float32Array.from({length:frameCount},(_,i)=>i/fps);
    const bound=new Set();
    const channels=tracks.map(({bone,kind,offset})=>{
        const target=rig.getObjectByName(bone);
        const rotation=kind==='rotation',position=kind==='translation';
        const length=frameCount*(rotation?4:3);
        const key=target?.uuid+'.'+kind;
        const bytes=rotation?2:4;
        if(!target?.isBone||!rotation&&!position||!Number.isInteger(offset)||offset<0||offset%bytes!==0||
            start+offset+length*bytes>buffer.byteLength||bound.has(key)){
            throw Error('Missing or incompatible Leni bone '+bone);
        }
        bound.add(key);
        if(position){
            const values=new Float32Array(buffer,start+offset,length);
            if(!values.every(Number.isFinite))throw Error('Invalid Leni root motion');
            return new T.VectorKeyframeTrack(target.uuid+'.position',times,polishScalars(values,frameCount,3,'root',[0,2]));
        }
        const original=new Int16Array(buffer,start+offset,length);
        const values=new Float32Array(length),q=new T.Quaternion();
        for(let i=0;i<length;i+=4){
            q.set(original[i],original[i+1],original[i+2],original[i+3]);
            if(q.lengthSq()===0)throw Error('Invalid Leni joint rotation');
            q.normalize().toArray(values,i);
        }
        const name=bone.normalize('NFKC');
        const polishKind=/^[左右]手首$/.test(name)?'wrist':/^(首|頭)$/.test(name)?'head':null;
        return new T.QuaternionKeyframeTrack(target.uuid+'.quaternion',times,polishKind?polishQuaternions(T,values,frameCount,polishKind):values);
    });
    return new T.AnimationClip('체포2',frameCount/fps,channels);
}

const generatedReference=new WeakMap();
export async function bindLeniArrest2(T,rig,{upperBodyPatchActive=false,pinkySide='right',referenceRest=requireDanceRigProfile('leni').referenceRest}={}){
    const [master,headTrack]=await Promise.all([loadDanceMaster('arrest2'),loadArrest2Head()]);
    let byMaster=generatedReference.get(T);if(!byMaster){byMaster=new WeakMap();generatedReference.set(T,byMaster);}
    let byProfile=byMaster.get(master);if(!byProfile){byProfile=new WeakMap();byMaster.set(master,byProfile);}
    let raw=byProfile.get(referenceRest);
    if(!raw){raw=bakeArrestReference(T,master.clip,referenceRest);byProfile.set(referenceRest,raw);}
    const clip=decodeLeniArrest2(T,adminArrestV005Buffer(raw,'leni'),rig);
    const review=adminArrestV005Enabled();
    const snapshot=review?rig.skeleton.bones.map(b=>({b,p:b.position.clone(),q:b.quaternion.clone(),s:b.scale.clone()})):null;
    // AnimationMixer may skip rewriting an unchanged sample even though a
    // procedural correction mutated the bone. In review mode sample the
    // exact same tracks directly, starting from identical native transforms.
    const byUuid=review?new Map(rig.skeleton.bones.map(b=>[b.uuid,b])):null;
    const samplers=review?clip.tracks.map(track=>{const [uuid,property]=track.name.split('.');const b=byUuid.get(uuid);if(!b)throw Error('Missing Leni review track target');return {target:b[property],sample:track.createInterpolant()};}):null;
    const restore=()=>{if(snapshot)for(const {b,p,q,s} of snapshot){b.position.copy(p);b.quaternion.copy(q);b.scale.copy(s);}};
    const mixer=new T.AnimationMixer(rig);
    const fix=createLeniArrest2Fix(T,rig,{correctNeck:false,gunGap:.65,pinkySide});
    const applyHead=bindArrest2Head(T,rig,headTrack);
    const reviewV006=createArrestV006Native(T,rig,{clearanceEnabled:!upperBodyPatchActive});
    const action=mixer.clipAction(clip);
    action.setLoop(T.LoopOnce,1);
    action.clampWhenFinished=true;
    if(!review)action.play();
    let previousTime=0;
    return {
        duration:clip.duration,
        animatedBones:new Set(clip.tracks.map(t=>t.name.split('.')[0])),
        translatedBones:new Set(clip.tracks.filter(t=>t.name.endsWith('.position')).map(t=>t.name.split('.')[0])),
        apply(seconds){
            if(review){restore();for(const {target,sample} of samplers){target.fromArray(sample.evaluate(Math.max(0,Math.min(clip.duration,seconds))));if(target.isQuaternion)target.normalize();}rig.updateWorldMatrix(true,true);}
            else{if(seconds<previousTime)action.reset().play();mixer.setTime(seconds);}
            fix(seconds);
            applyHead(seconds);
            reviewV006(seconds);
            previousTime=seconds;
        },
        dispose(){mixer.stopAllAction();mixer.uncacheRoot(rig);restore();if(review){rig.updateWorldMatrix(true,true);rig.skeleton.update();}}
    };
}
