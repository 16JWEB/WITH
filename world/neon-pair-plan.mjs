// A single soundtrack drives one or two pairs using the existing shared NEON masters.
export function neonPairPlan(lead, cloneCount) {
  if ((lead !== 'A' && lead !== 'B') || (cloneCount !== 1 && cloneCount !== 3)) return null;
  const a = 'duet-a', b = 'duet-b';
  const roles = lead === 'A' ? [a,b] : [b,a];
  const span = 1.65, depth = -2.6, stagger = .48;
  const leadX = lead === 'A' ? 0 : span;
  const offsets = [[lead === 'A' ? span : -span,0]];
  if (cloneCount === 3) {
    roles.push(a,b);
    offsets.push([stagger-leadX,depth],[span+stagger-leadX,depth]);
  }
  return { roles, offsets };
}
