import * as M from './master-motion-admin.js?v=1';
import {firestarterDancePose} from './firestarter-dance-admin.js?v=16';
import {refineHumanFirestarterArms} from './backdancer-firestarter-arms-admin.js?v=1';
import {createHandEngine} from './master-motion-hands-admin.js?v=1';
import {createMasterMotionLab} from './master-motion-lab-admin.js?v=2';
// Stage 2-3 candidate: reconstruct contact history on a manual seek.
 // Both locks are released below .45 by the shared retargeter.
 function contactReplayStart(clip,frame){
  for(let i=frame-1;i>=0;i--){
   if(clip.sample(i/30).contact.every(w=>w<.45))return i;
  }
  return 0;
 }
function humanFirestarter(T,M,createHandEngine,createMasterMotionLab){
 const rad=Math.PI/180,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),S=['R','L'],F=['thumb','index','middle','ring','pinky'];
 const reference={filename:'화면 녹화 중 2026-12-06 221645.mp4',fps:30,frames:481,duration:16,source:'human-estimate',review:'visual samples every six frames including frame 480; extra selected full-height crops; no direct 3D measurement',audio:'FIRESTARTER_16s.m4a; decoded 8 kHz mono sample correlation 1.0, no measured offset'};
 // Original video observations were reviewed in screen space. Rows are authored human estimates, not copied avatar tracks.
 // [frame, heading, pitch, roll, stageX, stageZ, pelvisHeight, rightArm, leftArm, rightLeg, leftLeg, gazeYaw]
 // arm = elevation, forward azimuth, elbow bend, wrist bend; leg = hip pitch, knee, outward spread.
 const A={hip:[-70,25,88,8],low:[-84,8,12,0],side:[-12,0,12,5],reach:[4,80,15,-12],cross:[8,125,75,12],face:[28,65,115,-15],up:[82,10,15,4],diag:[55,15,12,8],back:[-40,-35,15,8],front:[-52,75,12,5],floor:[-27,0,12,0],wide:[0,0,5,0],head:[65,55,100,8]};
 const L={stand:[-5,10,2],cross:[-14,18,-11],step:[-24,32,2],back:[15,82,2],knee:[-65,95,7],kick:[-132,9,22],kick2:[-155,8,10],bend:[-35,68,6],deep:[-69,135,12],sit:[-105,138,14],supine:[-78,105,7],vertical:[-90,7,3]};
 const rows=[
 [0,5,0,1,0,0,.91,'hip','hip','cross','stand',0],[12,0,0,-3,0,.10,.91,'hip','hip','stand','cross',0],[18,0,0,2,.02,.17,.93,'hip','hip','stand','back',0],[24,0,0,-2,.01,.25,.93,'hip','hip','stand','knee',0],[30,-6,0,3,0,.31,.91,'hip','hip','cross','stand',0],[36,0,0,-3,0,.37,.91,'low','hip','stand','cross',0],[42,0,0,3,-.02,.43,.93,'low','face','back','stand',5],[48,0,0,-2,0,.49,.92,'low','face','knee','stand',-8],[54,-15,0,2,.01,.55,.92,'low','cross','stand','cross',-20],[60,-25,0,2,.01,.60,.92,'low','cross','stand','cross',-25],[66,-10,0,-2,0,.64,.92,'low','front','cross','stand',-10],[72,0,0,3,0,.70,.93,'low','side','stand','back',0],[78,0,0,-2,0,.77,.92,'low','low','back','stand',0],[84,0,0,0,0,.82,.92,'hip','low','stand','stand',0],
 [90,-8,0,-3,0,.82,.92,'side','low','stand','stand',-10],[96,-15,0,3,0,.82,.92,'cross','hip','stand','stand',25],[102,-25,0,4,0,.82,.92,'face','hip','stand','stand',15],[108,-18,0,5,0,.82,.92,'diag','hip','stand','stand',-15],[114,-10,0,5,0,.82,.92,'up','hip','stand','stand',-22],[120,0,0,5,0,.82,.92,'up','hip','stand','stand',-35],[126,5,0,2,0,.82,.92,'diag','hip','stand','stand',-18],[132,4,0,-5,0,.82,.91,'side','face','stand','stand',0],[138,5,0,7,-.03,.82,.85,'low','back','bend','bend',-15],[144,8,0,5,-.04,.82,.83,'low','back','bend','bend',-25],[150,0,0,4,-.04,.82,.84,'low','side','bend','bend',0],[156,0,0,4,-.02,.82,.86,'face','back','bend','bend',0],[162,0,0,0,0,.82,.92,'face','face','step','stand',0],[168,0,0,-4,.01,.82,.92,'face','face','stand','cross',0],[174,0,0,-3,0,.82,.92,'reach','reach','cross','stand',0],
 [180,0,0,1,0,.82,.93,'up','up','stand','bend',0],[186,0,0,-4,0,.82,.93,'up','up','knee','stand',0],[192,0,0,2,0,.82,.94,'front','front','kick','stand',0],[198,0,0,2,0,.82,.94,'front','front','kick2','stand',0],[204,0,0,0,0,.82,.93,'hip','hip','knee','stand',0],[210,0,0,1,0,.82,.92,'side','hip','stand','stand',0],[216,45,0,1,0,.82,.93,'face','side','stand','back',-22],
 [222,65,0,3,-.03,.82,.78,'low','face','bend','bend',-55],[228,65,0,1,-.03,.82,.80,'side','face','bend','bend',-55],[234,65,0,0,-.03,.82,.85,'low','back','step','bend',-45],[240,65,0,-2,-.04,.82,.83,'low','back','bend','step',-55],[246,65,0,2,-.04,.82,.86,'low','face','step','bend',-55],[252,65,0,1,-.04,.82,.80,'low','back','knee','bend',-50],[258,65,0,0,-.04,.82,.82,'low','face','bend','bend',-55],[264,65,0,0,-.04,.82,.81,'low','back','bend','bend',-50],[270,65,0,1,-.04,.82,.82,'face','head','knee','bend',-35],[276,65,0,2,-.04,.82,.83,'side','side','bend','bend',-50],[282,65,0,-1,-.04,.82,.81,'cross','face','bend','bend',-38],[288,65,0,2,-.04,.82,.82,'diag','up','bend','bend',-50],[294,65,0,-1,-.04,.82,.82,'face','head','bend','bend',-35],[300,65,0,0,-.04,.82,.79,'back','back','bend','bend',-50],[306,65,0,-1,-.04,.82,.76,'low','low','bend','bend',-45],[312,65,0,0,-.04,.82,.97,'up','up','stand','back',-40],[318,65,0,0,-.04,.82,.97,'head','head','stand','back',-40],[324,35,0,0,-.02,.84,.93,'up','up','stand','back',-20],
 [330,45,0,0,-.13,.86,.89,'cross','side','step','back',-30],[336,100,0,0,-.22,.86,.90,'reach','side','stand','step',-10],[342,180,0,0,-.22,.87,.96,'up','up','stand','stand',0],[348,270,0,0,-.16,.88,.91,'up','up','step','stand',-15],[354,360,0,0,-.07,.88,.93,'up','up','stand','stand',0],[360,360,0,0,0,.88,.93,'up','up','stand','stand',0],[366,360,0,0,0,.88,.95,'up','up','knee','stand',0],[372,360,0,0,0,.88,.94,'low','low','kick2','stand',0],[378,360,0,0,0,.88,.94,'face','hip','kick','stand',0],[384,360,0,0,0,.88,.92,'head','face','cross','stand',0],[390,360,0,0,0,.88,.92,'head','face','stand','cross',0],[396,420,0,-2,.02,.91,.91,'head','face','bend','step',10],[402,540,0,0,.02,.99,.81,'side','side','bend','bend',0],
 [408,540,0,0,.02,1.06,.57,'floor','floor','deep','deep',0],[414,540,-12,0,.02,1.15,.32,'floor','floor','sit','sit',0],[420,540,-34,0,.02,1.28,.19,'wide','wide','sit','sit',0],[426,540,-67,0,.02,1.45,.16,'wide','wide','supine','supine',0],[432,540,-90,0,.02,1.51,.15,'wide','wide','supine','supine',0],[438,540,-90,0,.02,1.51,.15,'wide','wide','supine','vertical',0],[450,540,-90,0,.02,1.51,.15,'wide','wide','supine','vertical',0],[462,540,-90,0,.02,1.51,.15,'wide','wide','supine','vertical',0],[474,540,-90,0,.02,1.51,.15,'wide','wide','supine','vertical',0],[480,540,-90,0,.02,1.51,.15,'wide','wide','supine','vertical',0]
 ];
 // Human-specific high kicks: canonical hip pitch is not limited to the old test lab's 120 degrees.
 const rot=(x=0,y=0,z=0,order='XYZ')=>new T.Quaternion().setFromEuler(new T.Euler(x*rad,y*rad,z*rad,order));
 const H=createHandEngine(T),lab=createMasterMotionLab(T);
 function createClip({refined=true}={}){
  const rig=lab.character();try{
   const keys=rows.map(row=>{const [f,yaw,pitch,roll,x,z,height,aR,aL,lR,lL,gaze]=row,joints={},root=rot(pitch,yaw,roll,'YXZ');joints.root=root.toArray();const put=(n,...v)=>joints[n]=rot(...v).toArray();
    const floor=f>=408;put('pelvis',floor?0:roll*.4,0,roll*.4);put('spine',floor?0:-roll*.3,0,roll*.25);put('spine2',0,gaze*.05,0);put('chest',floor?0:-roll*.15,gaze*.1,-roll*.3);put('upperChest',0,gaze*.1,0);put('neck',f>=420?8:0,gaze*.65,roll*.3);put('head',f>=432?-8:0,gaze*.25,0);put('eyeR',0,gaze*.12,0);put('eyeL',0,gaze*.12,0);
    for(const [i,s] of S.entries()){const d=s==='R'?1:-1,[el,az,bend,wrist]=A[i?aL:aR],[hip,knee,spread]=L[i?lL:lR];const e=el*rad,a=az*rad,dir=new T.Vector3(d*Math.cos(e)*Math.cos(a),Math.sin(e),Math.cos(e)*Math.sin(a));joints['upperArm'+s]=new T.Quaternion().setFromUnitVectors(new T.Vector3(d,0,0),dir).toArray();put('clavicle'+s,0,0,d*el*.10);put('forearm'+s,0,-d*bend,0);put('forearmTwist'+s,0,0,0);put('hand'+s,0,0,-d*wrist);put('thigh'+s,hip,0,d*spread,'ZXY');put('shin'+s,knee,0,0);put('foot'+s,-Math.min(35,knee*.45),0,0);put('toe'+s,f>=408?0:8,0,0);
     // Finger articulation is not resolvable throughout this small screen recording. Relaxed/open hand estimates only.
     const label=i?aL:aR,c=['hip','face','head'].includes(label)?.34:label==='front'?.22:.10,angles={};for(const finger of F)for(let k=1;k<=3;k++)angles[finger+k+s]=[c*(k===2?70:50),k===1?(2-F.indexOf(finger))*3:0,0];H.apply(rig,s,{angles,wrist:null,contact:null},{iterations:2});for(const n of Object.keys(angles))joints[n]=rig.bones[n].quaternion.toArray();
    }
    const pivot=new T.Vector3(0,.94,0).applyQuaternion(root),translation=[x-pivot.x,height-pivot.y,z-pivot.z];
    // R/L pose labels are anatomical, contact channels canonical L/R.
    const grounded=n=>['stand','cross','bend','deep','step'].includes(n)?1:0;
    const contact=f>=408||f===312||f===342||f===354||f===366?[0,0]:[grounded(lL),grounded(lR)];
    return {frame:f,root:translation,contact,joints};
   });
   const frames=[];let k=0;for(let f=0;f<=480;f++){while(k<keys.length-2&&f>keys[k+1].frame)k++;const a=keys[k],b=keys[k+1],u=(f-a.frame)/(b.frame-a.frame),joints={};for(const n of M.names){const q=new T.Quaternion().fromArray(a.joints[n]??[0,0,0,1]);q.slerp(new T.Quaternion().fromArray(b.joints[n]??[0,0,0,1]),u);joints[n]=q.toArray();}frames.push({frame:f,root:a.root.map((v,i)=>v+(b.root[i]-v)*u),contact:a.contact.map((v,i)=>v+(b.contact[i]-v)*u),joints});}
   if(refined)refineHumanFirestarterArms(T,frames,firestarterDancePose);
   return M.compileClip({id:refined?'firestarter-human-asymmetric-arms-v2':'firestarter-human-reference-estimate-v1',source:'human-estimate',frames});
  }finally{rig.dispose();}
 }
 function createPlayer(rig,clip,{groundY=0}={}){if(!Number.isFinite(groundY))throw Error('Invalid ground');const ctl=M.createRetargeter(T,{...rig,footIK:true,groundAt:()=>groundY}),v=new T.Vector3(),g=rig.mesh.geometry.attributes.position;let last=-1;
  // Inferred floor support window, not an observation of every hidden joint.
  // Use the actual skinned palm surface, keep elbow flexion on its local
  // hinge, and rotate the shoulder in world space to lower the palm.
  const partOrder=Object.entries(rig.parts).sort((a,b)=>a[1]-b[1]);
  const partEnd=Object.fromEntries(partOrder.map(([n,i],j)=>[n,partOrder[j+1]?.[1]??g.count]));
  const vertex=new T.Vector3(),palm=new T.Vector3(),shoulder=new T.Vector3(),arm=new T.Vector3(),target=new T.Vector3(),outward=new T.Vector3(),horizontal=new T.Vector3(),parentQ=new T.Quaternion(),deltaQ=new T.Quaternion(),turnQ=new T.Quaternion(),rootQ=new T.Quaternion();
  // Cache bind-space vertices and bone transforms once per scan, preserving all
  // four skin weights and exactly the same sampled/full vertex sets.
  const sm=rig.mesh,skinI=sm.geometry.attributes.skinIndex,skinW=sm.geometry.attributes.skinWeight;
  const indices=new Uint16Array(g.count*4),weights=new Float64Array(g.count*4),bindPos=new Float64Array(g.count*3),tmp=new T.Vector3();
  for(let i=0;i<g.count;i++){tmp.fromBufferAttribute(g,i).applyMatrix4(sm.bindMatrix);tmp.toArray(bindPos,i*3);for(let j=0;j<4;j++){indices[i*4+j]=skinI.getComponent(i,j);weights[i*4+j]=skinW.getComponent(i,j);}}
  const skinMatrices=rig.skeleton.bones.map(()=>new T.Matrix4()),outer=new T.Matrix4();
  function refreshSkin(){outer.multiplyMatrices(sm.matrixWorld,sm.bindMatrixInverse);for(let j=0;j<skinMatrices.length;j++)skinMatrices[j].multiplyMatrices(rig.skeleton.bones[j].matrixWorld,rig.skeleton.boneInverses[j]);}
  function skinWorld(i,out){const k=i*3,x=bindPos[k],y=bindPos[k+1],z=bindPos[k+2];let a=0,b=0,c=0;for(let j=i*4;j<i*4+4;j++){const w=weights[j];if(w===0)continue;const e=skinMatrices[indices[j]].elements;a+=w*(e[0]*x+e[4]*y+e[8]*z+e[12]);b+=w*(e[1]*x+e[5]*y+e[9]*z+e[13]);c+=w*(e[2]*x+e[6]*y+e[10]*z+e[14]);}return out.set(a,b,c).applyMatrix4(outer);}
  const smooth=u=>{u=clamp(u,0,1);return u*u*(3-2*u);};
  function palmLow(s,out){
   let low=Infinity;const n='hand'+s;refreshSkin();
   for(let i=rig.parts[n];i<partEnd[n];i++){
    skinWorld(i,vertex);
    if(vertex.y<low){low=vertex.y;out.copy(vertex);}
   }
   return low;
  }
  function floorPalms(frame){
   const weight=smooth((frame-408)/8);if(weight<=0)return;
   rig.bones.root.getWorldQuaternion(rootQ);
   for(const s of S){
    const upper=rig.bones['upperArm'+s],elbow=rig.bones['forearm'+s],d=s==='R'?1:-1;
    // Rotate with a continuously ramped correction; avoid moving the
    // shoulder joint or changing segment lengths to fake a contact.
    outward.set(d,0,0).applyQuaternion(rootQ);outward.y=0;
    if(outward.lengthSq()<1e-8)continue;outward.normalize();
    const wrist=rig.bones['hand'+s],wristAuthored=wrist.quaternion.clone(),wristWorld=new T.Quaternion(),flat=new T.Quaternion(),normal=new T.Vector3(),up=new T.Vector3(0,1,0);
    const rollWeight=weight*smooth((frame-416)/9);
    for(let j=0;j<4;j++){
     // Ramp the inferred wrist correction only after the initial descent.
     // The palm mesh is thinnest in local Z; limit local wrist rotation.
     wrist.getWorldQuaternion(wristWorld);
     normal.set(0,0,1).applyQuaternion(wristWorld);
     up.set(0,normal.y<0?-1:1,0);
     deltaQ.setFromUnitVectors(normal,up);
     wrist.parent.getWorldQuaternion(parentQ);
     flat.copy(parentQ).invert().multiply(deltaQ).multiply(wristWorld);
     const angle=wristAuthored.angleTo(flat);
     wrist.quaternion.copy(wristAuthored).slerp(flat,Math.min(1,70*rad/Math.max(angle,1e-8))*rollWeight);
     rig.group.updateMatrixWorld(true);rig.skeleton.update();
     const y=palmLow(s,palm);if(y<=groundY+.008)break;
     upper.getWorldPosition(shoulder);arm.copy(palm).sub(shoulder);
     if(arm.lengthSq()<1e-8)break;
     if(shoulder.y-groundY-.008>arm.length()*.94){
      elbow.quaternion.slerp(new T.Quaternion(),weight*.35);
      rig.group.updateMatrixWorld(true);palmLow(s,palm);arm.copy(palm).sub(shoulder);
     }
     const length=arm.length(),down=clamp(groundY+.008-shoulder.y,-length*.999,length*.999);
     horizontal.set(arm.x,0,arm.z);
     if(horizontal.lengthSq()<1e-8)horizontal.copy(outward);
     horizontal.normalize();
     if(horizontal.dot(outward)<.45)horizontal.addScaledVector(outward,1.1).normalize();
     target.copy(horizontal).multiplyScalar(Math.sqrt(Math.max(0,length*length-down*down)));target.y=down;
     deltaQ.setFromUnitVectors(arm.normalize(),target.normalize());
     upper.parent.getWorldQuaternion(parentQ);
     turnQ.copy(parentQ).invert().multiply(deltaQ).multiply(parentQ);
     deltaQ.identity().slerp(turnQ,weight*.65);
     upper.quaternion.premultiply(deltaQ).normalize();
     rig.group.updateMatrixWorld(true);rig.skeleton.update();
    }
   }
  }
  // Grounding uses sampled actual skinned vertices, including head, hands and knees; no mesh collider claimed.
  function apply(seconds){const time=clamp(seconds,0,16),frame=Math.round(time*30),pose=clip.sample(time);if(time<last||time-last>.3)ctl.clearContacts();last=time;ctl.apply(pose);rig.group.updateMatrixWorld(true);rig.skeleton.update();let low=Infinity;refreshSkin();for(let i=0;i<g.count;i+=12){skinWorld(i,v);low=Math.min(low,v.y);}
   const airborne=(frame>=310&&frame<=314)?.055*Math.sin((frame-310)/4*Math.PI):frame>=340&&frame<=344?.04*Math.sin((frame-340)/4*Math.PI):0;
   rig.group.position.y+=groundY+airborne-low;rig.group.updateMatrixWorld(true);rig.skeleton.update();
   floorPalms(time*30);
   let extra=0;
   if(frame>=408){
    let floorLow=Infinity;refreshSkin();
    for(let i=0;i<g.count;i++){skinWorld(i,v);floorLow=Math.min(floorLow,v.y);}
    extra=Math.max(0,groundY-floorLow);rig.group.position.y+=extra;rig.group.updateMatrixWorld(true);rig.skeleton.update();
   }
   return {frame,correction:groundY+airborne-low+extra,lowestSample:groundY+airborne};}
  function seek(seconds){
   const time=clamp(seconds,0,16),frame=Math.floor(time*30+1e-8);
   ctl.reset();last=-1;
   // Rebuild only the current continuous contact interval; prior disjoint
   // locks cannot influence this interval. The skin correction is visual
   // and the retargeter reassigns the authored root on every application.
   for(let f=contactReplayStart(clip,frame);f<frame;f++){
    ctl.apply(clip.sample(f/30));last=f/30;
   }
   return apply(time);
  }
  return {apply,seek,reset(){last=-1;ctl.reset();}};
 }
 function verify(){const clip=createClip(),rig=lab.character(),ctl=createPlayer(rig,clip),checks=[];const check=(ok,n)=>{if(!ok)throw Error(n);checks.push(n);};try{check(clip.frameCount===481&&clip.duration===16,'481 frames / 16 seconds');let finite=true,maxCorrection=0,maxFloorPenetration=0,highKick=-Infinity,finalHead=0,finalFoot=0,finalHand=0;const v=new T.Vector3(),at=n=>rig.bones[n].getWorldPosition(new T.Vector3()),attr=rig.mesh.geometry.attributes.position;for(let f=0;f<=480;f++){const a=ctl.apply(f/30);maxCorrection=Math.max(maxCorrection,Math.abs(a.correction));finite&&=rig.skeleton.boneMatrices.every(Number.isFinite)&&rig.group.position.toArray().every(Number.isFinite);if(f>=190&&f<=200)highKick=Math.max(highKick,at('footR').y-at('pelvis').y);if(f>=408&&f%6===0){let y=Infinity;for(let i=0;i<attr.count;i++){v.fromBufferAttribute(attr,i);rig.mesh.applyBoneTransform(i,v);v.applyMatrix4(rig.mesh.matrixWorld);y=Math.min(y,v.y);}maxFloorPenetration=Math.max(maxFloorPenetration,-y);}if(f===480){finalHead=at('head').y;finalFoot=at('footL').y;finalHand=Math.max(at('handL').y,at('handR').y);}}
   check(finite,'finite skinned transforms across 481 frames');check(highKick>.25,'high kick rises above pelvis');check(finalHead<.45&&finalFoot>finalHead+.35,'supine raised-leg finish');check(finalHand<.4,'final arms near floor');check(maxFloorPenetration<.045,'sampled floor frames mesh clearance');check(clip.sample(16).root[2]!==clip.sample(0).root[2],'nonlooping stage travel');ctl.reset();check(rig.group.position.length()<1e-8,'reset');return {checks,anchorCount:rows.length,frames:481,maxCorrection,maxFloorPenetration,highKick,finalHead,finalFoot,finalHand};}finally{rig.dispose();}}
 // Independent offline rig audit. These are measured model-space values,
 // not motion-capture error against the unavailable original video.
 function audit(){
  const clip=createClip(),rig=lab.character(),ctl=createPlayer(rig,clip);
  const at=n=>rig.bones[n].getWorldPosition(new T.Vector3());
  const pos=rig.mesh.geometry.attributes.position,v=new T.Vector3();
  const maxima={},supportFrames=[0,0];let previous=null,finite=true,seekMax=0;
  function record(key,value,frame){if(!Number.isFinite(value)){finite=false;return;}if(!maxima[key]||value>maxima[key].value)maxima[key]={value,frame};}
  try{
   for(let frame=0;frame<=480;frame++){
    const t=frame/30,pose=clip.sample(t),a=ctl.apply(t);
    let lowest=Infinity;
    for(let i=0;i<pos.count;i++){
     v.fromBufferAttribute(pos,i);rig.mesh.applyBoneTransform(i,v);v.applyMatrix4(rig.mesh.matrixWorld);
     lowest=Math.min(lowest,v.y);
    }
    record('meshPenetration',Math.max(0,-lowest),frame);
    record('verticalCorrection',Math.abs(a.correction),frame);
    finite=finite&&Number.isFinite(lowest)&&rig.skeleton.boneMatrices.every(Number.isFinite);
    const feet=['L','R'].map(s=>at('foot'+s)),pelvis=at('pelvis');
    if(previous){
     record('pelvisTravelPerFrame',pelvis.distanceTo(previous.pelvis),frame);
     for(let i=0;i<2;i++)if(pose.contact[i]>=.8&&previous.contact[i]>=.8){
      supportFrames[i]++;
      record('plantedFootDrift',Math.hypot(feet[i].x-previous.feet[i].x,feet[i].z-previous.feet[i].z),frame);
     }
     for(const n of M.names){
      const q=pose.joints[n],old=previous.joints[n],dot=Math.abs(q.reduce((sum,x,i)=>sum+x*old[i],0));
      record('authoredJointAnglePerFrame',2*Math.acos(clamp(dot,0,1))/rad,frame);
     }
    }
    previous={feet,pelvis,contact:pose.contact,joints:pose.joints};
   }
   // Compare frame-by-frame sequential playback to isolated deterministic
   // seeks at landmark frames. This is deliberately run outside the RAF loop.
   const marks=new Set([0,60,120,198,240,323,372,408,438,480]),expected=new Map();
   ctl.reset();
   for(let f=0;f<=480;f++){
    ctl.apply(f/30);
    if(marks.has(f))expected.set(f,M.names.map(n=>at(n)));
   }
   for(const f of marks){
    ctl.seek(f/30);
    M.names.forEach((n,i)=>{seekMax=Math.max(seekMax,at(n).distanceTo(expected.get(f)[i]));});
   }
   return {frames:481,finite,maxima,supportFrames,seekMax,sourceSimilarity:'not measured',audioPlayback:'not measured',devicePerformance:'not measured'};
  }finally{rig.dispose();}
 }
 // Independent contact histories, one authored clip, shared caller clock.
 function createFormation({count,canAccess,clip=createClip(),spacing=2,anchor=null,heading=0,sharedSolve=false}){
  if(!canAccess()||!Number.isInteger(count)||count<1||count>M.MAX_DANCERS)throw Error('Admin formation required');
  const slots=count===1&&!anchor?[[0,0,0]]:M.formation(count,{spacing});
  if(anchor&&(![anchor.x,anchor.y,anchor.z,heading].every(Number.isFinite)))throw Error('Invalid world origin');
  const entries=[];let disposed=false;
  function dispose(){if(disposed)return;disposed=true;for(const e of entries)e.rig.dispose();}
  try{for(const slot of slots){
   const rig=lab.character();const e={rig,slot,ctl:null};entries.push(e);
   rig.group.position.fromArray(slot);if(anchor){rig.group.position.applyAxisAngle(new T.Vector3(0,1,0),heading).add(new T.Vector3(anchor.x,anchor.y,anchor.z));rig.group.rotation.y=heading;}rig.group.updateMatrixWorld(true);
   e.origin=rig.group.position.clone();if(!sharedSolve||entries.length===1)e.ctl=createPlayer(rig,clip,{groundY:anchor?.y??0});
  }}catch(e){dispose();throw e;}
  function run(method,t){
   if(disposed||!canAccess()){dispose();return false;}
   if(!sharedSolve){for(const e of entries)e.ctl[method](t);return true;}
   // Flat reserved formation: all dancers share ground height, heading and
   // motion. One full contact solve is translation-equivalent for every slot.
   // Keep a distinct skin/skeleton for each rendered dancer.
   const leader=entries[0];leader.ctl[method](t);
   for(let i=1;i<entries.length;i++){
    const e=entries[i];e.rig.group.position.copy(leader.rig.group.position).add(e.origin).sub(leader.origin);
    e.rig.group.quaternion.copy(leader.rig.group.quaternion);
    for(const n of M.names)e.rig.bones[n].quaternion.copy(leader.rig.bones[n].quaternion);
    e.rig.group.updateMatrixWorld(true);e.rig.skeleton.update();
   }
   return true;
  }
  return {entries,slots,apply:t=>run('apply',t),seek:t=>run('seek',t),reset:()=>run('reset'),dispose,get disposed(){return disposed;}};
 }
 function verifyFormation({step=6}={}){
  const clip=createClip(),results=[],p=new T.Vector3(),q=new T.Vector3(),v=new T.Vector3();
  const check=(ok,msg)=>{if(!ok)throw Error(msg);};
  for(let count=1;count<=3;count++){
   let allowed=true;const group=createFormation({count,clip,canAccess:()=>allowed});
   let maxOffsetError=0,minClearance=Infinity,samples=0;
   try{
    for(let f=0;f<=480;f+=step){
     check(group.apply(f/30),'formation playback');samples++;
     const first=group.entries[0],boxes=[];
     for(const e of group.entries){
      for(const n of M.names){
       first.rig.bones[n].getWorldPosition(p);p.x+=e.slot[0]-first.slot[0];p.y+=e.slot[1]-first.slot[1];p.z+=e.slot[2]-first.slot[2];
       e.rig.bones[n].getWorldPosition(q);maxOffsetError=Math.max(maxOffsetError,p.distanceTo(q));
      }
      if(count>1){const box=new T.Box3(),attr=e.rig.mesh.geometry.attributes.position;
       for(let i=0;i<attr.count;i++){v.fromBufferAttribute(attr,i);e.rig.mesh.applyBoneTransform(i,v);v.applyMatrix4(e.rig.mesh.matrixWorld);box.expandByPoint(v);}boxes.push(box);}
     }
     for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){
      const a=boxes[i],b=boxes[j],dx=Math.max(a.min.x-b.max.x,b.min.x-a.max.x,0),dz=Math.max(a.min.z-b.max.z,b.min.z-a.max.z,0);
      const gap=Math.hypot(dx,dz);minClearance=Math.min(minClearance,gap);check(gap>.02,'formation bounds overlap at '+f);
     }
    }
    check(maxOffsetError<1e-6,'formation synchronization');
    allowed=false;check(group.apply(0)===false&&group.disposed,'admin revocation');
    results.push({count,samples,maxOffsetError,minHorizontalBoundsClearance:Number.isFinite(minClearance)?minClearance:null});
   }finally{group.dispose();}
  }return results;
 }
 function preview({canAccess,audio}){if(!canAccess())throw Error('Admin required');const dialog=document.createElement('dialog'),wrap=document.createElement('div'),info=document.createElement('p'),bar=document.createElement('div'),play=document.createElement('button'),close=document.createElement('button'),seek=document.createElement('input'),angle=document.createElement('select');dialog.style.cssText='width:min(800px,95vw);max-height:92dvh;background:#132536;color:#eaf7ff;border:1px solid #52748e;border-radius:12px;padding:12px';wrap.style.cssText='width:100%;height:min(53dvh,460px)';play.textContent='▶ 처음부터 재생';close.textContent='닫기';seek.type='range';seek.min='0';seek.max='480';seek.step='1';seek.value='0';seek.style.width='100%';for(const [v,label] of [['front','정면'],['side','측면'],['hands','손 확대']])angle.add(new Option(label,v));bar.append(play,angle,close);dialog.append('FIRESTARTER · 인간형 비대칭 팔 개선',wrap,info,seek,bar);document.body.append(dialog);let renderer,rig,grid,raf=0,observer,done=false;
  function dispose(){if(done)return;done=true;cancelAnimationFrame(raf);observer?.disconnect();audio?.stop();rig?.dispose();grid?.geometry.dispose();grid?.material.dispose();renderer?.dispose();renderer?.forceContextLoss();document.removeEventListener('visibilitychange',hidden);window.removeEventListener('pagehide',dispose);dialog.remove();}function hidden(){if(document.hidden)dispose();}
  try{renderer=new T.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));wrap.append(renderer.domElement);const scene=new T.Scene(),camera=new T.PerspectiveCamera(38,1,.01,40);scene.background=new T.Color(0x142637);scene.add(new T.HemisphereLight(0xe9f7ff,0x506478,2));const sun=new T.DirectionalLight(0xffffff,2);sun.position.set(3,5,4);scene.add(sun);grid=new T.GridHelper(7,28);scene.add(grid);rig=lab.character();scene.add(rig.group);const clip=createClip(),ctl=createPlayer(rig,clip);let current=0,start=0,playing=false,media=false;const resize=()=>{const w=Math.max(1,wrap.clientWidth),h=Math.max(1,wrap.clientHeight);renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();};observer=new ResizeObserver(resize);observer.observe(wrap);dialog.showModal();resize();close.onclick=()=>dialog.close();dialog.addEventListener('close',dispose);dialog.addEventListener('cancel',dispose);document.addEventListener('visibilitychange',hidden);window.addEventListener('pagehide',dispose);play.onclick=()=>{ctl.reset();audio?.stop();current=0;start=performance.now();media=!!audio?.start();playing=true;};seek.oninput=()=>{audio?.stop();playing=false;media=false;current=Number(seek.value)/30;ctl.seek(current);};
   function tick(now){if(!canAccess()||!dialog.open){dispose();return;}if(playing){const a=media?audio.time():null;if(media&&a===null){media=false;start=now-current*1000;}current=Math.min(16,media?a:(now-start)/1000);if(current>=16)playing=false;}ctl.apply(current);seek.value=String(Math.round(current*30));info.textContent='프레임 '+seek.value+' / 480 · '+current.toFixed(2)+'초 · '+(media?'기기 음원 시계':audio?.ready?'음원 등록됨 / 수동 재생':'무음 · 기존 FIRESTARTER 음원 등록 가능')+' · 인간형 추정 데이터';const center=rig.bones.pelvis.getWorldPosition(new T.Vector3());if(angle.value==='hands'){const b=rig.bones.handR,p=b.getWorldPosition(new T.Vector3());camera.position.copy(p).add(new T.Vector3(.35,.23,.40));camera.lookAt(p);}else if(angle.value==='side'){camera.position.set(4,1.65,center.z+.4);camera.lookAt(0,.95,center.z);}else{camera.position.set(2.3,1.7,4.6);camera.lookAt(0,.95,.75);}renderer.render(scene,camera);raf=requestAnimationFrame(tick);}raf=requestAnimationFrame(tick);return {dispose};}catch(e){dispose();throw e;}}
 return {reference,createClip,createPlayer,createFormation,verifyFormation,verify,audit,preview};
}
export function createHumanFirestarter(T){return humanFirestarter(T,M,createHandEngine,createMasterMotionLab);}
