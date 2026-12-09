// Admin-only hand layer for the 41.2 s M3 clip. Input quaternions must be
// retargeted local rotation offsets, not screen coordinates or guessed depth.
// The reference recording is 0.75x mirrored and has a different timeline.
const F=['thumb','index','middle','ring','pinky'];
const N=['hand',...F.flatMap(f=>[1,2,3].map(k=>f+k))];
const SHA='7d874fb1b11dab4e45e1a8327aa60fc87486dfc936a2cea4f1149db4ed5f5feb';
const validQ=q=>Array.isArray(q)&&q.length===4&&q.every(Number.isFinite)&&Math.abs(Math.hypot(...q)-1)<.002;
export function prepareArrestHandTrack(T,b,track){
 if(!track)return null;
 if(track.schema!=='WITH_ARREST_HAND_V1'||track.source_sha256!==SHA||track.source_fps!==30||track.primary!=='M3'||track.alignment!=='reviewed_source_frames')throw Error('Unaligned hand reference');
 if(!Array.isArray(track.rows)||!track.rows.length)throw Error('Empty hand track');
 const sides={L:[],R:[]};
 for(const s of ['L','R'])for(const n of N)if(!b[n+s]?.quaternion)throw Error('Missing hand bone '+n+s);
 let previous=-1;
 for(const row of track.rows){
  if(!Number.isInteger(row.frame)||row.frame<=previous||row.frame>=1236)throw Error('Invalid hand source frame');
  previous=row.frame;
  for(const s of ['L','R']){
   const h=row[s];if(!h)continue;
   if(!['observed','inferred'].includes(h.status)||!Number.isFinite(h.confidence)||h.confidence<.65||h.confidence>1||!Number.isFinite(h.reference_seconds)||h.reference_seconds<0||!h.offsets||Object.keys(h.offsets).length!==N.length||!N.every(n=>validQ(h.offsets[n])))throw Error('Invalid hand evidence');
   sides[s].push({frame:row.frame,...h});
  }
 }
 function sample(rows,f){
  let lo=0,hi=rows.length;
  while(lo<hi){const m=(lo+hi)>>1;if(rows[m].frame<f)lo=m+1;else hi=m;}
  const z=rows[lo],a=rows[lo-1];
  if(z?.frame===f)return [z,z,0];
  // Never bridge long missing detections, camera cut, or donor exception.
  if(!a||!z||z.frame-a.frame>6||[350,774,886].some(c=>a.frame<c&&z.frame>=c))return null;
  return [a,z,(f-a.frame)/(z.frame-a.frame)];
 }
 return {
  apply(f){
   let activeHands=0,inferredHands=0;
   for(const s of ['L','R']){
    const r=sample(sides[s],f);if(!r)continue;
    const [a,z,u]=r;
    for(const n of N){
     const q=new T.Quaternion().fromArray(a.offsets[n]).normalize();
     q.slerp(new T.Quaternion().fromArray(z.offsets[n]).normalize(),u);
     // Apply only a local rotational offset; never move wrist joint or change arm lengths.
     b[n+s].quaternion.multiply(q).normalize();
    }
    activeHands++;if(a.status==='inferred'||z.status==='inferred'||a!==z)inferredHands++;
   }
   return {activeHands,inferredHands};
  }
 };
}
