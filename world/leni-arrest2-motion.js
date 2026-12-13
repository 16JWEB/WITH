import {polishScalars,polishQuaternions} from './arrest2-motion-polish.mjs?v=1';
import {createLeniArrest2Fix} from './arrest2-quick-fix.mjs?v=taught-lock2';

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

export async function bindLeniArrest2(T,rig){
    const source=new URL('./assets/motion/leni-arrest2.motion?v=arrest-v003',import.meta.url);
    const response=await fetch(source);
    if(!response.ok)throw Error('Leni motion unavailable');
    const clip=decodeLeniArrest2(T,await response.arrayBuffer(),rig);
    const mixer=new T.AnimationMixer(rig);
    const fix=createLeniArrest2Fix(T,rig);
    const action=mixer.clipAction(clip);
    action.setLoop(T.LoopOnce,1);
    action.clampWhenFinished=true;
    action.play();
    // Administrator review: recover the head-only pitch correction from the
    // interrupted local quick-fix. Keep captured yaw and side tilt.
    const head=rig.getObjectByName('頭')??rig.skeleton?.bones.find(b=>b.name==='頭');
    const parentQ=new T.Quaternion(),facing=new T.Quaternion(),inRig=new T.Quaternion(),corrected=new T.Quaternion();
    const euler=new T.Euler(0,0,0,'XYZ'),downLimit=T.MathUtils.degToRad(3);
    function levelHead(){
        if(!head?.parent)return;
        rig.updateWorldMatrix(true,true);
        head.parent.getWorldQuaternion(parentQ);
        rig.getWorldQuaternion(facing);
        inRig.copy(facing).invert().multiply(parentQ).multiply(head.quaternion);
        euler.setFromQuaternion(inRig,'XYZ');
        if(euler.x>downLimit){
            euler.x=downLimit;
            head.quaternion.copy(parentQ.invert().multiply(facing).multiply(corrected.setFromEuler(euler))).normalize();
            head.updateWorldMatrix(false,true);
        }
    }
    let previousTime=0;
    return {
        duration:clip.duration,
        animatedBones:new Set(clip.tracks.map(t=>t.name.split('.')[0])),
        translatedBones:new Set(clip.tracks.filter(t=>t.name.endsWith('.position')).map(t=>t.name.split('.')[0])),
        apply(seconds){
            if(seconds<previousTime)action.reset().play();
            mixer.setTime(seconds);
            fix(seconds);
            levelHead();
            previousTime=seconds;
        },
        dispose(){mixer.stopAllAction();mixer.uncacheRoot(rig);}
    };
}
