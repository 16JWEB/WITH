
import {requireDanceRigProfile} from './dance-rig-profiles.mjs';
import {resolveDanceSkeleton} from './shared-dance-retarget.mjs?v=common-dance-369';
import {createStandingSoleSampler} from './firestarter-standing-soles.mjs?v=sole-history-test1';

const ramp=(t,a,b)=>{
    const x=Math.max(0,Math.min(1,(t-a)/(b-a)));
    return x*x*(3-2*x);
};

// 023 B loading, landing, and the source-observed lateral transfer. Measure the rendered shoe rather than
// a nominal ankle/toe ground offset (boot and heel shapes differ per rig).
export function createNeonBJumpContact(T,{selectedRigProfile,original,characterId,limbs,floorRoot,groundHeightAt}){
    const rig=(selectedRigProfile??requireDanceRigProfile(characterId));
    const compact=rig.family==='compact';
    const root=compact?original:floorRoot;
    if(!root?.parent)return null;
    const p=new T.Vector3(),sample=new T.Vector3();
    const neutralY=root.getWorldPosition(p).y;
    let low;
    if(compact){
        if(!limbs?.length||limbs.some(l=>!l.leg?.skin))return null;
        low=()=>{
            let y=Infinity;
            for(const {leg:{skin}} of limbs)
                for(let j=0;j<skin.geometry.attributes.position.count;j+=3)
                    y=Math.min(y,skin.getVertexPosition(j,sample).applyMatrix4(skin.matrixWorld).y);
            return y;
        };
    }else{
        const m=resolveDanceSkeleton(original,rig.mapping).mapping;
        if(!m.footL||!m.footR)return null;
        const sole=createStandingSoleSampler(T,original,[{ankle:m.footL},{ankle:m.footR}],{syncAttachedBind:true});
        if(!sole)return null;
        low=()=>Math.min(sole(0),sole(1));
    }
    return time=>{
        const f=time*60;
        const load=ramp(f,447,453)*(1-ramp(f,461,464));
        const land=ramp(f,483,486)*(1-ramp(f,487,492));
        // 023 B keeps one shoe down while transferring weight here. This is
        // separate from the actual jump earlier and the later high leg accent.
        const lateral=ramp(f,1185,1189)*(1-ramp(f,1208,1215));
        const walk=ramp(f,1314,1321)*(1-ramp(f,1403,1411));
        const weight=Math.max(load,land,lateral,walk);
        if(!weight)return;
        root.updateWorldMatrix(true,true);
        root.getWorldPosition(p);
        const terrain=groundHeightAt?.(p.x,p.z);
        const y=(Number.isFinite(terrain)?terrain:neutralY)+.004;
        const actual=low();
        if(!Number.isFinite(actual))return;
        // Q: Is the nearest leg actually within a plausible landing gap?
        // Respect the real airborne frames instead of dragging B down early.
        const close=land>load && land>lateral && land>walk && actual>y ? 1-ramp(actual-y,.048,.11) : 1;
        const dy=Math.max(-.095,Math.min(.095,y-actual))*weight*close;
        if(Math.abs(dy)<.00005)return;
        p.y+=dy;
        root.position.copy(root.parent.worldToLocal(p));
        root.updateWorldMatrix(true,true);
        original.skeleton?.update();
    };
}

