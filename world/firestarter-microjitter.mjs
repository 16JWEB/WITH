// FIRESTARTER capture only. Remove short alternating tracking noise in the
// hips/legs without changing timing, feet contacts, hands or the authored beats.
const joints=[
    [9,0,55],[10,1,55], // hip (pelvis / torso basis)
    [11,0,75],[12,1,75], // knee
    [13,0,48],[14,1,48], // ankle
    [15,0,48],[16,0,48],[17,0,48],[18,1,48],[19,1,48],[20,1,48] // foot
];
const stride=210;
// Protect both source high kicks and the reviewed R2 support gesture. Leave
// their short preparation and follow-through untouched as well.
const protectKick=t=>(t>=6.25&&t<=6.82)||(t>=10.05&&t<=11.00)||(t>=12.05&&t<=12.90);

export function reduceFirestarterJitter(clip){
    if(clip.fps!==60||clip.count!==962||clip.positions?.length!==clip.count*stride||
        clip.support?.length!==clip.count*3)return clip;
    const {positions:raw,support,count,fps,cuts}=clip;
    const positions=new Int16Array(raw),cutFrames=new Set(cuts);
    // The 60 Hz release stores 30 Hz key samples with linear midpoints.
    // Judge reversals on capture keys, not on interpolated half frames.
    for(let frame=4;frame<count-4;frame+=2){
        if(protectKick(frame/fps)||Array.from({length:7},(_,i)=>frame-3+i).some(f=>cutFrames.has(f)))continue;
        // Leave floor moves and contact switches fully authored. During settled
        // stance, damp only tiny, rapid changes; do not force a fixed world XZ.
        let floor=false;
        const contactLow=[255,255],contactHigh=[0,0];
        for(let f=frame-4;f<=frame+4;f++){
            floor ||= support[f*3+2]>12;
            for(let leg=0;leg<2;leg++){
                const weight=support[f*3+leg];
                contactLow[leg]=Math.min(contactLow[leg],weight);
                contactHigh[leg]=Math.max(contactHigh[leg],weight);
            }
        }
        if(floor||contactHigh.some((w,i)=>w-contactLow[i]>45))continue;
        for(const [joint,side,budget] of joints){
            const at=frame*stride+joint*3;
            const velocity=[],a=[],b=[],c=[];
            for(let axis=0;axis<3;axis++){
                const i=at+axis,[l,m,x,n,r]=[raw[i-4*stride],raw[i-2*stride],raw[i],raw[i+2*stride],raw[i+4*stride]];
                velocity.push((r-l)/4);
                a.push(l-2*m+x);b.push(m-2*x+n);c.push(x-2*n+r);
            }
            const mag=Math.hypot(...b);
            // Noise must reverse on both adjacent frames, not be a single
            // authored acceleration. Lifted feet get a smaller correction.
            if(mag<6||mag>750||Math.hypot(...velocity)>450||
                a.reduce((d,v,i)=>d+v*b[i],0)>-.2*mag*mag||
                c.reduce((d,v,i)=>d+v*b[i],0)>-.2*mag*mag)continue;
            const gain=contactLow[side]>=200||joint<13?.32:.22;
            const factor=Math.min(gain,budget/mag);
            for(let axis=0;axis<3;axis++){
                positions[at+axis]=Math.max(-32768,Math.min(32767,Math.round(raw[at+axis]+b[axis]*factor)));
            }
        }
    }
    // Interpolate the correction only. R2 may have authored data on the odd
    // frames, so do not reconstruct or replace the original values there.
    for(let frame=5;frame<count-4;frame+=2){
        if(protectKick(frame/fps)||cutFrames.has(frame)||cutFrames.has(frame+1)||support[frame*3+2]>12)continue;
        for(const [joint] of joints)for(let axis=0;axis<3;axis++){
            const i=frame*stride+joint*3+axis,l=i-stride,r=i+stride;
            const correction=Math.round((positions[l]-raw[l]+positions[r]-raw[r])*.5);
            positions[i]=Math.max(-32768,Math.min(32767,raw[i]+correction));
        }
    }
    return {...clip,positions};
}
