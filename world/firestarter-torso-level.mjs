// FIRESTARTER (20261212) grounding corrected the feet but not the capture
// camera tilt in the torso. Pre-grounding planted toes have y/depth slope
// .114 (~6.5 deg); use only 3.1 deg, enough to center standing torso pitch,
// because feet and depth are estimates. This is not a pose upright clamp.
export const FIRESTARTER_STANDING_TORSO_PITCH = 3.1*Math.PI/180;
const protectedWindows=[
    [6.25,6.82],     // first high kick
    [10.05,11.00],  // R2 support gesture
    [11.77,12.90]   // airborne lead-in and second high kick
];
const smooth=(x)=>{
    x=Math.max(0,Math.min(1,x));
    return x*x*(3-2*x);
};

export function firestarterTorsoPitch(clip,seconds){
    // The humanoid binder is also used by Arrest. Only the FIRESTARTER
    // release loader marks a clip as benefiting from this calibration.
    if(clip.firestarterTorsoLevel!==true||!Number.isFinite(seconds))return 0;
    let gain=1-smooth((seconds-13.30)/.35); // no change to floor entry/roll
    for(const [a,b] of protectedWindows){
        const distance=Math.max(a-seconds,seconds-b,0);
        gain*=smooth(distance/.15);
    }
    return FIRESTARTER_STANDING_TORSO_PITCH*gain;
}
