import {createArrestV006Usagi,arrestV006Enabled} from './arrest2-v006-review.mjs';
import {createArrestClearance} from './usagi-arrest-clearance.js';
import {adminArrestV005Buffer,adminArrestV005Enabled} from './arrest2-knee-v005-admin.mjs?v=1';
import {polishUsagiClip} from './arrest2-motion-polish.mjs?v=1';
import {makeLimb} from './rig-v3.js?v=3';
import {createDynamicHand,attachLiveUsagiHand} from './arrest2-dynamic-hand.js?v=usagi-hand-lifecycle1-paw2';
import {createUsagiReferenceShell} from './arrest2-reference-shell.js';
import {createPreviewNeck} from './usagi-neck-motion.js';
import {ARREST_MOTION,ARREST2_MOTION} from './motion-academy-products.js?v=arrest-support-v004';
import {arrest2FingerAngles,arrest2HandCue,aimArrest2Arm,joinArrest2IndexMiddle,arrest2PalmUpWeight,turnArrest2PalmUp,easeArrest2LeftArmOut,rollArrest2LeftWrist} from './arrest2-quick-fix.mjs?v=hands1821-roll2';

const stride=219,header=12,units=8192;
const clipRequests=new Map();
function applyArrestHand(T,{skin,hand,original,side},seconds,sourceAmount,orient,locked){
 const cue=locked?arrest2HandCue(seconds,side):null;
 const amount=cue?T.MathUtils.lerp(sourceAmount,cue.pose==='waist'?.76:.95,cue.weight):sourceAmount;
 const geometry=locked||amount>1e-5?hand.geometry:original;
 if(skin.geometry!==geometry){skin.geometry=geometry;skin.updateMorphTargets();}
 const bends=cue?arrest2FingerAngles(cue.pose,cue.promise,cue.grip,{fromPose:cue.fromPose}):null;
 const shaka=cue?.pose==='outwardShaka'||cue?.fromPose==='outwardShaka';
 const promise=cue?.pose==='promise'||cue?.pose==='outwardShaka'?1:cue?.promise??0;
 const euler=new T.Euler(),pose=new T.Quaternion();
 for(const [i,digit] of hand.digits.entries())for(const [j,bone] of digit.bones.entries()){
  orient(bone.quaternion);
  if(cue){
   const spread=j===0?(side==='right'?-1:1)*(i===0?(cue.pose==='threeFinger'?.25:promise*(shaka||!arrestV006Enabled()?.38:0)):i===4?-promise*.22:0):0;
   pose.setFromEuler(euler.set(-bends[i][j],0,spread));
   if(cue.weight>=1-1e-8)bone.quaternion.copy(pose);
   else bone.quaternion.slerp(pose,cue.weight);
  }
 }
 if(cue?.pose==='threeFinger')joinArrest2IndexMiddle(T,hand.digits[1].bones,hand.digits[2].bones,cue.weight);
 hand.updateShape(amount);
 return amount;
}

function createBodyGuard(T,rig,body){
 // Sample the actual live body silhouette once; no modification to the mesh.
 const bands=Array.from({length:64},()=>({x:0,z:0}));
 const bp=body?.geometry?.attributes?.position;
 if(bp){body.geometry.computeBoundingBox();}
 const bounds=body?.geometry?.boundingBox;
 const h=bounds?bounds.max.y-bounds.min.y:0;
 if(bp&&h>0)for(let i=0;i<bp.count;i++){const j=Math.min(63,Math.max(0,Math.round((bp.getY(i)-bounds.min.y)/h*63)));bands[j].x=Math.max(bands[j].x,Math.abs(bp.getX(i)));bands[j].z=Math.max(bands[j].z,Math.abs(bp.getZ(i)));}
 if(bp&&h>0)for(let j=0;j<64;j++)if(!bands[j].x){let a=j-1,b=j+1;while(a>=0&&!bands[a].x)a--;while(b<64&&!bands[b].x)b++;if(a>=0&&b<64){const f=(j-a)/(b-a);bands[j]={x:T.MathUtils.lerp(bands[a].x,bands[b].x,f),z:T.MathUtils.lerp(bands[a].z,bands[b].z,f)};}}
 const sample=new T.Vector3(),local=new T.Vector3(),shift=new T.Vector3(),wristWorld=new T.Vector3();
 return function avoidBody(arm,hand,skin,amount,gun=false){
  if(!bp||h<=0)return;
  rig.updateMatrixWorld(true);skin.skeleton.update();
  // Check the distal forearm and all visible hand vertices at bounded cost.
  // Use body-local radial direction, never force hands toward the face front.
  const score=()=>{shift.set(0,0,0);let max=0;const pos=skin.geometry.attributes.position;
   for(let i=0;i<pos.count;i++){if(pos.getY(i)>-.30)continue;
    skin.getVertexPosition(i,sample);sample.applyMatrix4(skin.matrixWorld);body.worldToLocal(sample);
    const t=(sample.y-bounds.min.y)/h*63;if(t<1||t>62)continue;
    const j=Math.floor(t),f=t-j,rx=T.MathUtils.lerp(bands[j].x,bands[j+1].x,f)+.012,rz=T.MathUtils.lerp(bands[j].z,bands[j+1].z,f)+.012;
    const d=Math.hypot(sample.x/rx,sample.z/rz);if(d>=1)continue;
    const penetration=(1-d)*Math.min(rx,rz);if(penetration<=max)continue;max=penetration;
    if(d>.04)shift.set(sample.x*(1/d-1),0,sample.z*(1/d-1));else shift.set(Math.sign(arm.group.position.x)*penetration,0,0);
   }return max;};
  const before=score();if(before<.004)return;
  const originalShift=shift.clone();
  const [upper,elbow,wrist]=arm.bones,uq=upper.quaternion.clone(),eq=elbow.quaternion.clone(),wq=wrist.getWorldQuaternion(new T.Quaternion());
  wrist.getWorldPosition(wristWorld);body.worldToLocal(wristWorld);
  const side=Math.sign(wristWorld.x)||Math.sign(arm.group.position.x)||1;
  const wLocal=wrist.quaternion.clone();
  let best=before,bestPose=null;
  const restore=()=>{upper.quaternion.copy(uq);elbow.quaternion.copy(eq);wrist.quaternion.copy(wLocal);rig.updateMatrixWorld(true);};
  const radial=originalShift.clone().normalize();
  const outward=new T.Vector3(side,0,0);
  // For raised gun gestures, prefer the existing side of the face.
  // Try bounded alternatives, retaining the original palm orientation and limb lengths.
  const dirs=gun?[radial.clone().addScaledVector(outward,.45).normalize(),outward,radial]:[radial];
  for(const dir of dirs){
   for(const distance of gun?[.065,.13,.20]:[Math.min(.12,originalShift.length())]){
    restore();local.copy(wristWorld).addScaledVector(dir,distance);body.localToWorld(local);
    aimArrest2Arm(T,upper,elbow,wrist,local,1);
    wrist.quaternion.copy(wrist.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(wq));
    rig.updateMatrixWorld(true);skin.skeleton.update();
    const after=score();
    if(after<best-1e-5){best=after;bestPose=[upper.quaternion.clone(),elbow.quaternion.clone(),wrist.quaternion.clone()];}
    if(best<.004)break;
   }
   if(best<.004)break;
  }
  restore();
  if(bestPose){const weight=T.MathUtils.smoothstep(before,.004,.035);[upper,elbow,wrist].forEach((bone,i)=>bone.quaternion.slerp(bestPose[i],weight));rig.updateMatrixWorld(true);skin.skeleton.update();if(score()>before)restore();}
 }
}

export function loadArrestMotion(product=ARREST_MOTION){
    if(!product.asset)return Promise.reject(new Error('This avatar dance is currently unavailable.'));
    const {asset,frameCount,fps}=product;
    const adminV005=product.id===ARREST2_MOTION.id&&adminArrestV005Enabled();
    const cacheKey=asset+(adminV005?'#admin-knee-v005':'');
    let request=clipRequests.get(cacheKey);
    if(!request){
        request=fetch(new URL(asset,import.meta.url)).then(async response=>{
            if(!response.ok)throw Error('Motion unavailable');
            const raw=await response.arrayBuffer();
            const data=new DataView(adminV005?adminArrestV005Buffer(raw,'usagi'):raw);
            if(data.byteLength!==header+frameCount*stride*2||data.getUint32(0)!==0x57554d41||
                [1,fps,frameCount,stride].some((value,i)=>data.getUint16(4+i*2,true)!==value)){
                throw Error('Invalid Usagi motion');
            }
            return new Int16Array(data.buffer,header);
        }).catch(error=>{clipRequests.delete(cacheKey);throw error;});
        clipRequests.set(cacheKey,request);
    }
    return request;
}

export function createArrestRig(T,clip,product=ARREST_MOTION,{maxAnisotropy=1}={}){
    const {frameCount,fps}=product;
    if(product.id===ARREST2_MOTION.id)clip=polishUsagiClip(T,clip,frameCount);
    const rig=new T.Group();
    rig.name=product.name;
    const material=new T.MeshStandardMaterial({color:0xffeab5,roughness:.8});
    const parts=[],hands=[];
    for(const side of [-1,1]){
        const arm=makeLimb(T,material,{side,kind:'arm'});
        const leg=makeLimb(T,material,{side,kind:'leg'});
        rig.add(arm.group,leg.group);
        hands.push({arm,skin:arm.skin,original:arm.skin.geometry,hand:createDynamicHand(T,arm,side,{continuous:true}),side:side<0?'right':'left'});
        arm.group.scale.setScalar(.77);
        parts.push(arm,leg);
    }
    const shell=createUsagiReferenceShell(T,rig,{maxAnisotropy});
    shell.shell.scale.setScalar(.65);
    const neck=createPreviewNeck(T,rig,shell.shell);
    const previewBody=shell.shell.getObjectByName('Sculpted seamless head and body')||shell.shell.children.find(n=>n.isMesh&&n.geometry?.attributes?.position);
    const previewGuard=createBodyGuard(T,rig,previewBody);
    const scratch=new T.Quaternion();
    let lastPose=-1;

    function apply(seconds){
        const index=Math.min(frameCount-1,Math.max(0,seconds*fps));
        if(index!==lastPose){
            lastPose=index;
            const frame=Math.floor(index),fraction=index-frame;
            const b=Math.min(frame+1,frameCount-1)*stride;
            const a=frame*stride;
            let k=0;
            const value=()=>{const n=k++;return (clip[a+n]+fraction*(clip[b+n]-clip[a+n]))/units;};
            const orient=q=>{
                q.set(clip[a+k],clip[a+k+1],clip[a+k+2],clip[a+k+3]).normalize();
                scratch.set(clip[b+k],clip[b+k+1],clip[b+k+2],clip[b+k+3]).normalize();
                q.slerp(scratch,fraction);
                k+=4;
            };
            rig.position.set(value(),value(),value());
            orient(rig.quaternion);
            neck.apply(value(),value(),value());
            shell.setExpression(value()<0?-1:1,value(),value());
            for(const part of parts){
                part.group.position.set(value(),value(),value());
                orient(part.group.quaternion);
                for(const bone of part.bones)orient(bone.quaternion);
                part.bones[1].position.y=value();
                part.bones[2].position.y=value();
            }
            for(const entry of hands){
                entry.hand.setUpperExtension(Math.max(0,-entry.arm.bones[1].position.y-.219));
                const amount=applyArrestHand(T,entry,seconds,value(),orient,product.id===ARREST2_MOTION.id);
                if(product.id===ARREST2_MOTION.id&&arrest2PalmUpWeight(seconds))turnArrest2PalmUp(T,entry.arm.bones[2],entry.arm.bones[1],new T.Vector3(0,0,1),seconds);
                if(product.id===ARREST2_MOTION.id&&entry.side==='left'){
                    easeArrest2LeftArmOut(T,...entry.arm.bones,new T.Vector3(1,0,0).applyQuaternion(rig.getWorldQuaternion(new T.Quaternion())),seconds);
                    rollArrest2LeftWrist(T,entry.arm.bones[2],entry.arm.bones[1],seconds);
                }
                if(product.id===ARREST2_MOTION.id&&arrest2HandCue(seconds,entry.side)?.pose==='threeFinger')previewGuard(entry.arm,entry.hand,entry.skin,amount,true);
            }

        }
    }
    function dispose(){
        shell.dispose();
        for(const part of parts){part.skin.geometry.dispose();part.skin.skeleton.dispose();}
        for(const {skin,hand,original} of hands)(skin.geometry===original?hand.geometry:original).dispose();
        material.dispose();
        rig.removeFromParent();
    }
    return {group:rig,apply,dispose,duration:frameCount/fps};
}


export function createArrestPlayer(T,canvas,clip,product=ARREST_MOTION){
    const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false});
    renderer.setSize(480,480,false);
    renderer.setClearColor(0x263140);
    renderer.toneMapping=T.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1.25;
    const scene=new T.Scene(), camera=new T.OrthographicCamera(-1.35,1.35,1.35,-1.35,.05,30);
    const motion=createArrestRig(T,clip,product,{maxAnisotropy:renderer.capabilities.getMaxAnisotropy()});
    scene.add(motion.group,new T.HemisphereLight(0xfff0dc,0x97a9c7,2.35));
    const key=new T.DirectionalLight(0xffecd5,2.5);
    key.position.set(-2,4,5);
    scene.add(key);
    return {
        duration:motion.duration,
        render(seconds){
            motion.apply(seconds);
            const x=motion.group.position.x*.55;
            camera.position.set(x,1.30,8);
            camera.lookAt(x,.95,0);
            renderer.render(scene,camera);
        },
        dispose(){motion.dispose();renderer.dispose();}
    };
}

/* Live player adapter: never replace the avatar, its material, or its accessories. */
export function bindLiveUsagiArrest(T,rig,limbs,clip,product=ARREST_MOTION){
 const {frameCount,fps}=product;
 if(product.id===ARREST2_MOTION.id)clip=polishUsagiClip(T,clip,frameCount);
 if(!limbs||limbs.length!==2)throw Error('Live Usagi limbs missing');
 const parts=limbs.flatMap(l=>[l.arm,l.leg]),base=parts.map(p=>({p,pos:p.group.position.clone(),q:p.group.quaternion.clone(),bones:p.bones.map(b=>({b,p:b.position.clone(),q:b.quaternion.clone()}))}));
 const rootP=rig.position.clone(),rootQ=rig.quaternion.clone();
 const dimensions=base.map(item=>({upper:item.bones[1].p.length(),lower:item.bones[2].p.length(),arm:item.p.bones[0].name==='Shoulder'}));
 const sourceRootQ=new T.Quaternion().set(clip[3],clip[4],clip[5],clip[6]).normalize().invert();
 const hands=limbs.map(({arm,side})=>({arm,skin:arm.skin,hand:attachLiveUsagiHand(T,arm,side),side:side<0?'right':'left'}));
 const scratch=new T.Quaternion(),q=new T.Quaternion(),v=new T.Vector3();
 const quickFix=product.id===ARREST2_MOTION.id;
 const reviewV006=createArrestV006Usagi(T,rig,limbs,{enabled:quickFix&&arrestV006Enabled()});
 const separateArms=quickFix?createArrestClearance(T,rig,hands.map(({arm})=>arm)):null;
 const avoidBody=createBodyGuard(T,rig,rig.getObjectByName('Sculpted seamless head and body'));
 // The preview has different proportions. Preserve native offsets and bone lengths.
 function apply(seconds,transition=0){
  const index=Math.min(frameCount-1,Math.max(0,seconds*fps)),frame=Math.floor(index),f=transition||index-frame,a=frame*stride,b=transition?0:Math.min(frame+1,frameCount-1)*stride;
  const cueTime=transition>=.5?0:seconds;
  let k=0;
  const value=()=>{const n=k++;return (clip[a+n]+f*(clip[b+n]-clip[a+n]))/units;};
  const orient=out=>{out.set(clip[a+k],clip[a+k+1],clip[a+k+2],clip[a+k+3]).normalize();scratch.set(clip[b+k],clip[b+k+1],clip[b+k+2],clip[b+k+3]).normalize();out.slerp(scratch,f);k+=4;};
  // Keep the live world scale and heading. Root rotation and vertical dance displacement are relative to frame zero.
  v.set(value(),value(),value());rig.position.copy(rootP);rig.position.y+=v.y-clip[1]/units;
  orient(q);rig.quaternion.copy(rootQ).multiply(sourceRootQ).multiply(q);
  k+=6; // preview-only neck and facial expression channels
  for(const [i,item] of base.entries()){
   const {upper,lower,arm}=dimensions[i];
   v.set(value(),value(),value());item.p.group.position.copy(item.pos);
   const side=Math.sign(item.pos.x)||1,clamp=T.MathUtils.clamp;
   const x0=arm?.54:.245,y0=arm?.72:.39,z0=arm?.015:.035;
   const widthRatio=Math.abs(item.pos.x)/x0;
   const lengthRatio=(upper+lower)/(arm?.388:.325);
   item.p.group.position.x+=clamp((v.x-side*x0)*widthRatio,arm?-.045:-.035,arm?.085:.035);
   item.p.group.position.y+=clamp((v.y-y0)*lengthRatio,arm?-.055:-.035,arm?.075:.035);
   item.p.group.position.z+=clamp((v.z-z0)*lengthRatio,arm?-.055:-.05,arm?.12:.05);
   // Small dance-only shoulder clearance, symmetric on both sides.
   if(arm){item.p.group.position.x=side*clamp(Math.abs(item.p.group.position.x)+.012,Math.abs(item.pos.x)-.025,Math.abs(item.pos.x)+.035);item.p.group.position.y=clamp(item.p.group.position.y,item.pos.y-.035,item.pos.y+.035);item.p.group.position.z=clamp(item.p.group.position.z,item.pos.z-.025,item.pos.z+.045);}
   orient(item.p.group.quaternion);
   for(const bone of item.p.bones)orient(bone.quaternion);
   value();value(); // consume donor lengths without stretching native bones
   item.p.bones[1].position.copy(item.bones[1].p);
   item.p.bones[2].position.copy(item.bones[2].p);
   // Keep native arm and leg lengths for every frame.
  }
  separateArms?.();
  rig.updateMatrixWorld(true);
  for(const entry of hands){
   entry.hand.setUpperExtension(0);
   const amount=applyArrestHand(T,entry,cueTime,value(),orient,quickFix);
   if(quickFix&&arrest2PalmUpWeight(cueTime))turnArrest2PalmUp(T,entry.arm.bones[2],entry.arm.bones[1],new T.Vector3(0,0,1),cueTime);
   if(quickFix&&entry.side==='left'){
    easeArrest2LeftArmOut(T,...entry.arm.bones,new T.Vector3(1,0,0).applyQuaternion(rig.getWorldQuaternion(new T.Quaternion())),cueTime);
    rollArrest2LeftWrist(T,entry.arm.bones[2],entry.arm.bones[1],cueTime);
   }
   if(quickFix)avoidBody(entry.arm,entry.hand,entry.skin,amount,arrest2HandCue(cueTime,entry.side)?.pose==='threeFinger');
  }
  if(!transition)reviewV006(seconds);
  rig.updateMatrixWorld(true);
 }
 return {duration:frameCount/fps,apply,applyLoopTransition(progress){
  apply((frameCount-1)/fps,T.MathUtils.smoothstep(progress,0,1));
 },dispose(){
  for(const h of hands)h.hand.detach();
  for(const {p,pos,q,bones} of base){p.group.position.copy(pos);p.group.quaternion.copy(q);for(const x of bones){x.b.position.copy(x.p);x.b.quaternion.copy(x.q);}}
  rig.position.copy(rootP);rig.quaternion.copy(rootQ);rig.updateMatrixWorld(true);
 }};
}
