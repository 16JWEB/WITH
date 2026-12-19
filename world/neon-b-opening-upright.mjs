import {requireDanceRigProfile} from './dance-rig-profiles.mjs';
import {resolveDanceSkeleton} from './shared-dance-retarget.mjs?v=common-dance-369';

export function neonBOpeningUprightWeight(seconds){
    const u=Math.max(0,Math.min(1,(seconds-1.14)/.28));
    return 1-u*u*u*(10+u*(6*u-15));
}

// B is stacked behind A until the initial reveal. Correct its upper branch
// after normal retargeting: feeding a new torso basis into the shared solver
// also rotates the pelvis and shifts the already planted shoes on PMX rigs.
export function createNeonBOpeningUpright(T,{original,characterId}){
    const profile=requireDanceRigProfile(characterId);
    // The compact controller already subtracts the opening body basis.
    if(profile.family==='compact')return null;
    const m=resolveDanceSkeleton(original,profile.mapping).mapping;
    if(!m.pelvis||!m.chest||!m.upperArmL||!m.upperArmR||!m.thighL||!m.thighR)return null;
    const excluded=new Set();
    for(let b of [m.pelvis,m.thighL,m.thighR])for(;b;b=b.parent)excluded.add(b);
    let pivot=null;
    for(let b=m.chest;b?.isBone&&!excluded.has(b);b=b.parent)pivot=b;
    if(!pivot)return null;
    // If a custom rig places the arms on another branch, leave it untouched.
    const within=(bone)=>{for(let b=bone;b;b=b.parent)if(b===pivot)return true;return false;};
    if(!within(m.upperArmL)||!within(m.upperArmR)||(m.head&&!within(m.head)))return null;
    const from=new T.Vector3(),p=new T.Vector3(),tmp=new T.Vector3(),axis=new T.Vector3(),up=new T.Vector3(0,1,0);
    const parentInv=new T.Quaternion(),local=new T.Quaternion();
    const cached=new T.Quaternion();let changed=false;
    const apply=seconds=>{
        const w=neonBOpeningUprightWeight(seconds);
        if(w<=0)return;
        pivot.getWorldPosition(p);
        m.upperArmL.getWorldPosition(from).lerp(m.upperArmR.getWorldPosition(tmp),.5).sub(p);
        if(from.lengthSq()<1e-9)return;
        from.normalize();axis.crossVectors(from,up);
        const n=axis.length();if(n<1e-7)return;
        const radians=Math.min(.56,Math.atan2(n,from.dot(up)))*.90*w;
        pivot.parent.getWorldQuaternion(parentInv).invert();
        local.setFromAxisAngle(axis.multiplyScalar(1/n).applyQuaternion(parentInv),radians);
        cached.copy(pivot.quaternion);changed=true;
        pivot.quaternion.premultiply(local);
        pivot.updateWorldMatrix(false,true);
        original.skeleton?.update();
    };
    return {apply,restore(){if(!changed)return;changed=false;pivot.quaternion.copy(cached);pivot.updateWorldMatrix(false,true);}};
}
