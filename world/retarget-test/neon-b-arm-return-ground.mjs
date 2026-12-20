// 023 B: restrained shoe-grounded settle while lowering the raised arm.
// The reference actually lifts the free shoe. Correct only excess clearance
// of the lower sampled sole; shoulder motion, knee pose and cadence stay intact.
import {danceRigProfile} from './dance-rig-profiles.mjs?v=retarget-410';
import {resolveDanceSkeleton} from './shared-dance-retarget.mjs?v=retarget-410';
import {createStandingSoleSampler} from './firestarter-standing-soles.mjs?v=retarget-410';

const ease=(t,a,b)=>{
    const x=Math.max(0,Math.min(1,(t-a)/(b-a)));
    return x*x*x*(10+x*(-15+6*x));
};
export function neonBArmReturnGroundWindow(t){
    if(!Number.isFinite(t)||t<=5.035||t>=5.55)return [0,0];
    const strength=ease(t,5.035,5.185)*(1-ease(t,5.41,5.55));
    // Allow the genuine quick transfer; don't glue either shoe flat.
    const allowance=.023+.008*ease(t,5.161,5.218)*(1-ease(t,5.261,5.349));
    return [strength,allowance];
}
export function bindNeonBArmReturnGround(T,{id,original,characterId,floorRoot,groundHeightAt}){
    if(id!=='duet-b'||!original||!floorRoot?.parent||typeof groundHeightAt!=='function')return null;
    const profile=danceRigProfile(characterId);
    if(!profile)return null;
    const m=resolveDanceSkeleton(original,profile.mapping).mapping;
    const feet=[m.footL,m.footR];
    if(feet.some(b=>!b))return null;
    const sample=createStandingSoleSampler(T,original,feet.map(ankle=>({ankle})),{syncAttachedBind:true});
    if(!sample)return null;
    const a=new T.Vector3(),b=new T.Vector3(),root=new T.Vector3();
    return t=>{
        const [strength,allowance]=neonBArmReturnGroundWindow(t);
        if(strength<1e-7)return;
        floorRoot.updateWorldMatrix(true,true);
        feet[0].getWorldPosition(a);feet[1].getWorldPosition(b);
        const g0=groundHeightAt(a.x,a.z),g1=groundHeightAt(b.x,b.z);
        if(!Number.isFinite(g0)||!Number.isFinite(g1)||Math.abs(g0-g1)>.14)return;
        const s0=sample(0)-g0,s1=sample(1)-g1;
        if(!Number.isFinite(s0)||!Number.isFinite(s1))return;
        // Smooth the left-right support transfer; a hard minimum jumped
        // derivative on LENI as the two measured sole heights crossed.
        const width=.105;
        const overlap=Math.max(0,width-Math.abs(s0-s1));
        const lowest=Math.min(s0,s1)-overlap*overlap/(4*width);
        const excess=lowest-allowance;
        if(excess<=.003)return;
        const amount=Math.min(.34,excess)*strength;
        floorRoot.getWorldPosition(root);root.y-=amount;
        floorRoot.position.copy(floorRoot.parent.worldToLocal(root));
        floorRoot.updateWorldMatrix(true,true);
        original.skeleton?.update();
    };
}
