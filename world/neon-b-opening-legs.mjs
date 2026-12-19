import {aimArrest2Arm} from './arrest2-quick-fix.mjs';
import {requireDanceRigProfile} from './dance-rig-profiles.mjs';
import {resolveDanceSkeleton} from './shared-dance-retarget.mjs?v=common-dance-369';

export function neonBOpeningLegWeight(seconds){
    if(!Number.isFinite(seconds)||seconds<0)return 0;
    const u=Math.max(0,Math.min(1,(seconds-1.04)/.35));
    return 1-u*u*u*(10+u*(6*u-15));
}

// Intro only: solve a bounded upward pelvis adjustment against the already
// retargeted ankles. Preserve their rotations too, leaving the shoe soles,
// root X/Z, and original first-step timing untouched.
export function createNeonBOpeningLegs(T,{original,characterId}){
    const profile=requireDanceRigProfile(characterId);
    if(profile.family==='compact')return null;
    const m=resolveDanceSkeleton(original,profile.mapping).mapping;
    const hip=m.pelvis;
    const legs=['L','R'].map(side=>['thigh','shin','foot'].map(k=>m[k+side]));
    const under=(node,ancestor)=>{for(let b=node?.parent;b;b=b.parent)if(b===ancestor)return true;return false;};
    if(!hip?.parent||legs.some(([a,b,c])=>!under(a,hip)||!under(b,a)||!under(c,b)))return null;
    const vector=()=>new T.Vector3(),quat=()=>new T.Quaternion();
    const hipPos=vector(),baseHip=vector(),disp=vector(),parentInv=quat();
    const state=legs.map(leg=>({leg,a:vector(),b:vector(),c:vector(),foot:quat(),saved:leg.map(quat)}));
    let changed=false;
    function restore(){
        if(!changed)return;
        changed=false;hip.position.copy(baseHip);
        for(const r of state)r.leg.forEach((b,i)=>b.quaternion.copy(r.saved[i]));
        hip.updateWorldMatrix(true,true);
    }
    function apply(t){
        const w=neonBOpeningLegWeight(t);
        if(!w)return;
        let lift=Infinity;
        for(const r of state){
            r.leg[0].getWorldPosition(r.a);r.leg[1].getWorldPosition(r.b);r.leg[2].getWorldPosition(r.c);
            r.leg[2].getWorldQuaternion(r.foot);
            const length=r.a.distanceTo(r.b)+r.b.distanceTo(r.c);
            disp.copy(r.a).sub(r.c);
            if(length<.15||disp.y<.04)return;
            const maxReach=length*.993;
            lift=Math.min(lift, length*.09, .075, Math.sqrt(Math.max(0,maxReach*maxReach-disp.x*disp.x-disp.z*disp.z))-disp.y);
        }
        if(lift<.0001)return;
        changed=true;baseHip.copy(hip.position);
        for(const r of state)r.leg.forEach((b,i)=>r.saved[i].copy(b.quaternion));
        hip.getWorldPosition(hipPos);hipPos.y+=lift*w;
        hip.position.copy(hip.parent.worldToLocal(hipPos));hip.updateWorldMatrix(true,true);
        for(const r of state){
            const [a,b,c]=r.leg;
            r.b.y+=lift*w*.5;
            aimArrest2Arm(T,a,b,c,r.c,1,r.b);
            c.quaternion.copy(c.parent.getWorldQuaternion(parentInv).invert().multiply(r.foot));
            c.updateWorldMatrix(false,true);
            if(c.getWorldPosition(disp).distanceToSquared(r.c)>1e-8){restore();return;}
        }
        original.skeleton?.update();
    }
    return {apply,restore};
}

