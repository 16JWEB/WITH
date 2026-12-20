// 023: controlled upper-body return after the overhead pose, not a root/hip sway.
import {danceRigProfile} from './dance-rig-profiles.mjs?v=retarget-410';
import {resolveDanceSkeleton} from './shared-dance-retarget.mjs?v=retarget-410';

const ease=(t,a,b)=>{
    const u=Math.max(0,Math.min(1,(t-a)/(b-a)));
    return u*u*u*(10+u*(-15+6*u));
};
const bell=(t,a,b,c,d)=>ease(t,a,b)*(1-ease(t,c,d));
// + is left as viewed stage-front because the correction rotates about +forward.
export function neonReturnSwayDegrees(role,t){
    if(!Number.isFinite(t))return 0;
    if(role==='duet-a')return 5.4*bell(t,5.16,5.345,5.383,5.695);
    if(role==='duet-b')return -1.65*bell(t,5.165,5.245,5.271,5.340)
       +4.40*bell(t,5.269,5.373,5.392,5.522)
       -1.65*bell(t,5.462,5.551,5.574,5.700);
    return 0;
}
function belongsTo(node,ancestor){
    for(let x=node;x;x=x.parent)if(x===ancestor)return true;
    return false;
}
export function bindNeonBPlantedReveal(T,options){
    return options.id==='duet-b'?bindNeonReturnSway(T,{
        ...options,lowerPivot:true,curve:(_,t)=>Number.isFinite(t)?(options.synchronizedIntro?0:9.0*bell(t,1.40,1.63,1.75,2.06))+2.8*bell(t,1.70,1.90,2.78,3.08):0
    }):null;
}
export function bindNeonReturnSway(T,{id,original,characterId,stageYaw,lowerPivot=false,curve=neonReturnSwayDegrees}){
    if(id!=='duet-a'&&id!=='duet-b')return null;
    const profile=danceRigProfile(characterId);
    if(!profile||!original)return null;
    const {mapping:m}=resolveDanceSkeleton(original,profile.mapping);
    let chest=m.chest;
    if(lowerPivot){
        // Prefer the lowest shared upper-body parent that cannot carry a leg or the pelvis.
        const protectedBones=[m.pelvis,m.thighL,m.thighR,m.footL,m.footR];
        while(chest?.parent?.isBone&&!protectedBones.some(b=>belongsTo(b,chest.parent)))chest=chest.parent;
    }
    if(!chest?.parent||!m.pelvis||!m.footL||!m.footR)return null;
    if([m.pelvis,m.thighL,m.thighR,m.footL,m.footR].some(b=>belongsTo(b,chest)))return null;
    if(!m.head||[m.handL,m.handR].some(b=>!b||!belongsTo(b,chest)))return null;
    // Felix has a separate neck/head branch attached above the chest.
    // Move its top independent neck root by the same rigid world transform,
    // rather than leave the face fixed while both attached arms sway.
    let detached=null;
    if(!belongsTo(m.head,chest)){
        detached=m.neck&&belongsTo(m.head,m.neck)?m.neck:m.head;
        if(!detached.parent||[m.pelvis,m.thighL,m.thighR,m.footL,m.footR,chest,m.handL,m.handR].some(b=>belongsTo(b,detached)))return null;
    }
    const V=()=>new T.Vector3(),Q=()=>new T.Quaternion();
    const forward=V(),target=V(),q=Q(),a=V(),b=V(),inv=Q(),delta=Q();
    if(Number.isFinite(stageYaw))forward.set(Math.sin(stageYaw),0,Math.cos(stageYaw));
    else {
        // Same rest-foot anatomical cue as the shared humanoid binder,
        // useful when the solo preview has no formation/stage yaw.
        original.updateWorldMatrix(true,true);
        const ref=profile.axes?.forward;
        if(Array.isArray(ref))forward.fromArray(ref).applyQuaternion(original.getWorldQuaternion(q));
        else {
            const localInv=original.getWorldQuaternion(q).invert();
            let z=0;
            for(const s of ['L','R'])if(m['toe'+s]){
                m['toe'+s].getWorldPosition(a);m['foot'+s].getWorldPosition(b);
                z+=a.sub(b).applyQuaternion(localInv).z;
            }
            forward.set(0,0,z<0?-1:1).applyQuaternion(original.getWorldQuaternion(q));
        }
        forward.y=0;forward.normalize();
        if(forward.lengthSq()<.5)return null;
    }
    const worldRoll=Q(),branchOriginalQ=Q(),branchOriginalP=V(),branchQ=Q(),branchP=V(),center=V(),inverse=Q();
    const originalPivotQ=Q();let pivotDirty=false,branchDirty=false;
    function restore(){
        if(pivotDirty){chest.quaternion.copy(originalPivotQ);chest.updateWorldMatrix(false,true);pivotDirty=false;}
        if(!branchDirty)return;
        detached.position.copy(branchOriginalP);detached.quaternion.copy(branchOriginalQ);
        detached.updateWorldMatrix(false,true);branchDirty=false;
    }
    const apply=t=>{
        const deg=curve(id,t);
        if(Math.abs(deg)<1e-7)return;
        // Call after the canonical pose APPLY each frame; this is relative
        // to that restored pose. Arms/heads inherit as one connected branch.
        const radians=Math.PI*deg/180;
        if(detached){
            branchOriginalQ.copy(detached.quaternion);branchOriginalP.copy(detached.position);
            chest.getWorldPosition(center);detached.getWorldPosition(branchP);detached.getWorldQuaternion(branchQ);
            worldRoll.setFromAxisAngle(forward,radians);
            branchP.sub(center).applyQuaternion(worldRoll).add(center);
            detached.position.copy(detached.parent.worldToLocal(branchP));
            detached.quaternion.copy(detached.parent.getWorldQuaternion(inverse).invert().multiply(worldRoll).multiply(branchQ));
            detached.updateWorldMatrix(false,true);branchDirty=true;
        }
        target.copy(forward).applyQuaternion(chest.parent.getWorldQuaternion(inv).invert());
        originalPivotQ.copy(chest.quaternion);pivotDirty=true;
        chest.quaternion.premultiply(delta.setFromAxisAngle(target,radians));
        chest.updateWorldMatrix(false,true);
        original.skeleton?.update();
    };
    // Invoke before the canonical APPLY and before disposal. Nothing is
    // accumulated on repeated samples, seeks or the opening of the loop.
    apply.restore=restore;
    return apply;
}
