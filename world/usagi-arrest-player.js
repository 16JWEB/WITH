import {makeLimb} from './rig-v3.js?v=3';
import {createDynamicHand} from './arrest2-dynamic-hand.js';
import {createUsagiReferenceShell} from './arrest2-reference-shell.js';
import {createArrestClearance} from './usagi-arrest-clearance.js';
import {createPreviewNeck} from './usagi-neck-motion.js';
import {ARREST_MOTION,ARREST2_MOTION} from './motion-academy-products.js';
import {arrest2FingerAngles,arrest2HandCue,fixUsagiArrest2Waist,fixUsagiArrest2Whistle} from './arrest2-quick-fix.mjs';

const stride=219,header=12,units=8192;
const clipRequests=new Map();

export function loadArrestMotion(product=ARREST_MOTION){
    const {asset,frameCount,fps}=product;
    let request=clipRequests.get(asset);
    if(!request){
        request=fetch(new URL(asset,import.meta.url)).then(async response=>{
            if(!response.ok)throw Error('Motion unavailable');
            const data=new DataView(await response.arrayBuffer());
            if(data.byteLength!==header+frameCount*stride*2||data.getUint32(0)!==0x57554d41||
                [1,fps,frameCount,stride].some((value,i)=>data.getUint16(4+i*2,true)!==value)){
                throw Error('Invalid Usagi motion');
            }
            return new Int16Array(data.buffer,header);
        }).catch(error=>{clipRequests.delete(asset);throw error;});
        clipRequests.set(asset,request);
    }
    return request;
}

export function createArrestRig(T,clip,product=ARREST_MOTION,{maxAnisotropy=1,worldClearance=false}={}){
    const {frameCount,fps}=product;
    const rig=new T.Group();
    rig.name=product.name;
    const material=new T.MeshStandardMaterial({color:0xffeab5,roughness:.8});
    const parts=[],hands=[];
    for(const side of [-1,1]){
        const arm=makeLimb(T,material,{side,kind:'arm'});
        const leg=makeLimb(T,material,{side,kind:'leg'});
        rig.add(arm.group,leg.group);
        hands.push({arm,side:side<0?'right':'left',skin:arm.skin,original:arm.skin.geometry,hand:createDynamicHand(T,arm,side,{continuous:true})});
        arm.group.scale.setScalar(.77);
        parts.push(arm,leg);
    }
    const shell=createUsagiReferenceShell(T,rig,{maxAnisotropy});
    shell.shell.scale.setScalar(.65);
    const neck=createPreviewNeck(T,rig,shell.shell);
    const clearArms=worldClearance?createArrestClearance(T,rig,neck,hands.map(({arm})=>arm)):null;
    const scratch=new T.Quaternion(), adjacent=new T.Quaternion();
    const fingerShape=new T.Quaternion(), fingerEuler=new T.Euler();
    const quickFix=product.id===ARREST2_MOTION.id;
    let lastPose=-1;
    let lastTransition=0;

    function apply(seconds,transition=0){
        const index=Math.min(frameCount-1,Math.max(0,seconds*fps));
        if(index!==lastPose||transition!==lastTransition){
            lastPose=index;
            lastTransition=transition;
            const frame=Math.floor(index),fraction=transition||index-frame;
            const b=transition?0:Math.min(frame+1,frameCount-1)*stride;
            const a=frame*stride;
            let k=0;
            const value=()=>{const n=k++;return (clip[a+n]+fraction*(clip[b+n]-clip[a+n]))/units;};
            const orient=(q,stabilize=false)=>{
                q.set(clip[a+k],clip[a+k+1],clip[a+k+2],clip[a+k+3]).normalize();
                scratch.set(clip[b+k],clip[b+k+1],clip[b+k+2],clip[b+k+3]).normalize();
                q.slerp(scratch,fraction);
                if(stabilize&&!transition){
                    const before=Math.max(0,index-2),after=Math.min(frameCount-1,index+2);
                    const blend=(time,target)=>{
                        const low=Math.floor(time)*stride+k;
                        const high=Math.min(Math.floor(time)+1,frameCount-1)*stride+k;
                        target.set(clip[low],clip[low+1],clip[low+2],clip[low+3]).normalize();
                        adjacent.set(clip[high],clip[high+1],clip[high+2],clip[high+3]).normalize();
                        target.slerp(adjacent,time%1);
                    };
                    blend(before,scratch);
                    q.slerp(scratch,.2);
                    blend(after,scratch);
                    q.slerp(scratch,1/6);
                }
                k+=4;
            };
            rig.position.set(value(),value(),value());
            orient(rig.quaternion);
            neck.apply(value(),value(),value());
            shell.setExpression(value()<0?-1:1,value(),value());
            for(const [partIndex,part] of parts.entries()){
                part.group.position.set(value(),value(),value());
                orient(part.group.quaternion);
                for(const [boneIndex,bone] of part.bones.entries()){
                    orient(bone.quaternion,worldClearance&&partIndex%2===0&&boneIndex===2);
                }
                part.bones[1].position.y=value();
                part.bones[2].position.y=value();
            }
            if(quickFix){
                rig.updateWorldMatrix(true,true);
            }
            for(const {arm,side,skin,hand,original} of hands){
                const cue=quickFix?arrest2HandCue(transition>=.5?0:seconds,side):null;
                if(cue?.pose==='waist')fixUsagiArrest2Waist(T,rig,arm,side,cue.weight);
                if(cue?.pose==='whistle')fixUsagiArrest2Whistle(T,shell,arm,cue.weight*cue.grip);
                hand.setUpperExtension(Math.max(0,-arm.bones[1].position.y-.219));
                const originalAmount=value();
                const amount=cue?T.MathUtils.lerp(originalAmount,cue.pose==='waist'?.76:.95,cue.weight):originalAmount;
                const geometry=quickFix||amount>1e-5?hand.geometry:original;
                if(skin.geometry!==geometry){skin.geometry=geometry;skin.updateMorphTargets();}
                const bends=cue?arrest2FingerAngles(cue.pose,cue.promise,cue.grip):null;
                const promise=cue?.pose==='promise'?1:cue?.promise??0;
                for(const [i,digit] of hand.digits.entries()){
                    for(const [j,bone] of digit.bones.entries()){
                        orient(bone.quaternion);
                        if(cue){
                            const spread=j===0
                                ?(side==='right'?-1:1)*(i===0?(cue.pose==='threeFinger'?.25:promise*.38):i===4?-promise*.22:0)
                                :0;
                            fingerShape.setFromEuler(fingerEuler.set(-bends[i][j],0,spread));
                            bone.quaternion.slerp(fingerShape,cue.weight);
                        }
                    }
                }
                hand.updateShape(amount);
            }
            clearArms?.();

        }
    }
    function dispose(){
        shell.dispose();
        for(const part of parts){part.skin.geometry.dispose();part.skin.skeleton.dispose();}
        for(const {skin,hand,original} of hands)(skin.geometry===original?hand.geometry:original).dispose();
        material.dispose();
        rig.removeFromParent();
    }
    return {
        group:rig,apply,dispose,duration:frameCount/fps,
        applyLoopTransition(progress){
            apply((frameCount-1)/fps,T.MathUtils.smoothstep(progress,0,1));
        }
    };
}


export function createArrestPlayer(T,canvas,clip,product=ARREST_MOTION){
    const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false});
    renderer.setSize(480,480,false);
    renderer.setClearColor(0x263140);
    renderer.toneMapping=T.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1.25;
    const scene=new T.Scene(), camera=new T.OrthographicCamera(-1.35,1.35,1.35,-1.35,.05,30);
    const motion=createArrestRig(T,clip,product,{maxAnisotropy:renderer.capabilities.getMaxAnisotropy()});
    scene.add(motion.group,new T.HemisphereLight(0xfff0dc,0x97a9c7,2.35));
    const key=new T.DirectionalLight(0xffecd5,2.5);
    key.position.set(-2,4,5);
    scene.add(key);
    return {
        duration:motion.duration,
        render(seconds){
            motion.apply(seconds);
            const x=motion.group.position.x*.55;
            camera.position.set(x,1.30,8);
            camera.lookAt(x,.95,0);
            renderer.render(scene,camera);
        },
        dispose(){motion.dispose();renderer.dispose();}
    };
}
