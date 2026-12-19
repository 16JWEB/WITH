import {aimArrest2Arm} from './arrest2-quick-fix.mjs';
import {danceRigProfile} from './dance-rig-profiles.mjs';
import {resolveDanceSkeleton} from './shared-dance-retarget.mjs';

const smooth=(t,start,end)=>{const u=Math.max(0,Math.min(1,(t-start)/(end-start))); return u*u*(3-2*u);};
const weights=t=>smooth(t,3.43,3.66)*(1-smooth(t,4.69,5.10));
function actorNodes(actor, side){
    const profile=danceRigProfile(actor.characterId);
    if(!profile||!actor.original)return null;
    if(profile.family==='compact'){
        const bones=actor.limbs?.find(p=>p.side===(side==='L'?1:-1))?.arm?.bones;
        return bones?.slice(0,3);
    }
    const {mapping:m}=resolveDanceSkeleton(actor.original,profile.mapping);
    return [m['upperArm'+side],m['lowerArm'+side],m['hand'+side]];
}

// Bind once per duet, after rigs are loaded. Apply after both poses for the
// same shared audio timestamp. The guide follows the actual A shoulder,
// never a fixed height or another character's skeleton.
export function bindNeonShoulderReach(T,actorA,actorB){
    const leftA=actorNodes(actorA,'L'),rightA=actorNodes(actorA,'R'),leftB=actorNodes(actorB,'L');
    if(!leftA?.[0]||!rightA?.[0]||!leftB||leftB.length!==3||leftB.some(b=>!b))return null;
    const near=leftA[0],far=rightA[0],[upper,elbow,wrist]=leftB;
    const aMap=resolveDanceSkeleton(actorA.original,danceRigProfile(actorA.characterId)?.mapping).mapping;
    const bMap=resolveDanceSkeleton(actorB.original,danceRigProfile(actorB.characterId)?.mapping).mapping;
    const head=aMap.head??actorA.original.getObjectByName('Sculpted seamless head and body');
    const fingers=['Thumb','Index','Middle','Ring','Pinky'].map(name=>bMap[name+'3L']).filter(Boolean);
    const V=()=>new T.Vector3(),Q=()=>new T.Quaternion();
    const a=V(),b=V(),u=V(),e=V(),h=V(),axis=V(),goal=V(),target=V(),pole=V(),wristWorld=Q(),parent=Q();
    const headCenter=V(),finger=V(),away=V(),push=V(),offset=V();
    return t=>{
        const w=weights(t);
        if(!w)return;
        near.getWorldPosition(a);far.getWorldPosition(b);
        upper.getWorldPosition(u);elbow.getWorldPosition(e);wrist.getWorldPosition(h);
        const shoulderWidth=a.distanceTo(b),armLength=u.distanceTo(e)+e.distanceTo(h);
        if(shoulderWidth<.04||armLength<.04||a.distanceTo(u)>2.2*armLength)return;
        // Stay on the exposed shoulder surface toward B and slightly below
        // the shoulder bone, away from A's collar/head. Never force a full
        // extension, which would snap at max reach as the dancers move.
        axis.copy(u).sub(a).normalize();
        const standOff=Math.max(.08,Math.min(.13,shoulderWidth*.28));
        goal.copy(a).addScaledVector(axis,standOff);goal.y-=shoulderWidth*.055;
        target.copy(h).lerp(goal,w*.93).sub(u);
        const dist=target.length();
        if(dist<=1e-6)return;
        const maxReach=armLength*(.991-.027*w);
        if(dist>maxReach)target.multiplyScalar(maxReach/dist);
        target.add(u);
        if(head&&fingers.length){
            // Preserving world wrist orientation keeps the fingertip offsets
            // fixed. Protect the partner's head from those offsets as well as
            // from the wrist; a short A paired with a tall B needs this most.
            head.getWorldPosition(headCenter);
            const safe=Math.max(.145,Math.min(.185,shoulderWidth*.49));
            for(let iter=0;iter<3;iter++){
                offset.copy(target).sub(h);let penetration=0;
                for(const bone of [wrist,...fingers]){
                    bone.getWorldPosition(finger);
                    away.copy(finger).add(offset).sub(headCenter);
                    const gap=away.length(),overlap=safe-gap;
                    if(overlap>penetration&&gap>1e-5){penetration=overlap;push.copy(away).multiplyScalar(1/gap);}
                }
                if(penetration<1e-4)break;
                target.addScaledVector(push,penetration*w).sub(u);
                if(target.length()>maxReach)target.setLength(maxReach);
                target.add(u);
            }
        }
        pole.copy(e);pole.y-=armLength*.13*w;
        wrist.getWorldQuaternion(wristWorld);
        aimArrest2Arm(T,upper,elbow,wrist,target,1,pole);
        wrist.quaternion.copy(wrist.parent.getWorldQuaternion(parent).invert().multiply(wristWorld));
        wrist.updateWorldMatrix(false,true);
        actorB.original.skeleton?.update();
    };
}
