// Local post-solve support sampling for the published FIRESTARTER capture.
const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
export function firestarterFloorEnvelope(clip,seconds,weight){
    if(clip.firestarterVisibleFloor!==true||!Number.isFinite(seconds)||seconds<13.52)return 0;
    return ease((weight-.08)/.39);
}
export const firestarterFloorFoot=(body,foot)=>ease((body-.30)/.45)*ease((foot-.57)/.30);

// Original 30 Hz ground review: left palm frames 428–479, right 428–480.
// Smooth their actual plant spans, not all frames where the body is low.
export function firestarterFloorPalm(seconds,body,side){
    const start=428/30,end=(side===0?479:480)/30;
    return ease((seconds-start)/.12)*ease((end-seconds)/.11)*ease((body-.70)/.27);
}

export function createFirestarterBodyFloorSampler(T,rig,bones){
    const entries=[],p=new T.Vector3();
    const core=new Set([bones.pelvis,bones.chest,bones.neck,bones.head]);
    const blocked=new Set([bones.upperArmL,bones.upperArmR,bones.thighL,bones.thighR]);
    function region(b){
        for(let j=b;j?.isBone;j=j.parent){
            if(j===bones.footL||j===bones.toeL)return 1;
            if(j===bones.footR||j===bones.toeR)return 2;
            if(j===bones.handL)return 3;
            if(j===bones.handR)return 4;
            if(blocked.has(j))return -1;
            if(core.has(j))return 0;
        }
        return -1;
    }
    rig.traverse(mesh=>{
        const {skinIndex:indices,skinWeight:weights,position}=mesh.geometry?.attributes??{};
        if(!mesh.isSkinnedMesh||!mesh.visible||!indices||!weights||!position)return;
        const band=mesh.skeleton.bones.map(region),groups=[[],[],[],[],[]];
        for(let i=0;i<position.count;i++){
            const q=[weights.getX(i),weights.getY(i),weights.getZ(i),weights.getW(i)];
            const k=q.indexOf(Math.max(...q)),bone=[indices.getX(i),indices.getY(i),indices.getZ(i),indices.getW(i)][k];
            const g=band[bone];if(g>=0)groups[g].push(i);
        }
        const step=[1,1,1,2,2];
        // Use all sole/core candidates up to practical bounds to keep
        // motion- and shoe-specific contours from vanishing in sampling.
        for(const [i,rows] of groups.entries())step[i]=Math.max(step[i],Math.ceil(rows.length/[1900,500,500,370,370][i]));
        const samples=groups.map((rows,i)=>rows.filter((_,k)=>k%step[i]===0));
        if(samples.some(s=>s.length))entries.push({mesh,samples});
    });
    return entries.length?(target,groundAt)=>{
        let low=Infinity;
        for(const {mesh,samples} of entries){
            if(!mesh.visible)continue;
            for(const i of samples[target]){
                mesh.getVertexPosition(i,p).applyMatrix4(mesh.matrixWorld);
                const floor=groundAt(p.x,p.z);
                if(Number.isFinite(floor))low=Math.min(low,p.y-floor);
            }
        }
        return low;
    }:null;
}
