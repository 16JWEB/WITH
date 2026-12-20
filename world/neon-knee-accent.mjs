import {aimArrest2Arm} from './arrest2-quick-fix.mjs';
import {danceRigProfile} from './dance-rig-profiles.mjs';
import {resolveDanceSkeleton} from './shared-dance-retarget.mjs';

// Reference 023 shows an inward two-knee accent around 19.00s and the knees
// opening again on the following beat. Rotate the bend pole around the
// existing hip-to-ankle axis; never move the recorded support anchors.
const ease=(t,a,b)=>{const u=Math.max(0,Math.min(1,(t-a)/(b-a)));return u*u*(3-2*u);};
export function neonKneeAccentWeight(t){
    return Number.isFinite(t)?ease(t,18.82,18.965)*(1-ease(t,19.012,19.105)):0;
}
function getLegs(src){
    const p=src?.selectedRigProfile??danceRigProfile(src?.characterId);
    if(!p||!src.original)return null;
    if(p.family==='compact')return [1,-1].map(side=>src.limbs?.find(l=>l.side===side)?.leg?.bones?.slice(0,3));
    const {mapping:m}=resolveDanceSkeleton(src.original,p.mapping);
    return ['L','R'].map(side=>['thigh','shin','foot'].map(k=>m[k+side]));
}
export function createNeonKneeAccent(T,src){
    const goalRatio=src?.id==='duet-a'?.53:src?.id==='duet-b'?.63:null;
    if(goalRatio===null)return null;
    const chains=getLegs(src);
    if(!chains||chains.some(l=>!l||l.length!==3||l.some(b=>!b?.parent)))return null;
    const v=()=>new T.Vector3(),q=()=>new T.Quaternion();
    const state=chains.map(()=>({hip:v(),knee:v(),foot:v(),axis:v(),radial:v(),tangent:v(),pole:v(),orientation:q(),parent:q()}));
    const across=v(),delta=v(),turn=q();
    return t=>{
        const w=neonKneeAccentWeight(t);
        if(w<=0)return false;
        for(const [i,[thigh,shin,foot]] of chains.entries()){
            const s=state[i];thigh.getWorldPosition(s.hip);shin.getWorldPosition(s.knee);foot.getWorldPosition(s.foot);
            foot.getWorldQuaternion(s.orientation);
        }
        across.copy(state[0].hip).sub(state[1].hip);across.y=0;
        if(across.lengthSq()<.0025)return false;
        across.normalize();
        const footGap=delta.copy(state[0].foot).sub(state[1].foot).dot(across);
        const kneeGap=delta.copy(state[0].knee).sub(state[1].knee).dot(across);
        if(footGap<.1||kneeGap<=.06)return false;
        const desire=Math.max(0,kneeGap-Math.max(.08,footGap*goalRatio))*.5*w;
        if(desire<.001)return false;
        let changed=false;
        for(const [i,[thigh,shin,foot]] of chains.entries()){
            const s=state[i], sign=i===0?-1:1;
            s.axis.copy(s.foot).sub(s.hip);
            const segment=s.axis.length();
            const total=s.hip.distanceTo(s.knee)+s.knee.distanceTo(s.foot);
            if(segment<.07||segment>total*.992)continue;
            s.axis.multiplyScalar(1/segment);
            s.radial.copy(s.knee).sub(s.hip);
            const along=s.radial.dot(s.axis);
            s.radial.addScaledVector(s.axis,-along);
            if(s.radial.lengthSq()<.00020)continue;
            s.tangent.crossVectors(s.axis,s.radial);
            const r=s.radial.dot(across)*sign,f=s.tangent.dot(across)*sign;
            if(Math.abs(f)<.009)continue;
            const peak=Math.atan2(f,r);
            const direction=Math.sign(peak);
            let a=0,b=Math.min(Math.abs(peak),.77*w);
            const projection=x=>r*(Math.cos(x)-1)+Math.abs(f)*Math.sin(x);
            const cap=Math.min(desire,total*.135);
            if(projection(b)<.001)continue;
            if(projection(b)>cap)for(let step=0;step<14;step++){
                const half=(a+b)*.5;if(projection(half)>cap)b=half;else a=half;
            }
            const angle=b*direction;
            s.pole.copy(s.radial).applyQuaternion(turn.setFromAxisAngle(s.axis,angle))
                .addScaledVector(s.axis,along).add(s.hip);
            aimArrest2Arm(T,thigh,shin,foot,s.foot,1,s.pole);
            foot.quaternion.copy(foot.parent.getWorldQuaternion(s.parent).invert().multiply(s.orientation));
            foot.updateWorldMatrix(false,true);
            changed=true;
        }
        if(changed)src.original.skeleton?.update();
        return changed;
    };
}
