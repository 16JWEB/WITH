import {requireDanceRigProfile} from './dance-rig-profiles.mjs?v=retarget-420';
import {resolveDanceSkeleton} from './shared-dance-retarget.mjs?v=retarget-420';
import {createStandingSoleSampler} from './firestarter-standing-soles.mjs?v=retarget-420';
import {createCanonicalRetargetTimeline,solveTwoLinkIK} from './retarget-pose-core.mjs?v=retarget-420';

const smooth=(x,a,b)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};

// Bind only static rig measurements. The desired pelvis height comes from the
// same source leg directions for every rig, including when seeking into the move.
export function createNeonRetreatContact(T,{original,characterId,limbs,floorRoot,groundHeightAt,clip}){
    const rigProfile=requireDanceRigProfile(characterId),compact=rigProfile.family==='compact';
    const root=compact?original:floorRoot;
    if(!clip||!root?.parent)return null;
    const m=resolveDanceSkeleton(original,rigProfile.mapping).mapping,V=()=>new T.Vector3();
    const parts=compact?[1,-1].map(sign=>limbs?.find(l=>l.side===sign)?.leg):null;
    const chains=compact?parts.map(p=>p?.bones.slice(0,3)):
        [['thighL','shinL','footL'],['thighR','shinR','footR']].map(keys=>keys.map(k=>m[k]));
    if(chains.some(c=>!c||c.length!==3||c.some(b=>!b)))return null;
    const sole=compact?(i)=>{
        const skin=parts[i].skin,v=V();let y=Infinity;
        for(let j=0;j<skin.geometry.attributes.position.count;j+=3){
            skin.getVertexPosition(j,v).applyMatrix4(skin.matrixWorld);y=Math.min(y,v.y);
        }
        return y;
    }:createStandingSoleSampler(T,original,[{ankle:m.footL},{ankle:m.footR}],{syncAttachedBind:true});
    if(!sole)return null;
    const hipY=()=>!compact&&m.pelvis?m.pelvis.getWorldPosition(V()).y:
        chains.reduce((sum,[a])=>sum+a.getWorldPosition(V()).y,0)/2;
    original.updateMatrixWorld(true);
    const rootAtSetup=root.getWorldPosition(V());
    const geometry=chains.map(([a,b,c],i)=>{
        const [pa,pb,pc]=[a,b,c].map(bone=>bone.getWorldPosition(V()));
        return {thigh:pa.distanceTo(pb),shin:pb.distanceTo(pc),sole:pc.y-sole(i),hipOffset:hipY()-pa.y};
    });
    if(geometry.some(g=>!Object.values(g).every(Number.isFinite)||g.thigh<=0||g.shin<=0))return null;
    const span=geometry.reduce((sum,g)=>sum+g.thigh+g.shin,0)/2;
    const timeline=createCanonicalRetargetTimeline(T,clip);
    const ground=()=>{
        const site=root.getWorldPosition(V()),y=groundHeightAt?.(site.x,site.z);
        return Number.isFinite(y)?y:rootAtSetup.y;
    };
    return t=>{
        const weight=smooth(t,8.24,8.78)*(1-smooth(t,9.48,9.68));
        if(!weight)return;
        const intent=timeline.sample(t);
        const desired=Math.max(...intent.limbs.map((leg,i)=>{
            const g=geometry[i];
            return g.hipOffset+g.sole-g.thigh*leg.thigh.clone().normalize().y-g.shin*leg.shin.clone().normalize().y;
        }));
        root.updateMatrixWorld(true,true);
        const floor=ground(),world=root.getWorldPosition(V());
        world.y+=T.MathUtils.clamp(floor+desired-hipY(),-span*.42,span*.08)*weight;
        root.position.copy(root.parent.worldToLocal(world));
        root.updateWorldMatrix(true,true);
        const hs=[sole(0)-floor,sole(1)-floor];
        if(!hs.every(Number.isFinite))return;
        const low=hs[0]<hs[1]?0:1;
        for(const [i,[a,b,c]] of chains.entries()){
            const dy=T.MathUtils.clamp(Math.max(0,.006-hs[i])-(i===low?Math.max(0,hs[i]-.010):0),-span*.14,span*.14)*weight;
            if(Math.abs(dy)<.0005)continue;
            const q=c.getWorldQuaternion(new T.Quaternion()),target=c.getWorldPosition(V());
            target.y+=dy;solveTwoLinkIK(T,a,b,c,target,1);
            c.quaternion.copy(c.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(q));
            c.updateWorldMatrix(false,true);
        }
        original.updateWorldMatrix(true,true);
        original.skeleton?.update();
    };
}
