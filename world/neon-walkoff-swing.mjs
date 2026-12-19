// A/B right-leg capture spikes near the first walk-off turn (023).
// Work from neighboring observations at the same audio clock; never retime a
// key, alter the pelvis track or touch either role's contact classifications.
const SWING=Object.freeze({'duet-a':[1256,1271],'duet-b':[1258,1273]});
const ease=u=>{u=Math.max(0,Math.min(1,u));return u*u*(3-2*u);};
export function smoothNeonWalkoffSwing(id,clip,support){
    if(!Object.hasOwn(SWING,id)||clip?.fps!==60||clip.count<1277||
        clip.positions?.length!==clip.count*210||support?.length!==clip.count*3)return clip;
    const old=clip.positions,positions=new Int16Array(old),[from,to]=SWING[id];
    // Right knee, ankle, toe and heel only. Contact weights suppress the
    // revision before the observed swing ends; left foot is never edited.
    for(let j=from;j<=to;j++){
        const weight=ease((j-from)/4)*ease((to-j)/4)*(1-ease(support[j*3+1]/34));
        if(!weight)continue;
        for(const k of [12,14,18,20])for(let c=0;c<3;c++){
            const i=j*210+k*3+c;
            const avg=(old[i-630]+2*old[i-420]+3*old[i-210]+4*old[i]+3*old[i+210]+2*old[i+420]+old[i+630])/16;
            positions[i]=Math.round(old[i]+weight*(avg-old[i]));
        }
    }
    return {...clip,positions};
}

