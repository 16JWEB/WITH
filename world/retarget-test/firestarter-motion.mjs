import {bindArticulatedSkeleton} from './articulated-dance-binding.mjs?v=retarget-421';
import {createCanonicalRetargetTimeline,canonicalPose,anatomicalBasis,solveAxisRotation,sampleCanonicalSupport} from './retarget-pose-core.mjs?v=retarget-421';
import {loadDanceMaster} from '../shared-dance-masters.mjs?v=neon-planted-389';
import {ensureDanceRigProfile,explicitDanceAxes} from './dance-rig-profiles.mjs?v=retarget-421';
import {createPmxBodyClearance} from '../pmx-body-clearance.mjs?v=3';
import {createPmxLimbClearance} from '../pmx-limb-clearance.mjs?v=3';
import {resolveDanceSkeleton} from './shared-dance-retarget.mjs?v=retarget-421';
import {FIRESTARTER_RELEASE,FIRESTARTER_TRACK} from '../dance-motion-catalog.mjs';
import {makeLimb} from '../rig-v3.js?v=3';
import {createDynamicHand,attachLiveUsagiHand} from '../arrest2-dynamic-hand.js?v=usagi-hand-rounded-v2';
import {createUsagiReferenceShell} from '../arrest2-reference-shell.js';
import {solveTwoLinkIK as aimArrest2Arm} from './retarget-pose-core.mjs?v=retarget-421';
import {repairFirestarterSource,firestarterRootTravel} from '../firestarter-source-repair.mjs?v=r2-admin1';

import {reduceFirestarterJitter} from '../firestarter-microjitter.mjs?v=2';
import {smoothFirestarterLateKick} from '../firestarter-late-kick.mjs?v=1';
import {firestarterTorsoPitch,firestarterUprightPitch} from '../firestarter-torso-level.mjs?v=upright-test1';
import {firestarterSoleContact,createStandingSoleSampler,createNeutralSoleDriver} from './firestarter-standing-soles.mjs?v=itsme-opening-434';

export const FIRESTARTER_AUDIO=FIRESTARTER_TRACK.audio;
export const FIRESTARTER_DURATION=FIRESTARTER_RELEASE.duration;
// Candidate selection follows the existing authenticated administrator iframe, never a query flag alone.
function adminR2Preview(){
    try{return typeof window!=='undefined'&&new URLSearchParams(window.location.search).get('admin')==='1'&&window.parent!==window&&window.parent.withWorldAccess?.(window)===true;}catch{return false;}
}
const rootDepth=clip=>Number.isFinite(clip.rootTravelDepth)?clip.rootTravelDepth:clip.adminR2===true ? .63 : .18;
let cached,cachedAdmin;
export function loadFirestarterMotion(){
    const adminR2=adminR2Preview();
    if(cached&&cachedAdmin!==adminR2)cached=null;
    cachedAdmin=adminR2;
    cached??=loadDanceMaster('firestarter').then(({clip,support:contact})=>{
        if(Math.abs(clip.count/clip.fps-FIRESTARTER_DURATION)>1/clip.fps)throw Error('FIRESTARTER release duration mismatch');
        return attachFirestarterSupport(clip,contact,{adminR2});
    }).catch(error=>{cached=null;throw error;});
    return cached;
}

export function attachFirestarterSupport(clip,buffer,{adminR2=false}={}){
    const header=new DataView(buffer);
    if(buffer.byteLength!==8+3*clip.count||header.getUint32(0)!==0x57465331||
        header.getUint32(4,true)!==clip.count)throw Error('Invalid FIRESTARTER support track');
    const supported={...clip,support:new Uint8Array(buffer,8),firestarterTorsoLevel:true,firestarterStandingSoles:true};
    if(!adminR2)return reduceFirestarterJitter(supported);
    const repaired=repairFirestarterSource(supported);
    if(repaired===supported)throw Error('FIRESTARTER R2 source fixture mismatch');
    return smoothFirestarterLateKick(reduceFirestarterJitter({...repaired,adminR2:true,firestarterStableSoleHistory:true,firestarterUprightTest:true}));
}

function envelope(T,clip,seconds){return sampleCanonicalSupport(T,clip,seconds);}

function contactCorrection(T,ground,footHeights,weights,bodyHeight){
    const strongest=Math.max(weights[0],weights[1]);
    const total=weights[0]+weights[1];
    const correction=total
        ?footHeights.reduce((n,height,i)=>n+(ground-height)*weights[i],0)/total*strongest
        :Math.max(0,ground-Math.min(...footHeights));
    const body=ground-bodyHeight;
    return T.MathUtils.lerp(correction,body,weights[2]);
}

function softenNeonWalkoffReach(T,upper,knee,foot,target,seconds){
    // Near full extension the regular IK hard clamp causes a visible knee snap.
    // Round this singular boundary only in B's observed walk-off window.
    const smooth=x=>{x=T.MathUtils.clamp(x,0,1);return x*x*x*(10+x*(-15+6*x));};
    const blend=smooth((seconds-22.44)/.13)*smooth((23.65-seconds)/.16);
    if(!blend)return;
    const h=upper.getWorldPosition(new T.Vector3()),k=knee.getWorldPosition(new T.Vector3()),f=foot.getWorldPosition(new T.Vector3());
    const upperLen=h.distanceTo(k),lowerLen=k.distanceTo(f),max=upperLen+lowerLen-1e-5,ray=target.clone().sub(h),distance=ray.length();
    const width=(upperLen+lowerLen)*.024,margin=max-distance;
    if(distance<1e-5||width<1e-5||Math.abs(margin)>=width)return;
    // C1 soft minimum, equal to the existing hard rule outside the band.
    const softMargin=(margin+width)**2/(4*width);
    const hardMargin=Math.max(0,margin);
    target.copy(h.addScaledVector(ray,(max-hardMargin-blend*(softMargin-hardMargin))/distance));
}
// Lock each support foot against its source contact onset. The root uses one
// stage distance; IK accommodates the resulting stride within native reach.
function stageSupportDelta(T,clip,sample,seconds,side,nativeScale){
    const anchors=clip.stageSupport??clip.support;
    if(!Number.isFinite(clip.stageTravelScale)||!anchors)return null;
    const frame=Math.min(clip.count-1,Math.floor(seconds*clip.fps));
    if(anchors[frame*3+side]<170)return null;
    let start=frame;
    while(start>0&&anchors[(start-1)*3+side]>=170&&!clip.cuts?.includes(start))start--;
    let end=frame;
    while(end+1<clip.count&&anchors[(end+1)*3+side]>=170&&!clip.cuts?.includes(end+1))end++;
    const fade=Math.min(T.MathUtils.smoothstep(seconds-start/clip.fps,0,.08),T.MathUtils.smoothstep((end+1)/clip.fps-seconds,0,.10));
    const now=canonicalPose(sample(seconds)),anchor=canonicalPose(sample(start/clip.fps));
    const root=now.pelvis.clone().sub(anchor.pelvis).multiplyScalar(clip.stageTravelScale);
    const joint=now.limbs[side].leg[2].clone().sub(now.pelvis)
        .sub(anchor.limbs[side].leg[2].clone().sub(anchor.pelvis)).multiplyScalar(nativeScale);
    const delta=root.add(joint);delta.y=0;
    const openingStrideRelease=clip.retargetReferenceFrame?T.MathUtils.smoothstep(seconds,260/clip.fps,284/clip.fps):1; return delta.multiplyScalar(fade*openingStrideRelease);
}
// Preserve the requested sole height when an authored stride is longer
// than the remaining reach. Contact may slide rather than lift the shoe.
function stageReachDrop(T,upper,knee,foot,target,support){
    const hip=upper.getWorldPosition(new T.Vector3()),mid=knee.getWorldPosition(new T.Vector3());
    const end=foot.getWorldPosition(new T.Vector3());
    const reach=hip.distanceTo(mid)+mid.distanceTo(end);
    const horizontal=Math.hypot(target.x-hip.x,target.z-hip.z);
    const vertical=Math.max(0,hip.y-target.y);
    const permitted=Math.sqrt(Math.max(0,(reach*.985)**2-horizontal**2));
    const need=Math.max(0,vertical-permitted);
    return Math.min(need,reach*.18)*T.MathUtils.smoothstep(support,.60,.90);
}
function fitPlantedStride(T,upper,knee,foot,target){
    const hip=upper.getWorldPosition(new T.Vector3());
    const bend=knee.getWorldPosition(new T.Vector3());
    const ankle=foot.getWorldPosition(new T.Vector3());
    const reach=hip.distanceTo(bend)+bend.distanceTo(ankle);
    const vertical=target.y-hip.y;
    const horizontal=target.clone().sub(hip).setY(0);
    const limit=Math.sqrt(Math.max(0,(reach-1e-5)**2-vertical**2));
    if(horizontal.length()>limit){
        horizontal.setLength(limit);
        target.x=hip.x+horizontal.x;
        target.z=hip.z+horizontal.z;
    }
    return target;
}
function plantFoot(T,upper,knee,foot,target,weight,pole=null){
    const orientation=foot.getWorldQuaternion(new T.Quaternion());
    aimArrest2Arm(T,upper,knee,foot,target,weight,pole);
    const parent=foot.parent.getWorldQuaternion(new T.Quaternion()).invert();
    foot.quaternion.copy(parent.multiply(orientation));
    foot.updateWorldMatrix(false,true);
}

function authoredLegReference(T,hipBone,kneeBone,ankleBone,facing,sign){
    const hip=hipBone.getWorldPosition(new T.Vector3()),knee=kneeBone.getWorldPosition(new T.Vector3()),ankle=ankleBone.getWorldPosition(new T.Vector3());
    const upper=knee.clone().sub(hip),lower=ankle.clone().sub(knee);
    const bend=Math.acos(T.MathUtils.clamp(upper.clone().normalize().dot(lower.clone().normalize()),-1,1));
    const axis=ankle.clone().sub(hip).normalize();
    const pole=upper.clone().addScaledVector(axis,-upper.dot(axis));
    const forward=new T.Vector3(sign*.09,0,1).applyQuaternion(facing);
    forward.addScaledVector(axis,-forward.dot(axis));
    if(forward.lengthSq()>1e-8)pole.lerp(forward.setLength(Math.max(.025,pole.length())),1-T.MathUtils.smoothstep(bend,.08,.27));
    return {a:upper.length(),b:lower.length(),bend,axis,pole};
}
function plantAuthoredFoot(T,hipBone,kneeBone,ankleBone,target,weight,r,phraseWeight=0,pole=null,swingRelief=0){
    if(!r||phraseWeight>.995)return plantFoot(T,hipBone,kneeBone,ankleBone,target,weight,pole);
    if(weight<.001||r.a<1e-5||r.b<1e-5)return;
    const hip=hipBone.getWorldPosition(new T.Vector3()),axis=target.clone().sub(hip),n=axis.length();
    if(n<1e-5)return;
    axis.multiplyScalar(1/n);
    const turn=axis.angleTo(r.axis);
    const range=T.MathUtils.lerp(.075,.20,T.MathUtils.smoothstep(r.bend,.16,.62));
    const limit=T.MathUtils.lerp(range+.15*swingRelief,Math.PI,phraseWeight);
    if(turn>limit)axis.lerp(r.axis,1-limit/turn).normalize();
    const extra=T.MathUtils.lerp(.09,.23,T.MathUtils.smoothstep(r.bend,.18,.70))+.36*swingRelief;
    const maxBend=Math.min(Math.PI-.01,r.bend+T.MathUtils.lerp(extra,1.1,phraseWeight));
    const minReach=Math.sqrt(Math.max(0,r.a*r.a+r.b*r.b+2*r.a*r.b*Math.cos(maxBend)));
    const reach=T.MathUtils.clamp(n,minReach,r.a+r.b-1e-5);
    const fitted=hip.clone().addScaledVector(axis,reach);
    const authoredPole=hip.clone().add(r.pole);
    const blendedPole=pole?authoredPole.lerp(pole,phraseWeight):authoredPole;
    return plantFoot(T,hipBone,kneeBone,ankleBone,fitted,weight,blendedPole);
}

const sides=[
    {side:'L',sign:1,arm:[5,7,62],leg:[9,11,13,15,17],digit:42,japanese:'左'},
    {side:'R',sign:-1,arm:[6,8,41],leg:[10,12,14,18,20],digit:21,japanese:'右'},
];
const digits=['Thumb','Index','Middle','Ring','Pinky'];

function sourceHeadBasis(T,clip,intent){
    if(!clip.headMarkersFromBvh)return frameBasis(T,intent.headUp,intent.headAcross);
    const p=intent.points,ears=mid(p[3],p[4]),eyes=mid(p[1],p[2]);
    const up=delta(ears,eyes).multiplyScalar(.075).addScaledVector(delta(ears,p[0]),-.062);
    return frameBasis(T,up,delta(p[1],p[2]));
}
function readFrame(T,clip){return createCanonicalRetargetTimeline(T,clip).samplePoints;}
const frameBasis=anatomicalBasis;
const delta=(a,b)=>b.clone().sub(a);
// Highest spine bone exclusive to the upper body: do not turn the pelvis,
// any leg parent, or the world root when straightening a humanoid.
function upperBodyPivot(chest,pelvis,legs){
    const excluded=new Set();
    for(let bone of [pelvis,...legs])for(;bone;bone=bone.parent)excluded.add(bone);
    let result=null;
    for(let bone=chest;bone?.isBone&&!excluded.has(bone);bone=bone.parent)result=bone;
    return result;
}
function uprightAngle(clip,seconds,up,axis,bodySupport){
    axis.y=0;
    if(axis.lengthSq()<1e-8)return 0;
    axis.normalize();
    return firestarterUprightPitch(clip,seconds,up.y,up.z*axis.x-up.x*axis.z,bodySupport);
}
const mid=(a,b)=>a.clone().lerp(b,.5);
const hip=p=>mid(p[9],p[10]);
const shoulders=p=>mid(p[5],p[6]);

function limbDriver(T,bone,child,axis){
    if(!bone||(!child&&!axis))return null;
    const anchor=bone.getWorldPosition(new T.Vector3());
    const local=axis??bone.worldToLocal(child.getWorldPosition(new T.Vector3())).normalize();
    if(local.lengthSq()<.5||!Number.isFinite(anchor.lengthSq()))return null;
    const rest=bone.quaternion.clone(),restAxis=local.clone().applyQuaternion(rest).normalize();
    const inverse=new T.Quaternion(),result=new T.Quaternion();
    return direction=>{
        if(direction.lengthSq()<1e-8)return;
        bone.parent.getWorldQuaternion(inverse).invert();
        direction.normalize().applyQuaternion(inverse);
        bone.quaternion.copy(solveAxisRotation(T,restAxis,direction,rest,result));
        bone.updateWorldMatrix(false,true);
    };
}

function basisDriver(T,bone,along,across){
    const rest=basisWithNode(T,bone,along,across);
    const inverse=new T.Quaternion();
    return desired=>{
        bone.parent.getWorldQuaternion(inverse).invert();
        bone.quaternion.copy(inverse.multiply(desired).multiply(rest));
        bone.updateWorldMatrix(false,true);
    };
}

function basisWithNode(T,bone,along,across){
    return frameBasis(T,along,across).invert().multiply(bone.getWorldQuaternion(new T.Quaternion()));
}

function handPoints(p,start){
    return digits.map((_,i)=>[3,2,1,0].map(j=>p[start+i*4+j]));
}

export function bindHumanoidFirestarter(T,rig,clip,floorRoot=rig,{groundHeightAt=null,rootTravel=true,clearance:enableClearance=true,mapping={},axes={}}={}){
    const {mapping:m,missing,malformed,compatible}=resolveDanceSkeleton(rig,mapping);
    if(!compatible)throw Error('공통 관절 매핑 오류: '+[...missing,...malformed].join(', '));
    rig.updateWorldMatrix(true,true);
    const position=bone=>bone.getWorldPosition(new T.Vector3());
    const floor=floorRoot.position.clone(),pelvisRest=m.pelvis.position.clone();
    const toe=sides.map(s=>m['toe'+s.side]??rig.getObjectByName(s.japanese+'足先EX'));
    const jointAxis=key=>Array.isArray(axes[key])?new T.Vector3().fromArray(axes[key]).normalize():undefined;
    const footForward=sides.reduce((sum,s,i)=>{
        if(!toe[i])return sum;
        return sum+delta(position(m['foot'+s.side]),position(toe[i]))
            .applyQuaternion(rig.getWorldQuaternion(new T.Quaternion()).invert()).z;
    },0);
    const calibratedForward=axes.forward;
    const yaw=Array.isArray(calibratedForward)?Math.atan2(calibratedForward[0],calibratedForward[2]):footForward<0?Math.PI:0;
    const axisCorrection=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),yaw);
    const baseFacing=rig.getWorldQuaternion(new T.Quaternion());
    // VRoid faces -Z in bind space. Calibrate the head in the same anatomical
    // frame used by the source sampler, or the face can turn halfway around.
    const headFacing=(calibratedForward||m.head?.name==='J_Bip_C_Head')?baseFacing.clone().multiply(axisCorrection):baseFacing;
    const torso=basisDriver(T,m.pelvis,delta(position(m.pelvis),position(m.chest)),
                           delta(position(m.thighR),position(m.thighL)));
    const chestDrive=basisDriver(T,m.chest,delta(position(m.pelvis),position(m.chest)),
                                delta(position(m.upperArmR),position(m.upperArmL)));
    const headDrive=m.head?basisDriver(T,m.head,new T.Vector3(0,1,0).applyQuaternion(headFacing),
                                      new T.Vector3(1,0,0).applyQuaternion(headFacing)):null;
    const restored=new Map();
    function remember(bone){
        if(bone&&!restored.has(bone))restored.set(bone,bone.quaternion.clone());
    }
    const upperPivot=clip.firestarterUprightTest===true?upperBodyPivot(m.chest,m.pelvis,[m.thighL,m.thighR]):null;
    const waistPivot=clip.plantedPhrase?upperBodyPivot(m.chest,m.pelvis,[m.thighL,m.thighR]):null;
    const waistDrive=waistPivot&&waistPivot!==m.chest?
        basisDriver(T,waistPivot,delta(position(waistPivot),mid(position(m.upperArmL),position(m.upperArmR))),delta(position(m.upperArmR),position(m.upperArmL))):null;
    [m.pelvis,m.chest,m.head,upperPivot,waistPivot,...sides.flatMap((s,i)=>[m['foot'+s.side],toe[i]])].forEach(remember);
    const feet=sides.map((s,i)=>{
        const side=s.side;
        const make=(first,second)=>{
            const a=m[first+side],b=m[second+side];remember(a);
            return limbDriver(T,a,b,jointAxis(first+side));
        };
        const ankle=m['foot'+side],wrist=m['hand'+side];
        const finger=(name,j)=>m[name+j+side];
        remember(wrist);
        const index=finger('Index',1),little=finger('Pinky',1),middle=finger('Middle',1);
        const palm=index&&little&&middle?basisDriver(T,wrist,delta(position(wrist),position(middle)),
                                                     delta(position(little),position(index))):null;
        const bones=digits.map(name=>[1,2,3].map(j=>finger(name,j)));
        const fingers=bones.map((chain,digit)=>chain.map((bone,i)=>{
            if(!bone)return null;
            remember(bone);
            const configured=jointAxis(digits[digit]+(i+1)+side);
            if(configured||chain[i+1])return limbDriver(T,bone,chain[i+1],configured);
            if(i===2&&chain[1]){
                const axis=delta(position(chain[1]),position(bone)).normalize()
                    .applyQuaternion(bone.getWorldQuaternion(new T.Quaternion()).invert());
                return limbDriver(T,bone,null,axis);
            }
            return null;
        }));
        return {s,ankle,toe:toe[i],hip:m['thigh'+side],knee:m['shin'+side],palm,fingers,upper:make('upperArm','lowerArm'),forearm:make('lowerArm','hand'),
            thigh:make('thigh','shin'),shin:make('shin','foot'),foot:limbDriver(T,ankle,toe[i],jointAxis('foot'+side))};
    });
    const soleHeight=(clip.firestarterStandingSoles||clip.standing)?createStandingSoleSampler(T,rig,feet,{syncAttachedBind:true,includeEdges:true,includeSoleSections:!!clip.plantedPhrase}):null;
    for(const [i,f] of feet.entries()){
        f.neutralSole=(clip.firestarterStandingSoles||clip.standing)?createNeutralSoleDriver(T,f.ankle,f.toe):null;
        f.restSole=soleHeight?.(i);
        f.restMarker=Math.min(position(f.ankle).y,f.toe?position(f.toe).y:Infinity);
    }
    const nativeSides=sides.map((s,index)=>({index,arm:[m['upperArm'+s.side],m['lowerArm'+s.side],m['hand'+s.side]],leg:[m['thigh'+s.side],m['shin'+s.side],m['foot'+s.side]],fingers:digits.map(name=>[1,2,3].map(j=>m[name+j+s.side]))}));
    const clearance=enableClearance?createPmxBodyClearance(T,rig,{sides:nativeSides,head:m.head,neck:m.neck,pelvis:m.pelvis,aimArm:aimArrest2Arm}):null;
    const limbClearance=enableClearance?createPmxLimbClearance(T,rig,{sides:nativeSides,aimArm:aimArrest2Arm,protectFinger:()=>true,allowLegCorrection:false}):null;
    const footHeight=items=>Math.min(...items.flatMap(f=>[position(f.ankle).y,f.toe?position(f.toe).y:Infinity]));
    const groundOffset=footHeight(feet)-(floorRoot.parent?.getWorldPosition(new T.Vector3()).y??0);
    const sample=readFrame(T,clip),first=sample(0),reference=clip.retargetReferenceFrame?readFrame(T,{...clip,count:1,positions:clip.retargetReferenceFrame})(0):first,origin=hip(clip.neonUneditedOpening?readFrame(T,{...clip,count:1,positions:clip.neonUneditedOpening})(0):reference);
    const length=feet.reduce((n,f)=>n+position(f.hip).distanceTo(position(f.knee))+position(f.knee).distanceTo(position(f.ankle)),0)/2;
    const sourceLength=sides.reduce((n,s)=>n+reference[s.leg[0]].distanceTo(reference[s.leg[1]])+
        reference[s.leg[1]].distanceTo(reference[s.leg[2]]),0)/2;
    const scale=length/Math.max(.2,sourceLength);
    const parentScale=floorRoot.parent?.getWorldScale(new T.Vector3()).y||1;
    const floorScale=floorRoot.getWorldScale(new T.Vector3()).y||1;
    const rootParentScale=m.pelvis.parent.getWorldScale(new T.Vector3()).y||floorScale;
    const rootFacing=new T.Quaternion(),working=new T.Quaternion(),groundOrigin=new T.Vector3();
    const levelAxis=new T.Vector3(), levelQ=new T.Quaternion();
    const uprightAxis=new T.Vector3(),uprightUp=new T.Vector3(),uprightOtherShoulder=new T.Vector3(),uprightHip=new T.Vector3(),upperLocal=new T.Quaternion(),upperParentInv=new T.Quaternion();
    const restore=()=>{
        floorRoot.position.copy(floor);m.pelvis.position.copy(pelvisRest);
        for(const [bone,rotation] of restored)bone.quaternion.copy(rotation);
        rig.updateWorldMatrix(true,true);
    };
    return {duration:clip.count/clip.fps,get soleEdgeStats(){return soleHeight?.edges?feet.map((_,i)=>soleHeight.edges(i)):null;},get clearanceStats(){return {body:clearance?.stats??null,limb:limbClearance?.stats??null};},apply(seconds){
        restore();
        // The world/formation may translate across sloped terrain between frames.
        const ground=groundOffset+(floorRoot.parent?.getWorldPosition(groundOrigin).y??0);
        rig.getWorldQuaternion(rootFacing);
        working.copy(rootFacing).multiply(axisCorrection);
        const vec=(a,b)=>delta(a,b).applyQuaternion(working);
        const intent=canonicalPose(sample(seconds)),p=intent.points,centre=intent.pelvis,shoulder=intent.chest;
        const upward=intent.up.clone().applyQuaternion(working);
        const ha=intent.hipAcross.clone().applyQuaternion(working),sa=intent.shoulderAcross.clone().applyQuaternion(working);
        const pitch=firestarterTorsoPitch(clip,seconds);
        if(pitch){
            levelQ.setFromAxisAngle(levelAxis.set(1,0,0).applyQuaternion(working),pitch);
            upward.applyQuaternion(levelQ);ha.applyQuaternion(levelQ);sa.applyQuaternion(levelQ);
        }
        const rootMove=delta(origin,centre).applyQuaternion(axisCorrection);
        const stageScale=clip.stageTravelScale??scale;
        rootMove.multiply(new T.Vector3(stageScale/rootParentScale,scale/rootParentScale,stageScale/rootParentScale));
        // Shared world travel is already collision-tested by the leader. Do not apply it a second time inside each PMX skeleton.
        if(!rootTravel){rootMove.x=0;rootMove.z=0;}
        m.pelvis.position.copy(pelvisRest).add(rootMove);
        const frame=seconds*clip.fps;
        const bandWeight=window=>{if(!window)return 0;const [lo,on,off,hi]=window;return Math.min(T.MathUtils.smootherstep(frame,lo,on),1-T.MathUtils.smootherstep(frame,off,hi));};
        const phraseWeight=bandWeight(clip.plantedPhrase);
        const contactPhraseWeight=Math.max(phraseWeight,bandWeight(clip.endPlantedPhrase));
        const openWeight=clip.openingStance?1-T.MathUtils.smootherstep(frame,...clip.openingStance):0;
        // Keep the hip frame upright while the chest flexes independently.
        const pelvisUp=upward.clone().lerp(new T.Vector3(0,1,0).applyQuaternion(working),phraseWeight);
        torso(frameBasis(T,pelvisUp,ha));
        if(waistDrive&&phraseWeight>0){
            const local=upward.clone().applyQuaternion(working.clone().invert());
            const pitch0=Math.atan2(local.z,local.y);
            const accent=bandWeight([429,443,458,469]);
            const pitch1=Math.max(pitch0,T.MathUtils.degToRad(16)*accent);
            const bendLocal=upward.clone().applyAxisAngle(new T.Vector3(1,0,0).applyQuaternion(working),(pitch1-pitch0)*phraseWeight);
            waistDrive(frameBasis(T,pelvisUp.clone().lerp(bendLocal,phraseWeight),sa));
            chestDrive(frameBasis(T,bendLocal,sa));
        }else chestDrive(frameBasis(T,upward,sa));
        const support=envelope(T,clip,seconds),soleWeight=[0,0];
        let straighten=0;
        if(upperPivot){
            // Evaluate the rig's actual chest axis: a PMX rest pose can add pitch
            // that is absent in the source markers.
            m.upperArmL.getWorldPosition(uprightUp).lerp(m.upperArmR.getWorldPosition(uprightOtherShoulder),.5)
                .sub(m.pelvis.getWorldPosition(uprightHip));
            m.thighL.getWorldPosition(uprightAxis).sub(m.thighR.getWorldPosition(uprightHip));
            straighten=uprightAngle(clip,seconds,uprightUp,uprightAxis,support[2]);
        }
        if(straighten){
            upperPivot.parent.getWorldQuaternion(upperParentInv).invert();
            upperLocal.setFromAxisAngle(uprightAxis.applyQuaternion(upperParentInv),straighten);
            upperPivot.quaternion.premultiply(upperLocal);
            upperPivot.updateWorldMatrix(false,true);
        }
        if(headDrive)headDrive(sourceHeadBasis(T,clip,intent).premultiply(working));
        for(const [i,f] of feet.entries()){
            const [a,b,c]=f.s.arm,[h,k,n,t,heel]=f.s.leg;
            const target=intent.limbs[i],world=v=>v.clone().applyQuaternion(working);
            f.upper?.(world(target.upperArm));f.forearm?.(world(target.forearm));
            f.thigh?.(world(target.thigh));f.shin?.(world(target.shin));
            f.foot?.(world(target.foot));
            if(f.neutralSole){
                // Marker 17/20 is the heel, unlike the ankle-to-toe ray
                // (which is steep even when an ordinary shoe is planted).
                const sole=vec(p[heel],p[t]),pitch=Math.atan2(sole.y,Math.hypot(sole.x,sole.z));
                const fit=clip.standing?
                    {weight:clip.standing[Math.min(clip.count-1,Math.max(0,Math.round(seconds*clip.fps)))*2+i],pitch:0}:
                    firestarterSoleContact(clip,seconds,support,i,pitch);
                const soleLevel=contactPhraseWeight;
                const fitWeight=Math.max(fit.weight,soleLevel);
                f.neutralSole(vec(p[n],p[t]),fit.pitch*(1-soleLevel),fitWeight);
                soleWeight[i]=fitWeight;
            }
            f.palm?.(frameBasis(T,world(target.palmUp),world(target.palmAcross)));
            for(let digit=0;digit<digits.length;digit++)for(let j=0;j<3;j++)f.fingers[digit][j]?.(world(target.fingerDirections[digit][j]));
        }
        // The old ankle/toe Y proxy may intersect the floor while the boot
        // mesh floats. Use actual sole deltas from the same neutral baseline
        // only while this side qualifies as a supported, ordinary stance.
        rig.updateWorldMatrix(true,true);
        function lowest(f,i){
            const marker=footHeight([f]);
            if(!soleHeight||soleWeight[i]<=0||!Number.isFinite(f.restSole))return marker;
            const actual=soleHeight(i);
            return Number.isFinite(actual)?T.MathUtils.lerp(marker,actual+f.restMarker-f.restSole,soleWeight[i]):marker;
        }
        const authoredLift=clip.standing?Math.min(...[15,16,17,18,19,20].map(j=>p[j].y)):0;
        // Both source soles clear the floor and neither claims support:
        // preserve clearance per ankle, rather than moving the pelvis.
        const airClearance=authoredLift*.65*T.MathUtils.smoothstep(authoredLift,.02,.07)*
            (1-T.MathUtils.smoothstep(Math.max(support[0],support[1]),.05,.25));
        // When the newly held opening pose releases, a nearly straight knee has
        // no reliable instantaneous bend plane. Keep the source-facing plane
        // continuous, then release to the usual IK rather than popping sideways.
        const openingKneeWeight=clip.retargetReferenceFrame?
            1-T.MathUtils.smoothstep(seconds,250/clip.fps,284/clip.fps):0;
        function openingKneePole(f,target){
            if(!openingKneeWeight)return null;
            const h=position(f.hip),k=position(f.knee);
            const axis=target.clone().sub(h).normalize();
            const flat=v=>v.addScaledVector(axis,-v.dot(axis));
            const travel=flat(new T.Vector3(f.s.sign*.17,0,1).applyQuaternion(working));
            const bend=flat(k.clone().sub(h));
            const size=Math.max(.04,bend.length());
            if(travel.lengthSq()<1e-5)return null;
            return h.clone().add(bend.lerp(travel.setLength(size),openingKneeWeight));
        }
        // Its Me V2: start each solve from the authored hip/knee/ankle.
        // Let go of unreachable targets rather than trading a straight leg
        // for sideways flexion. Constraints are frame-local, so seeks match playback.
        const legReference=clip.preserveAuthoredKnees
            ?feet.map(f=>authoredLegReference(T,f.hip,f.knee,f.ankle,working,f.s.sign)):null;
        function plantItsMeFoot(i,target,weight,pole=null,swingRelief=0){
            const f=feet[i];
            return plantAuthoredFoot(T,f.hip,f.knee,f.ankle,target,weight,legReference?.[i],contactPhraseWeight,pole,swingRelief);
        }
        const heights=feet.map(lowest);
        const bodyHeight=Math.min(position(m.pelvis).y,position(m.chest).y)-length*.14;
        const shift=contactCorrection(T,ground,heights,support,bodyHeight);
        if(!clip.standing)floorRoot.position.y+=shift/parentScale;
        else {
            // Let the authored pelvis carry the style and timing. Leave knee
            // reach for stance without following frame-by-frame shoe height.
            const sourceClearance=authoredLift;
            const bendRoom=length*.10*(1-T.MathUtils.smoothstep(sourceClearance,.005,.065))*(1-Math.max(openWeight,phraseWeight));
            if(!legReference)floorRoot.position.y-=bendRoom/parentScale;
        }
        rig.updateWorldMatrix(true,true);
        if(!clip.standing&&Number.isFinite(clip.stageTravelScale)&&support[2]<.05){
            let drop=0;
            for(const [i,f] of feet.entries()){
                if(support[i]<.60)continue;
                const stride=stageSupportDelta(T,clip,sample,seconds,i,scale);
                if(!stride)continue;
                const tip=position(f.ankle);tip.y+=ground-lowest(f,i);tip.sub(stride.applyQuaternion(working));
                drop=Math.max(drop,stageReachDrop(T,f.hip,f.knee,f.ankle,tip,support[i]));
            }
            floorRoot.position.y-=drop/parentScale;
            rig.updateWorldMatrix(true,true);
        }
        for(let i=0;i<feet.length;i++){
            const f=feet[i],strength=support[i];
            if(strength<.05)continue;
            const tip=position(f.ankle);
            tip.y+=ground-lowest(f,i);
            const stride=stageSupportDelta(T,clip,sample,seconds,i,scale);
            if(stride){tip.sub(stride.applyQuaternion(working));fitPlantedStride(T,f.hip,f.knee,f.ankle,tip);}
            if(clip.softWalkoffReach&&!stride)softenNeonWalkoffReach(T,f.hip,f.knee,f.ankle,tip,seconds);
            plantItsMeFoot(i,tip,strength,openingKneePole(f,tip));
        }
        rig.updateWorldMatrix(true,true);
        if(soleHeight&&support[2]<1){
            // Resolve the two shoes together. Lifting the entire rig for the
            // lower shoe alone can leave the supporting leg hanging in air.
            const neutral=Math.min(...feet.map(f=>f.restSole))-groundOffset;
            const gaps=feet.map((f,i)=>{
                const at=position(f.ankle),surface=groundHeightAt?.(at.x,at.z);
                return soleHeight(i)-(Number.isFinite(surface)?surface:ground+neutral);
            });
            if(gaps.every(Number.isFinite)){
                // Ignore support labels on high kicks. Keep the knee plane and
                // the source shoe orientation as the legs absorb the height delta.
                const weights=gaps.map((gap,i)=>support[i]*(1-support[2])*
                    (1-T.MathUtils.smoothstep(Math.abs(gap)/length,.09,.20)));
                const drop=clip.standing?0:Math.max(0,...gaps.map((g,i)=>g*weights[i]));
                floorRoot.position.y-=drop/parentScale;
                rig.updateWorldMatrix(true,true);
                for(const [i,f] of feet.entries()){
                    const diff=drop+airClearance-gaps[i];
                    const stance=T.MathUtils.smoothstep(support[i],.12,.72);
                    const amount=clip.standing
                        ?(legReference&&!(clip.authoredJumpWindow&&frame>=clip.authoredJumpWindow[0]&&frame<=clip.authoredJumpWindow[1])
                           ?T.MathUtils.lerp(stance,1,1-T.MathUtils.smoothstep(gaps[i]-airClearance,-.018,.018))*(1-support[2])
                           :(gaps[i]<airClearance?1-support[2]:stance*(1-support[2])))
                        :diff>0?Math.max(...weights):weights[i];
                    const contact=legReference&&diff<0
                        ?amount*T.MathUtils.smoothstep(support[i],.25,.72)
                        :amount;
                    if(contact<.001||Math.abs(diff)<length*1e-5)continue;
                    const tip=position(f.ankle);
                    tip.y+=diff;
                    plantItsMeFoot(i,tip,contact,openingKneePole(f,tip));
                }
                rig.updateWorldMatrix(true,true);
            }
        }
        if((clip.plantedPhrase||clip.endPlantedPhrase||clip.sidePlant)&&soleHeight){
            const f0=seconds*clip.fps;
            const lockWeight=window=>{if(!window)return 0;const [lo,on,off,hi]=window;return Math.min(T.MathUtils.smootherstep(f0,lo,on),1-T.MathUtils.smootherstep(f0,off,hi));};
            const sharedW=Math.max(lockWeight(clip.plantedPhrase),lockWeight(clip.endPlantedPhrase));
            if(sharedW>0||clip.sidePlant){
                const markers=sample(seconds);
                if(sharedW>0){
                    // Solve pelvis height from planted soles and near-extended native legs,
                    // rather than continuously lowering the body to create bend room.
                    const pelvis=position(m.pelvis);
                    let lift=Infinity;
                    for(const [i,f] of feet.entries()){
                        const hip=position(f.hip),knee=position(f.knee),ankle=position(f.ankle);
                        const relative=markers[f.s.leg[2]].clone().sub(centre).applyQuaternion(working).multiplyScalar(scale);
                        const x=pelvis.x+relative.x,z=pelvis.z+relative.z;
                        const floor=groundHeightAt?.(x,z),sole=soleHeight(i);
                        if(!Number.isFinite(sole))continue;
                        const y=ankle.y+(Number.isFinite(floor)?floor:ground)-sole;
                        const L=hip.distanceTo(knee),S=knee.distanceTo(ankle);
                        const [a,b,c]=f.s.leg;
                        const up=markers[b].clone().sub(markers[a]).normalize(),down=markers[c].clone().sub(markers[b]).normalize();
                        const source=Math.acos(T.MathUtils.clamp(up.dot(down),-1,1));
                        const degrees=8+T.MathUtils.clamp((T.MathUtils.radToDeg(source)-26)*.26,0,9);
                        const bend=T.MathUtils.degToRad(degrees);
                        const leg=L*L+S*S+2*L*S*Math.cos(bend);
                        const dy=Math.sqrt(Math.max(0,leg-(hip.x-x)**2-(hip.z-z)**2));
                        lift=Math.min(lift,y+dy-hip.y);
                    }
                    if(Number.isFinite(lift)){
                        floorRoot.position.y+=T.MathUtils.clamp(lift,-.14,.32)*sharedW/parentScale;
                        rig.updateWorldMatrix(true,true);
                    }
                }
                const h=position(m.pelvis);
                if(sharedW>0&&soleHeight.edges)for(const [i,f] of feet.entries()){
                    if(!f.neutralSole)continue;
                    const yaw=vec(markers[f.s.leg[2]],markers[f.s.leg[3]]);
                    let pitch=0;
                    for(let j=0;j<5;j++){
                        const edge=soleHeight.edges(i);
                        if(!Number.isFinite(edge.heel+edge.toe)||edge.span<.03)break;
                        const gap=edge.toe-edge.heel;
                        if(Math.abs(gap)<.00035)break;
                        pitch=T.MathUtils.clamp(pitch-Math.atan2(gap,edge.span)*.75,-.53,.53);
                        f.neutralSole(yaw,pitch,sharedW);
                    }
                }
                for(const [i,f] of feet.entries()){
                    const w=Math.max(sharedW,lockWeight(clip.sidePlant?.[i]));if(w<=0)continue;
                    const ankle=position(f.ankle);
                    const datum=markers[f.s.leg[2]].clone().sub(centre).applyQuaternion(working).multiplyScalar(scale);
                    const x=h.x+datum.x,z=h.z+datum.z;
                    const surface=groundHeightAt?.(x,z);
                    const measured=soleHeight(i);
                    if(!Number.isFinite(measured))continue;
                    const y=ankle.y+(Number.isFinite(surface)?surface:ground)-measured;
                    const target=new T.Vector3(x,y,z);
                    const kneePole=position(f.hip).add(new T.Vector3(0,0,.48).applyQuaternion(working));
                    plantItsMeFoot(i,target,w,kneePole);
                }
                rig.updateWorldMatrix(true,true);
            }
        }
        const shoulderWidth=position(m.upperArmL).distanceTo(position(m.upperArmR));
        clearance?.apply(seconds,{protectSide:side=>support[2]>.05||position(side.arm[2]).y<=ground+shoulderWidth*.8});
        // The outside dancers rise before crossing; the centre keeps the knee accent.
        // Lift the hip only to what the planted leg can reach and keep shoe positions.
        const crossWeight=bandWeight(clip.beforeCrossUpright);
        if(crossWeight>0&&soleHeight){
            const anchors=feet.map((f,i)=>{
                const ankle=position(f.ankle),m0=soleHeight(i),g=groundHeightAt?.(ankle.x,ankle.z);
                return {ankle,gap:m0-(Number.isFinite(g)?g:ground),w:support[i]};
            });
            const weights=anchors.map(a=>T.MathUtils.smoothstep(a.w,.12,.58)*(1-T.MathUtils.smoothstep(Math.abs(a.gap),.016,.067)));
            const locked=anchors.map((_,i)=>weights[i]>.001?i:-1).filter(i=>i>=0);
            let lift=Infinity;
            for(const i of locked){
                const f=feet[i],h=position(f.hip),target=anchors[i].ankle;
                const L=h.distanceTo(position(f.knee)),S=position(f.knee).distanceTo(target);
                const dx=h.x-target.x,dz=h.z-target.z,c=Math.cos(T.MathUtils.degToRad(13));
                const cap=target.y+Math.sqrt(Math.max(0,L*L+S*S+2*L*S*c-dx*dx-dz*dz))-h.y;
                lift=Math.min(lift,T.MathUtils.lerp(.075,cap,weights[i]));
            }
            if(locked.length&&lift>.001){
                floorRoot.position.y+=Math.min(.075,lift)*crossWeight*Math.max(...weights)/parentScale;
                rig.updateWorldMatrix(true,true);
                for(const i of locked){
                    const f=feet[i];
                    plantItsMeFoot(i,anchors[i].ankle,weights[i]);
                }
                rig.updateWorldMatrix(true,true);
            }
        }
        // The third support byte means body-floor choreography, not flight.
        // A separately reviewed jump uses both lifted source soles and released foot locks.
        if(clip.authoredJumpWindow&&soleHeight&&frame>clip.authoredJumpWindow[0]&&frame<clip.authoredJumpWindow[1]){
            const active=bandWeight([3464,3470,3484,3490]);
            const release=1-T.MathUtils.smoothstep(Math.max(support[0],support[1]),.02,.25);
            const ref=Math.max(0,Math.min(.17,authoredLift*.85));
            if(active*release>0&&ref>.018){
                const gap=Math.min(...feet.map((f,i)=>{
                    const at=position(f.ankle),surface=groundHeightAt?.(at.x,at.z);
                    return soleHeight(i)-(Number.isFinite(surface)?surface:ground);
                }));
                if(Number.isFinite(gap)&&gap<ref){
                    floorRoot.position.y+=Math.min(.10,ref-gap)*active*release/parentScale;
                    rig.updateWorldMatrix(true,true);
                }
            }
        }

        if(legReference&&soleHeight&&support[2]<.10&&contactPhraseWeight<.995){
            // Move the carrier toward the weight-bearing sole, not toward
            // an unloaded foot that happens to be lower in the target rig.
            const sampleSole=(f,i)=>{
                const at=position(f.ankle),surface=groundHeightAt?.(at.x,at.z);
                return soleHeight(i)-(Number.isFinite(surface)?surface:ground);
            };
            const confidence=feet.map((f,i)=>{
                const j=15+i*3;
                const source=Math.min(p[j].y,p[j+1].y,p[j+2].y);
                return T.MathUtils.smoothstep(support[i],.36,.84)*
                    (1-T.MathUtils.smoothstep(source,.018,.049));
            });
            const strength=Math.max(...confidence)*(1-contactPhraseWeight);
            const sum=confidence[0]+confidence[1];
            const gaps=feet.map(sampleSole);
            if(strength>.001&&sum>.001&&gaps.every(Number.isFinite)){
                const weighted=(gaps[0]*confidence[0]+gaps[1]*confidence[1])/sum;
                const shift=T.MathUtils.clamp(weighted,0,.115)*strength;
                if(shift>.001){
                    floorRoot.position.y-=shift/parentScale;
                    rig.updateWorldMatrix(true,true);
                    for(const [i,f] of feet.entries()){
                        const gap=sampleSole(f,i);
                        if(!Number.isFinite(gap)||gap>=-.002)continue;
                        const ease=T.MathUtils.smoothstep(-gap,.002,.040);
                        // Clear the swing foot along its authored bend plane
                        // without giving it weight or pinning it horizontally.
                        const relief=(1-confidence[i])*ease;
                        const target=position(f.ankle);target.y-=gap;
                        plantItsMeFoot(i,target,ease,null,relief);
                    }
                    rig.updateWorldMatrix(true,true);
                }
            }
        }

        limbClearance?.apply(seconds);
        rig.updateWorldMatrix(true,true);rig.skeleton?.update();
    },dispose(){clearance?.reset();restore();}};
}

export function createUsagiFirestarter(T,clip){
    const group=new T.Group();
    group.name='FIRESTARTER';
    const material=new T.MeshStandardMaterial({color:0xffeab5,roughness:.8});
    const shell=createUsagiReferenceShell(T,group);
    shell.shell.scale.setScalar(.65);
    const parts=sides.map(s=>{
        const arm=makeLimb(T,material,{side:s.sign,kind:'arm'}),leg=makeLimb(T,material,{side:s.sign,kind:'leg'});
        group.add(arm.group,leg.group);
        arm.group.position.set(s.sign*.255,.475,.251);
        arm.group.scale.setScalar(.77);
        leg.group.position.set(s.sign*.165,.235,.035);
        const hand=createDynamicHand(T,arm,s.sign,{continuous:true});
        const drivers=[arm,leg].map(part=>[
            limbDriver(T,part.bones[0],part.bones[1]),limbDriver(T,part.bones[1],part.bones[2]),
            limbDriver(T,part.bones[2],null,new T.Vector3(0,-1,0)),
        ]);
        return {s,arm,leg,hand,drivers,sourceGeometry:arm.skin.geometry};
    });
    const sample=readFrame(T,clip),origin=hip(sample(0));
    const facing=new T.Quaternion();
    return {group,duration:clip.count/clip.fps,apply(seconds){
        const p=sample(seconds),centre=hip(p);
        group.quaternion.identity();
        group.position.copy(delta(origin,centre).multiply(new T.Vector3(.63,.42,rootDepth(clip))));
        const lens=frameBasis(T,delta(centre,shoulders(p)),delta(p[10],p[9]));
        group.quaternion.slerp(lens,.78);
        group.parent?.getWorldQuaternion(facing)??facing.identity();
        group.updateMatrixWorld(true);
        for(const {s,arm,hand,drivers} of parts){
            const [a,b,c]=s.arm,[h,k,n,t]=s.leg;
            const handSource=handPoints(p,s.digit);
            const aim=(track,i,j)=>track?.(delta(i,j).applyQuaternion(facing));
            aim(drivers[0][0],p[a],p[b]);aim(drivers[0][1],p[b],p[c]);
            aim(drivers[0][2],p[c],handSource[2][0]);
            aim(drivers[1][0],p[h],p[k]);aim(drivers[1][1],p[k],p[n]);
            aim(drivers[1][2],p[n],p[t]);
            const across=delta(handSource[4][0],handSource[1][0]).normalize();
            const along=delta(p[c],handSource[2][0]).normalize();
            const rot=frameBasis(T,along,across).invert();
            const down=new T.Vector3(0,-1,0);
            const quats=handSource.flatMap(chain=>{
                let previous=new T.Quaternion();
                return chain.slice(1).map((joint,j)=>{
                    const local=delta(chain[j],joint).normalize().applyQuaternion(rot);
                    local.set(local.x*s.sign,-local.y,local.z);
                    const desired=new T.Quaternion().setFromUnitVectors(down,local);
                    const result=previous.clone().invert().multiply(desired);
                    previous=desired;
                    return result.toArray();
                });
            });
            hand.applyJointQuaternions(.94,quats);
        }
        group.updateMatrixWorld(true);
        const base=group.parent?.getWorldPosition(new T.Vector3()).y??0;
        const parentScale=group.parent?.getWorldScale(new T.Vector3()).y??1;
        const support=envelope(T,clip,seconds);
        const heights=parts.map(p=>p.leg.minY());
        const body=support[2]>.001?new T.Box3().setFromObject(shell.shell,true).min.y:base;
        group.position.y+=contactCorrection(T,base,heights,support,body)/parentScale;
        group.updateMatrixWorld(true);
        for(let i=0;i<parts.length;i++){
            if(support[i]<.05)continue;
            const leg=parts[i].leg,tip=leg.bones[2].getWorldPosition(new T.Vector3());
            tip.y+=base-leg.minY();
            plantFoot(T,...leg.bones,tip,support[i]);
        }
        group.updateMatrixWorld(true);
    },dispose(){
        shell.dispose();
        for(const {arm,leg,hand,sourceGeometry} of parts){
            arm.skin.skeleton.dispose();leg.skin.skeleton.dispose();
            sourceGeometry.dispose();hand.geometry.dispose();leg.skin.geometry.dispose();
        }
        material.dispose();group.removeFromParent();
    }};
}

// Bind the actual equipped Usagi; never swap to a generated preview shell.
// World and shop use exactly the same point sampler, hands and contact track.
export function bindLiveUsagiFirestarter(T,rig,limbs,clip,{heightAt=null,moveRoot=null,body=null,rootTravel=true,deferSurface=false}={}){
 if(limbs?.length!==2)throw Error('Live Usagi limbs missing');
 rig.updateWorldMatrix(true,true);
 const rootP=rig.position.clone(),rootQ=rig.quaternion.clone(),V=()=>new T.Vector3(),Q=()=>new T.Quaternion();
 const parent=rig.parent,baseFloor=parent?.getWorldPosition(V()).y??0;
 const sample=readFrame(T,clip),first=sample(0),ref=clip.retargetReferenceFrame?readFrame(T,{...clip,count:1,positions:clip.retargetReferenceFrame})(0):first,origin=hip(ref);
 const oldOpening=clip.neonUneditedOpening?readFrame(T,{...clip,count:1,positions:clip.neonUneditedOpening})(0):null;
 const initialAcross=delta(ref[10],ref[9]);initialAcross.y=0;
 const baseBasis=frameBasis(T,V().set(0,1,0),initialAcross).invert();
 const oldBasis=oldOpening?frameBasis(T,V().set(0,1,0),delta(oldOpening[10],oldOpening[9]).setY(0)).invert():null;
 const activeBasis=Q();
 const facing=Q(),travel=V(),levelQ=Q(),levelInverse=Q(),levelAxis=V().set(1,0,0),motion={speed:0,turn:0,yaw:0,vy:0,floor:0,air:false,landing:false,recovering:false,reset:true};
 const nodes=limbs.flatMap(l=>[l.arm,l.leg]).flatMap(p=>[p.group,...p.bones]).map(n=>({n,p:n.position.clone(),q:n.quaternion.clone()}));
 const uprightUp=V(),uprightAxis=V(),uprightDelta=Q(),preserveLegs=Q(),originalRelative=Q();
 const parts=sides.map(s=>{
  const l=limbs.find(l=>l.side===s.sign);if(!l)throw Error('Usagi handedness missing');
  const arm=l.arm,leg=l.leg,hand=attachLiveUsagiHand(T,arm,s.sign);
  const drivers=[arm,leg].map(part=>[
   limbDriver(T,part.bones[0],part.bones[1]),
   limbDriver(T,part.bones[1],part.bones[2]),
   limbDriver(T,part.bones[2],null,V().set(0,-1,0))
  ]);
  // Use the same two measured palm axes as a skinned hand. A single aim
  // direction leaves wrist roll unconstrained at a forearm reversal.
  const wrist=arm.bones[2],base=name=>hand.digits.find(d=>d.name===name)?.bones[0]?.getWorldPosition(V());
  const index=base('index'),little=base('pinky'),middle=base('middle');
  const palm=index&&little&&middle?basisDriver(T,wrist,delta(wrist.getWorldPosition(V()),middle),delta(little,index)):null;
  return {s,arm,leg,hand,drivers,palm};
 });
 const skeleton=bindArticulatedSkeleton(T,rig,parts,body??rig.getObjectByName('Sculpted seamless head and body'));
 const legLength=parts.reduce((sum,{leg})=>{
  const [a,b,c]=leg.bones.map(bone=>bone.getWorldPosition(V()));
  return sum+a.distanceTo(b)+b.distanceTo(c);
 },0)/2;
 const sourceLength=canonicalPose(ref).limbs.reduce((sum,l)=>sum+l.thigh.length()+l.shin.length(),0)/2;
 const verticalScale=legLength/Math.max(1e-5,sourceLength*Math.abs(parent?.getWorldScale(V()).y??1));
 function restorePose(){skeleton.reset();rig.position.copy(rootP);rig.quaternion.copy(rootQ);for(const {n,p,q} of nodes){n.position.copy(p);n.quaternion.copy(q);}rig.updateMatrixWorld(true);}
 function minFoot(part){
  const skin=part.leg.skin,g=skin.geometry.attributes.position,p=V();skin.updateMatrixWorld(true);
  let low=Infinity;
  for(let i=0;i<g.count;i+=5){skin.getVertexPosition(i,p);p.applyMatrix4(skin.matrixWorld);low=Math.min(low,p.y-(heightAt?heightAt(p.x,p.z):baseFloor));}
  return low;
 }
 function bodyHeight(){
  // A seek must sample this frame’s deformed shell, even when the final sync is deferred.
  skeleton.updateSkin();
  const mesh=body??rig.getObjectByName('Sculpted seamless head and body');
  if(!mesh?.geometry)return Math.min(...parts.map(minFoot));
  const g=mesh.geometry.attributes.position,p=V();if(!g?.count)return Math.min(...parts.map(minFoot));let y=Infinity;
  const stride=Math.max(1,Math.floor(g.count/1400));
  for(let i=0;i<g.count;i+=stride){mesh.getVertexPosition(i,p);p.applyMatrix4(mesh.matrixWorld);y=Math.min(y,p.y-(heightAt?heightAt(p.x,p.z):baseFloor));}
  return y;
 }
 let lastTime=0,disposed=false;
 return {duration:Number.isFinite(clip.rootTravelDepth)?clip.count/clip.fps:FIRESTARTER_DURATION,motion,syncSurface:skeleton.sync,apply(seconds){
  if(disposed)return;restorePose();
  const intent=canonicalPose(sample(seconds)),p=intent.points,centre=intent.pelvis,d=delta(oldOpening?hip(oldOpening):origin,centre);
  const stageScale=clip.stageTravelScale/Math.max(.0001,Math.abs(parent?.getWorldScale(V()).y??1));
  const [travelX,travelZ]=Number.isFinite(stageScale)?[d.x*stageScale,d.z*stageScale]:clip.adminR2===true?firestarterRootTravel(d.x,d.z):[d.x*.63,d.z*rootDepth(clip)];
  const desired=V().set(travelX,0,travelZ);
  if(moveRoot){if(seconds>=lastTime){const diff=desired.clone().sub(travel);moveRoot(diff.x,diff.z);}travel.copy(desired);}
  else if(rootTravel){rig.position.x+=desired.x;rig.position.z+=desired.z;}
  const support=envelope(T,clip,seconds);
  rig.position.y+=d.y*verticalScale;
  // Remove only the source heading. Pitch and roll are authored motion,
  // including when they are already present in the opening frame.
  const reference=oldBasis?activeBasis.copy(oldBasis).slerp(baseBasis,clip.neonSameOpeningWeight(seconds)):baseBasis;
  const relative=frameBasis(T,intent.up,intent.hipAcross).multiply(reference);
  const pitch=firestarterTorsoPitch(clip,seconds);
  if(pitch){levelQ.setFromAxisAngle(levelAxis,pitch);relative.premultiply(levelQ).multiply(levelInverse.copy(levelQ).invert());}
  const straighten=clip.firestarterUprightTest===true?uprightAngle(clip,seconds,
      uprightUp.set(0,1,0).applyQuaternion(relative),
      uprightAxis.set(1,0,0).applyQuaternion(relative),support[2]):0;
  if(straighten&&parts.every(part=>part.leg.group.parent===rig)){
   originalRelative.copy(relative);
   relative.premultiply(uprightDelta.setFromAxisAngle(uprightAxis,straighten));
   preserveLegs.copy(relative).invert().multiply(originalRelative);
   for(const {leg} of parts){
    leg.group.position.applyQuaternion(preserveLegs);
    leg.group.quaternion.premultiply(preserveLegs);
   }
  }
  rig.quaternion.copy(rootQ).multiply(relative);
  const shoulderFrame=frameBasis(T,intent.up,intent.shoulderAcross);
  const pelvisFrame=frameBasis(T,intent.up,intent.hipAcross);
  skeleton.spine.quaternion.copy(pelvisFrame).invert().multiply(shoulderFrame);
  const headDelta=shoulderFrame.clone().invert().multiply(sourceHeadBasis(T,clip,intent));
  skeleton.neck.quaternion.slerp(headDelta,.4);
  skeleton.head.quaternion.slerp(headDelta,.6);
  if(parent)parent.getWorldQuaternion(facing).multiply(rootQ);else facing.copy(rootQ);
  rig.updateMatrixWorld(true);
  for(const [i,{s,hand,drivers,palm}] of parts.entries()){
   const target=intent.limbs[i];
   const aim=(track,v)=>track?.(v.clone().applyQuaternion(facing));
   // For a short limb a crossed overhead reach ends inside the shell.
   // Route it around the silhouette, retaining link lengths and palm roll.
   const raise=target.arm[2].y-target.arm[0].y;
   const reach=target.upperArm.length()+target.forearm.length();
   const lift=clip.standing?T.MathUtils.smoothstep(raise/reach,.28,.62):0;
   if(lift>0){
    const side=s.sign;
    const out=V().set(side*.92,.40,.22).normalize();
    const high=V().set(side*.37,.86,.45).normalize();
    aim(drivers[0][0],target.upperArm.clone().normalize().lerp(out,lift));
    aim(drivers[0][1],target.forearm.clone().normalize().lerp(high,lift));
   }else{aim(drivers[0][0],target.upperArm);aim(drivers[0][1],target.forearm);}
   if(palm)palm(frameBasis(T,target.palmUp,target.palmAcross).premultiply(facing));
   else aim(drivers[0][2],target.palmUp);
   aim(drivers[1][0],target.thigh);aim(drivers[1][1],target.shin);aim(drivers[1][2],target.foot);
   // Rounded digits use the same source segments. Solve relative joint
   // flexion directly so a near-antiparallel tip never flips its twist axis.
   const palmInverse=frameBasis(T,target.palmUp,target.palmAcross).invert();
   const quats=target.fingerDirections.flatMap(chain=>chain.map((direction,j)=>{
     const previous=j?chain[j-1]:target.palmUp;
     if(direction.lengthSq()<1e-10||previous.lengthSq()<1e-10)return [0,0,0,1];
     const flex=Math.min(1.9,previous.angleTo(direction));
     const local=direction.clone().normalize().applyQuaternion(palmInverse);
     const spread=j===0?Math.asin(T.MathUtils.clamp(local.x*s.sign,-1,1)):0;
     const bend=Math.sqrt(Math.max(0,flex*flex-spread*spread));
     return Q().setFromEuler(new T.Euler(-bend,0,spread)).toArray();
   }));
   hand.applyJointQuaternions(.94,quats);
  }
  rig.updateMatrixWorld(true);
  const scale=Math.max(.0001,Math.abs(parent?.getWorldScale(V()).y??1));
  const heights=parts.map(minFoot),low=support[2]>.001?bodyHeight():0;
  const references=clip.preserveAuthoredKnees
      ?parts.map(({leg,s})=>authoredLegReference(T,...leg.bones,facing,s.sign)):null;
  const correction=contactCorrection(T,0,heights,support,low);
  if(Number.isFinite(correction))rig.position.y+=correction/scale;
  rig.updateMatrixWorld(true);
  if(!references&&Number.isFinite(clip.stageTravelScale)&&support[2]<.05){
   let drop=0;
   for(const [i,{leg}] of parts.entries()){
    if(support[i]<.60)continue;
    const stride=stageSupportDelta(T,clip,sample,seconds,i,legLength/sourceLength);
    if(!stride)continue;
    const tip=leg.bones[2].getWorldPosition(V()),offset=minFoot(parts[i]);
    if(!Number.isFinite(offset))continue;
    tip.y-=offset;tip.sub(stride.applyQuaternion(facing));
    drop=Math.max(drop,stageReachDrop(T,...leg.bones,tip,support[i]));
   }
   rig.position.y-=drop/scale;
   rig.updateMatrixWorld(true);
  }
  for(let i=0;i<parts.length;i++){
   const part=parts[i];if(support[i]<.05)continue;
   const tip=part.leg.bones[2].getWorldPosition(V()),offset=minFoot(part);
   if(Number.isFinite(offset)){tip.y-=offset;
    const stride=stageSupportDelta(T,clip,sample,seconds,i,legLength/sourceLength);
    if(stride){tip.sub(stride.applyQuaternion(facing));fitPlantedStride(T,...part.leg.bones,tip);}
    plantAuthoredFoot(T,...part.leg.bones,tip,support[i],references?.[i]);}
  }
  rig.updateMatrixWorld(true);
  if(!deferSurface)skeleton.sync();
  Object.assign(motion,{floor:support[2],air:Math.max(...support)<.05,reset:seconds===0});lastTime=seconds;
 },dispose(){if(disposed)return;disposed=true;skeleton.dispose();for(const {hand} of parts)hand.detach();restorePose();}};
}

// Same controller contract as the existing world dance; the UI and formation clock stay unchanged.
export function createFirestarterWorldController(T,{rig,limbs,clip,heightAt,moveRoot,body,canFloor,onFloorBlocked,isNative=()=>false}){
 let pose=null,active=false,time=0,checked=false;
 function stop(){const was=active;active=false;pose?.dispose();pose=null;return was;}
 return {get active(){return active;},get sampleTime(){return time;},get stopping(){return false;},get costumesUpdated(){return false;},get motion(){return pose?.motion??null;},
  start(){if(active)return false;time=0;checked=false;try{pose=bindSharedLandmarkPose(T,{characterId:'usagi',original:rig,limbs,clip,groundHeightAt:heightAt,moveRoot,body});active=true;pose.apply(0);return true;}catch(e){stop();console.warn('FIRESTARTER live binding unavailable',e);return false;}},
  stop,tick(dt,elapsed=dt,audioTime=null){if(!active)return false;time=Math.max(time,Number.isFinite(audioTime)?audioTime:time+Math.max(0,elapsed));if(time>=FIRESTARTER_DURATION){stop();return false;}
   const support=envelope(T,clip,time);if(!checked&&support[2]>.05){checked=true;if(canFloor&&!canFloor()){onFloorBlocked?.();stop();return false;}}
   pose.apply(time);return true;
  }};
}

// Profile-selected landmark solver used by every playback context.
export function bindSharedLandmarkPose(T,{characterId,original,limbs,clip,floorRoot=original.parent??original,groundHeightAt=null,rootTravel=true,moveRoot=null,body=null,deferSurface=false}){
 const profile=ensureDanceRigProfile(T,characterId,original,{limbs});
 if(profile.family==='compact')return bindLiveUsagiFirestarter(T,original,limbs,clip,{heightAt:groundHeightAt,moveRoot,body,rootTravel,deferSurface});
 return bindHumanoidFirestarter(T,original,clip,floorRoot,{groundHeightAt,rootTravel,clearance:profile.clearance.enabled!==false,mapping:profile.mapping,axes:explicitDanceAxes(profile)});
}
