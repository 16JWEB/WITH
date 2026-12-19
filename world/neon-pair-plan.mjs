// The live avatar faces +Z in its local frame, unlike the offline reference renderer.
// From the front of that stage A leads; B starts behind and slightly screen-left.
export function neonPairPlan(lead, cloneCount) {
  if ((lead !== 'A' && lead !== 'B') || (cloneCount !== 1 && cloneCount !== 3)) return null;
  const a = 'duet-a', b = 'duet-b';
  const slot = new Map([[a,[0,0]],[b,[-.12,-.62]]]);
  const chosen = lead==='A'?a:b, partner=lead==='A'?b:a;
  const [x,z]=slot.get(chosen);
  const offsets=[], roles=[chosen];
  const add=(role,dx=0,dz=0)=>{
    const [sx,sz]=slot.get(role); roles.push(role); offsets.push([sx+dx-x,sz+dz-z]);
  };
  add(partner);
  if (cloneCount===3) { add(a,.48,-2.7); add(b,.48,-2.7); }
  return { roles, offsets };
}

// Relative placement supplement for the 023 opening. Keep both rigs visible:
// the front dancer naturally masks the rear one in the stage-front view.
// Negative is stage-left; the slots outside this window are unchanged.
export function neonEarlyPairOffset(role, seconds) {
  const t = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
  if (role !== 'duet-b' || t >= 5.55) return [0, 0];
  const ease=(a,b)=>{const u=Math.max(0,Math.min(1,(t-a)/(b-a)));return u*u*(3-2*u);};
  // A's track already moves slightly right on the reveal; this is the
  // remainder of B's floor travel, not a replacement for the body motion.
  // B advances during the approaching step, holds for the shoulder beat,
  // then gives the depth back on the next step; A stays in front.
  const forward=.20*ease(3.25,3.66)*(1-ease(4.91,5.55));
  return [t>=3.40?0:.22-.34*ease(1.42,2.26)+.12*ease(2.79,3.40), forward];
}
