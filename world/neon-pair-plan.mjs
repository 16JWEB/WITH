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
