import {requireDanceRigProfile} from './dance-rig-profiles.mjs?v=common-dance-369';
import {aimArrest2Arm} from './arrest2-quick-fix.mjs';
import {resolveDanceSkeleton} from './shared-dance-retarget.mjs?v=common-dance-369';
import {createStandingSoleSampler} from './firestarter-standing-soles.mjs?v=sole-history-test1';

// 30 Hz smoothed pelvis-minus-sole targets from the tested NEON B source track.
// Storing the calibration keeps playback seekable and avoids re-running skin retargeting
// fifteen times per display frame on mobile. The backing shoe/floor measurements are live.
const profiles={"leni":{"neutral":1.23003,"y":[1.30428,1.29378,1.28681,1.28464,1.28829,1.29812,1.31359,1.333,1.35401,1.37394,1.3905,1.40228,1.4091,1.41184,1.41198,1.41104,1.41029,1.4103,1.41104,1.41191,1.41219,1.41113,1.4084,1.40418,1.39927,1.39462,1.39103,1.38853,1.38647,1.3836,1.37822,1.36887,1.35465,1.33498,1.30949,1.27803,1.24136,1.20134,1.16104,1.12436,1.09513,1.07631,1.06946,1.07458,1.09012,1.11341]},"felix":{"neutral":1.35509,"y":[1.45652,1.44104,1.43016,1.42615,1.43048,1.4432,1.46283,1.48612,1.50925,1.52863,1.54193,1.54876,1.55025,1.54844,1.54534,1.5423,1.54011,1.53897,1.53891,1.53944,1.53975,1.5391,1.53696,1.5333,1.52885,1.52472,1.52169,1.51998,1.5188,1.51701,1.51299,1.50516,1.4924,1.47369,1.44832,1.41602,1.37737,1.33438,1.29034,1.24945,1.21605,1.19394,1.18546,1.1911,1.20928,1.23688]},"apprentice":{"neutral":0.78001,"y":[0.84566,0.83727,0.83073,0.82741,0.82829,0.83372,0.84303,0.85455,0.86615,0.87586,0.88245,0.88575,0.88649,0.88581,0.88481,0.88419,0.88438,0.88545,0.8873,0.88953,0.89147,0.89255,0.89238,0.89093,0.88863,0.88608,0.88372,0.88163,0.87951,0.87678,0.87271,0.86666,0.85823,0.84704,0.83271,0.81493,0.79373,0.76994,0.74526,0.72206,0.70295,0.6902,0.6852,0.68826,0.69849,0.71409]},"usagi":{"neutral":-0.05041,"y":[0.01637,0.01255,0.01131,0.01293,0.01776,0.02592,0.0371,0.05038,0.06428,0.07719,0.0877,0.09494,0.09862,0.09907,0.09705,0.09359,0.08983,0.08666,0.08453,0.08332,0.08243,0.08112,0.07882,0.07523,0.07028,0.06409,0.0571,0.04989,0.0431,0.03738,0.03327,0.03112,0.03077,0.0314,0.03161,0.02995,0.02558,0.01871,0.01059,0.00284,-0.00322,-0.00695,-0.00831,-0.00765,-0.0055,-0.00252]}};
const smooth=(x,a,b)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};

export function createNeonRetreatContact(T,{original,characterId,limbs,floorRoot,groundHeightAt,clip}){
    const rigProfile=requireDanceRigProfile(characterId),usagi=rigProfile.family==='compact';
    const measured=profiles[characterId];
    const at=(t,k)=>clip.positions[Math.min(clip.count-1,Math.round(t*clip.fps))*210+k*3+1]/10000;
    const height=t=>(at(t,9)+at(t,10))*.5-Math.min(...[13,14,15,17,18,20].map(k=>at(t,k)));
    const profile=measured??(clip?{neutral:height(0),y:Array.from({length:46},(_,i)=>height((246+i)/30))}:null);
    const root=usagi?original:floorRoot;
    if(!profile||!root?.parent)return null;
    const m=resolveDanceSkeleton(original,rigProfile.mapping).mapping;
    const hip=m.pelvis??original,V=()=>new T.Vector3();
    const chains=usagi?limbs?.slice().reverse().map(l=>l.leg.bones.slice(0,3)):
        [['thighL','shinL','footL'],['thighR','shinR','footR']].map(keys=>keys.map(k=>m[k]));
    if(!chains||chains.length!==2||chains.some(c=>c.some(b=>!b)))return null;
    const sole=usagi?(i)=>{
        const skin=limbs[i].leg.skin,v=V();let y=Infinity;
        for(let j=0;j<skin.geometry.attributes.position.count;j+=3){
            skin.getVertexPosition(j,v).applyMatrix4(skin.matrixWorld);y=Math.min(y,v.y);
        }
        return y;
    }:createStandingSoleSampler(T,original,[{ankle:m.footL},{ankle:m.footR}],{syncAttachedBind:true});
    if(!sole)return null;
    const rootAtSetup=root.getWorldPosition(V());
    const ground=()=>{
        const site=root.getWorldPosition(V());
        const y=groundHeightAt?.(site.x,site.z);
        return Number.isFinite(y)?y:rootAtSetup.y;
    };
    const yProfile=t=>{
        const n=T.MathUtils.clamp(t*30-246,0,profile.y.length-1),i=Math.floor(n);
        return T.MathUtils.lerp(profile.y[i],profile.y[Math.min(i+1,profile.y.length-1)],n-i);
    };
    let scale=1,calibrated=false;
    return t=>{
        if(!calibrated&&t<=.05){
            original.updateWorldMatrix(true,true);
            const neutral=hip.getWorldPosition(V()).y-Math.min(sole(0),sole(1));
            if(Number.isFinite(neutral)&&Math.abs(profile.neutral)>.20&&neutral>0)
                scale=T.MathUtils.clamp(neutral/profile.neutral,measured ? .8 : .1,measured ? 1.25 : 10);
            calibrated=true;
        }
        const weight=smooth(t,8.24,8.78)*(1-smooth(t,9.48,9.68));
        if(!weight)return;
        root.updateWorldMatrix(true,true);
        const floor=ground();
        const world=root.getWorldPosition(V()),h=hip.getWorldPosition(V()).y;
        world.y+=T.MathUtils.clamp(floor+scale*yProfile(t)-h,-.54,.10)*weight;
        root.position.copy(root.parent.worldToLocal(world));
        root.updateWorldMatrix(true,true);
        const hs=[sole(0)-floor,sole(1)-floor];
        if(!hs.every(Number.isFinite))return;
        const low=hs[0]<hs[1]?0:1;
        for(const [i,[a,b,c]] of chains.entries()){
            const dy=T.MathUtils.clamp(Math.max(0,.006-hs[i])-(i===low?Math.max(0,hs[i]-.010):0),-.18,.18)*weight;
            if(Math.abs(dy)<.0005)continue;
            const q=c.getWorldQuaternion(new T.Quaternion()),target=c.getWorldPosition(V());
            target.y+=dy;aimArrest2Arm(T,a,b,c,target,1);
            c.quaternion.copy(c.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(q));
            c.updateWorldMatrix(false,true);
        }
        original.updateWorldMatrix(true,true);
        original.skeleton?.update();
    };
}

