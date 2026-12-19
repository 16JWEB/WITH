// V008 candidate: move the actual skin surface toward an overhead target,
// rather than preserving incorrect V007 upper-arm directions.
// Only bilateral overhead phrases. No pose-quality completion claim.
import {overheadSample} from './arrest2-overhead-review.mjs?v=common-dance-368';
import {createMotionMeshProfile} from './motion-mesh-profile.mjs?v=admin305';
import {aimArrest2Arm} from './arrest2-quick-fix.mjs?v=arrest-v008-admin305';
export const MESH_TARGET_REVISION='v008-mesh-targets-review2';
export function bindArrestMeshTargets(T,rig){
 if(!rig?.skeleton)return null;
 const V=()=>new T.Vector3(),Q=()=>new T.Quaternion(),named=new Map(rig.skeleton.bones.map(b=>[b.name.normalize('NFKC'),b])),get=n=>named.get(n);
 const digits=['親指','人指','中指','薬指','小指'];
 const sides=['左','右'].map(n=>({arm:[n+'腕',n+'ひじ',n+'手首'].map(get),leg:[n+'足D',n+'ひざD',n+'足首D'].map(get),fingers:digits.map((d,i)=>Array.from({length:3},(_,j)=>get(n+d+(i?j+1:j))))}));
 if(sides.some(s=>[...s.arm,...s.leg,...s.fingers.flat()].some(b=>!b)))return null;
 const profile=createMotionMeshProfile(T,rig,{headBone:get('頭'),neckBone:get('首'),sides});if(!profile)return null;
 const saved=new Map(),world=b=>b.getWorldQuaternion(Q()),p=b=>rig.worldToLocal(b.getWorldPosition(V()));
 const setWorld=(b,q)=>{b.quaternion.copy(b.parent.getWorldQuaternion(Q()).invert().multiply(q)).normalize();b.updateWorldMatrix(false,true);};
 const flex=a=>p(a[1]).sub(p(a[0])).angleTo(p(a[2]).sub(p(a[1])))*180/Math.PI;
 const stats={frames:0,attempted:0,improved:0,fullStrengthHands:0,goalsBefore:0,goalsAfter:0,deficitBefore:0,deficitAfter:0,overlapBefore:0,overlapAfter:0,maxDeficitBefore:0,maxDeficitAfter:0,maxOverlapBefore:0,maxOverlapAfter:0,maxElbowExtension:0,maxPalmTurnDegrees:0,palmRetargeted:0,unreachable:0,profile:profile.counts};
 function clear(){if(saved.size){for(const [b,q] of saved)b.quaternion.copy(q);saved.clear();rig.updateWorldMatrix(true,true);}}
 function apply(t){
  clear();const [w]=overheadSample(t);if(!w)return;
  const h=profile.head();if(!h)return;
  stats.frames++;
  for(const [i,s] of sides.entries()){
   const a=s.arm,[upper,elbow,wrist]=a,before=profile.hand(i,h);
   if(!before)continue;
   const baseFlex=flex(a),base=a.map(b=>b.quaternion.clone()),palm=world(wrist),origin=p(wrist);
   const sign=Math.sign(p(upper).x-h.box.getCenter(V()).x)|| (i===0?1:-1);
   const restore=()=>{a.forEach((b,j)=>b.quaternion.copy(base[j]));upper.updateWorldMatrix(false,true);};
   let best=before,bestFlex=baseFlex,bestPose=null,bestTurn=0;
   const score=(v,bend)=>v.deficit+v.overlap*2+Math.max(0,25-bend)*.002+Math.max(0,bend-125)*.001;
   const consider=(after,bend,turn)=>{if(!after||![bend,turn,after.deficit,after.overlap].every(Number.isFinite)||after.overlap>before.overlap+1e-5||after.deficit>before.deficit+1e-5||bend>baseFlex+1)return;
    if(score(after,bend)<score(best,bestFlex)-1e-6&&after.deficit<=best.deficit+1e-5&&after.overlap<=best.overlap+1e-5){best=after;bestFlex=bend;bestTurn=turn;bestPose=a.map(b=>b.quaternion.clone());}};
   if(!before.goal){
    stats.attempted++;
    const rise=Math.min(h.height*.85,Math.max(0,-.10-before.palmGap,.02-before.tipGap)*h.height);
    const outward=Math.max(.025,before.overlap*1.7)*h.height;
    // No arbitrary 2-degree limit on correcting a known wrong target.
    // Test reachable wrist positions with actual native arm lengths.
    for(const [up,side] of [[1,.5],[1,1],[1.3,1],[1.3,2],[.75,1],[.5,2]]){
     restore();
     const goal=origin.clone().add(V().set(sign*Math.min(h.height*.40,outward*side)*w,rise*up*w,0));
     aimArrest2Arm(T,...a,rig.localToWorld(goal),1);
     setWorld(wrist,palm);
     const after=profile.hand(i,h),bend=flex(a);
     if(!after||!Number.isFinite(bend)||after.overlap>before.overlap+1e-5||after.deficit>before.deficit+1e-5||bend>baseFlex+1)continue;
     consider(after,bend,0);
     if(after.goal)break;
    }
    // The old palm lock preserves the inward-pointing wrist error. Try a
    // separate source-gesture candidate: index/middle ray diagonally inward/up,
    // elbow pole outward from shoulder. Keep the existing individual digits.
    // Provisional anatomy-based targets, not measured 3D ground truth.
    if(!best.goal||bestFlex<25){
     const rigQ=world(rig),armLen=p(upper).distanceTo(p(elbow))+p(elbow).distanceTo(p(wrist));
     const center=h.box.getCenter(V()),shoulder=p(upper),outer=Math.max(.13*h.height,Math.abs(origin.x-center.x));
     const pole=rig.localToWorld(shoulder.clone().add(V().set(sign*armLen*.8,armLen*.50,0)));
     for(const [tilt,side,height] of [[.55,.9,.04],[.8,.9,.10],[1,1.15,.12],[1,.75,.20],[.75,1.35,.20],[1,.85,.32]]){
      restore();
      const ray=before.tipCenter.clone().sub(before.center).normalize();
      if(ray.lengthSq()<.8)continue;
      const desired=V().set(-sign*.65,.76,ray.z*.30).normalize();
      const turn=Q().setFromUnitVectors(ray.applyQuaternion(rigQ),desired.applyQuaternion(rigQ));
      const targetPalm=Q().identity().slerp(turn,w*tilt).multiply(palm);
      const wristGoal=origin.clone().lerp(V().set(center.x+sign*outer*side,h.crown+h.height*height,origin.z),w);
      aimArrest2Arm(T,...a,rig.localToWorld(wristGoal),1,pole);
      setWorld(wrist,targetPalm);
      const after=profile.hand(i,h),bend=flex(a),angle=world(wrist).angleTo(palm)*180/Math.PI;
      if(bend<15||angle>100)continue;
      consider(after,bend,angle);
      if(best.goal&&bestFlex>=25)break;
     }
    }
    restore();
    if(bestPose){for(const [j,b] of a.entries()){saved.set(b,base[j]);b.quaternion.copy(bestPose[j]);}upper.updateWorldMatrix(false,true);stats.improved++;if(bestTurn>1e-5){stats.palmRetargeted++;stats.maxPalmTurnDegrees=Math.max(stats.maxPalmTurnDegrees,bestTurn);}stats.maxElbowExtension=Math.max(stats.maxElbowExtension,baseFlex-bestFlex);}
   }
   if(w>=.95){
    stats.fullStrengthHands++;stats.goalsBefore+=Number(before.goal);stats.goalsAfter+=Number(best.goal);stats.deficitBefore+=before.deficit;stats.deficitAfter+=best.deficit;stats.overlapBefore+=before.overlap;stats.overlapAfter+=best.overlap;stats.maxDeficitBefore=Math.max(stats.maxDeficitBefore,before.deficit);stats.maxDeficitAfter=Math.max(stats.maxDeficitAfter,best.deficit);stats.maxOverlapBefore=Math.max(stats.maxOverlapBefore,before.overlap);stats.maxOverlapAfter=Math.max(stats.maxOverlapAfter,best.overlap);if(!best.goal)stats.unreachable++;
   }
  }
 }
 return {apply,clear,stats,revision:MESH_TARGET_REVISION};
}
