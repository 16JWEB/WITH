// Translate the pose as the dancers enter a common depth, but adjust each foot
// during its own observed swing. No audio or source data mutation.



function ease(t,start,end){
    const u = Math.max(0,Math.min(1,(t-start)/(end-start)));
    return u*u*u*(u*(u*6-15)+10);
}
const GUIDE = Object.freeze({
    'duet-a': {
        left:[13.94,14.22,15.28,15.80],
        right:[14.19,14.49,15.98,16.36],
        body:[13.93,14.57,15.66,16.38],
        amount:-.48,
    },
    'duet-b': {
        left:[14.10,14.48,16.15,16.316],
        right:[14.56,14.87,16.217,16.375],
        body:[14.10,14.67,16.12,16.40],
        amount:.35,
    },
});
const shift=(t,a)=>ease(t,a[0],a[1])*(1-ease(t,a[2],a[3]));
export function neonMidFormationOffsets(id,t){
    const p=Object.hasOwn(GUIDE,id)?GUIDE[id]:null;
    if(!p || !Number.isFinite(t))return [0,0,0];
    const right=shift(t,p.right)*(id==='duet-b'?(1-.45*ease(t,15.11,15.43)):1);
    return [shift(t,p.body),shift(t,p.left),right].map(k=>p.amount*k);
}

import {aimArrest2Arm} from './arrest2-quick-fix.mjs';
import {requireDanceRigProfile} from './dance-rig-profiles.mjs';
import {resolveDanceSkeleton} from './shared-dance-retarget.mjs?v=common-dance-369';

export function createNeonMidFormation(T,{id,original,characterId,stageYaw}){
    if(!Object.hasOwn(GUIDE,id)||!Number.isFinite(stageYaw))return null;
    const profile=requireDanceRigProfile(characterId);
    // The shorter compact rig gained visible slide on a planted ankle.
    if(profile.family==='compact')return null;
    const m=resolveDanceSkeleton(original,profile.mapping).mapping;
    const hip=m.pelvis;
    const chains=[['thighL','shinL','footL'],['thighR','shinR','footR']].map(keys=>keys.map(k=>m[k]));
    if(!hip?.parent||chains.some(c=>!c||c.length!==3||c.some(b=>!b)))return null;
    const axis=new T.Vector3(Math.sin(stageYaw),0,Math.cos(stageYaw));
    const hipPosition=new T.Vector3(), targets=chains.map(()=>new T.Vector3());
    const footQuats=chains.map(()=>new T.Quaternion()), invParent=new T.Quaternion();
    const hipAnchor=chains.map(()=>new T.Vector3());
    const kneeAnchor=chains.map(()=>new T.Vector3());
    const v=new T.Vector3();
    return t=>{
        const [body,left,right]=neonMidFormationOffsets(id,t);
        if(Math.abs(body)+Math.abs(left)+Math.abs(right)<1e-7)return;
        original.updateWorldMatrix(true,true);
        let min=-Infinity,max=Infinity;
        // Constrain fore/aft hip travel to keep both source ankle targets
        // reachable with the real rig limb lengths, not source leg lengths.
        for(const [i,[a,b,c]] of chains.entries()){
            a.getWorldPosition(hipAnchor[i]);b.getWorldPosition(kneeAnchor[i]);
            c.getWorldPosition(targets[i]);c.getWorldQuaternion(footQuats[i]);
            const maxReach=hipAnchor[i].distanceTo(kneeAnchor[i])+kneeAnchor[i].distanceTo(targets[i]);
            targets[i].addScaledVector(axis,i===0?left:right);
            v.copy(targets[i]).sub(hipAnchor[i]);
            const parallel=v.dot(axis);
            const available=Math.sqrt(Math.max(0,maxReach*maxReach-v.lengthSq()+parallel*parallel));
            min=Math.max(min,parallel-available);
            max=Math.min(max,parallel+available);
        }
        const correction=min<=max?Math.max(min,Math.min(max,body)):Math.max(Math.min(left,right),Math.min(Math.max(left,right),(min+max)*.5));
        hip.getWorldPosition(hipPosition).addScaledVector(axis,correction);
        hip.position.copy(hip.parent.worldToLocal(hipPosition));
        hip.updateWorldMatrix(true,true);
        for(const [i,[a,b,c]] of chains.entries()){
            if(c.getWorldPosition(v).distanceToSquared(targets[i])<1e-10)continue;
            kneeAnchor[i].addScaledVector(axis,correction);
            aimArrest2Arm(T,a,b,c,targets[i],1,kneeAnchor[i]);
            c.quaternion.copy(c.parent.getWorldQuaternion(invParent).invert().multiply(footQuats[i]));
            c.updateWorldMatrix(false,true);
        }
        original.updateWorldMatrix(true,true);
        original.skeleton?.update();
    };
}


