// R11 identity recovery diagnostic. Four manually marked visual anchors on the clean
// original 30 FPS video, not AI inference. Third foreground blue-costumed performer
// at 26.4–26.8 s. All other times are intentionally inaccessible in this trial.
// Coordinates are the 864x480 review plane, with the clean stage image at y=42.
import {createArrestQuick} from './human-arrest-quick-admin.mjs?v=10';
const anchors=[
 {frame:792,points:[[461,183],[430,203],[450,245],[552,184],[572,222],[584,248],[485,280],[474,336],[444,418],[533,282],[538,337],[542,424]]},
 {frame:795,points:[[472,176],[427,182],[464,194],[552,179],[580,204],[590,174],[482,278],[488,333],[477,416],[535,284],[539,337],[541,431]]},
 {frame:798,points:[[481,170],[435,163],[469,149],[562,174],[602,178],[579,150],[501,283],[507,335],[512,422],[537,287],[538,340],[547,424]]},
 {frame:804,points:[[495,200],[446,193],[477,164],[577,186],[608,164],[572,150],[510,285],[502,352],[512,425],[545,281],[534,353],[549,429]]}
];
export function createM3ManualR11(T){
 const times=[...Array.from({length:412},(_,i)=>i*3),349,350,1235].sort((a,b)=>a-b);
 // The existing solver expects a full-length schema. Pad only with endpoint
 // holds; do not consume any old wrong-identity body, face, or hand samples.
 // The public trial range and apply guard prohibit playing these padding poses.
 const pointsAt=f=>{
  const k=Math.max(0,Math.min(anchors.length-2,anchors.findIndex((r,i)=>i<anchors.length-1&&f<=anchors[i+1].frame)));
  const a=anchors[k],z=anchors[k+1];
  if(f<=anchors[0].frame)return anchors[0].points.map(p=>p.slice());
  if(f>=anchors.at(-1).frame)return anchors.at(-1).points.map(p=>p.slice());
  const u=(f-a.frame)/(z.frame-a.frame);
  return a.points.map((p,j)=>p.map((v,i)=>v+(z.points[j][i]-v)*u));
 };
 const frames=times.map(frame=>({frame,points:pointsAt(frame),flags:Array(12).fill(1)}));
 const base=createArrestQuick(T,{schema:'WITH_ARREST_QUICK_V1',source_sha256:'7d874fb1b11dab4e45e1a8327aa60fc87486dfc936a2cea4f1149db4ed5f5feb',source_fps:30,source_frames:1236,primary:'M3',cut_frame:350,frames},{connected:true});
 return {...base,segments:[[792,804]],manualIdentityReview:true,apply(frame){
  if(!Number.isFinite(frame)||frame<792||frame>804)throw Error('R11 visual anchor trial range only');
  const r=base.apply(frame);
  if(!Number.isFinite(r.lengthError)||r.lengthError>1e-6)throw Error('manual skeleton length invariant');
  return {...r,manualIdentityReview:true};
 }};
}
