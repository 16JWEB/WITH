import {requireDanceRigProfile} from './dance-rig-profiles.mjs';
import {resolveDanceSkeleton} from './shared-dance-retarget.mjs?v=common-dance-369';
import {createStandingSoleSampler} from './firestarter-standing-soles.mjs?v=sole-history-test1';

// The captured endpoint samples are floor-relative source markers, not the heel
// or outsole of a retargeted rig. Limit skin-based grounding to the final step.
export function createNeonExitGrounding(T,{selectedRigProfile,id,original,characterId,limbs,floorRoot,groundHeightAt}){
    const profile=(selectedRigProfile??requireDanceRigProfile(characterId)),compact=profile.family==='compact';
    const root=compact?original:floorRoot;
    if(!root?.parent)return null;
    const voxel=new T.Vector3(),world=new T.Vector3();
    const m=resolveDanceSkeleton(original,profile.mapping).mapping;
    const shoe=compact&&limbs?.length===2?(i)=>{
        const skin=limbs[i]?.leg?.skin;if(!skin)return NaN;
        let h=Infinity;
        for(let j=0;j<skin.geometry.attributes.position.count;j+=3){
            skin.getVertexPosition(j,voxel).applyMatrix4(skin.matrixWorld);h=Math.min(h,voxel.y);
        }
        return h;
    }:m.footL&&m.footR?createStandingSoleSampler(T,original,[{ankle:m.footL},{ankle:m.footR}],{syncAttachedBind:true}):null;
    if(!shoe)return null;
    const start=id==='duet-a'?23.73:23.66,end=id==='duet-a'?24.60:24.51;
    const floorAtSetup=root.getWorldPosition(world).y;
    const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
    return t=>{
        if(t<=start)return;
        root.updateWorldMatrix(true,true);root.getWorldPosition(world);
        const actual=groundHeightAt?.(world.x,world.z),floor=Number.isFinite(actual)?actual:floorAtSetup;
        const lo=Math.min(shoe(0),shoe(1));
        if(!Number.isFinite(lo))return;
        // Ease all correction in; once both feet settle allow a very small
        // downward correction too, never enough to hide an actual swing.
        const w=ease((t-start)/.19),settled=ease((t-end+.14)/.14);
        const correction=Math.max(-.021*settled,Math.min(.12,floor+.002-lo))*w;
        if(Math.abs(correction)<.0003)return;
        world.y+=correction;root.position.copy(root.parent.worldToLocal(world));
        root.updateWorldMatrix(true,true);original.skeleton?.update();
    };
}
