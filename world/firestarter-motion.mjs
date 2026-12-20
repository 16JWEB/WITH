import {loadDanceMaster} from './shared-dance-masters.mjs?v=neon-planted-389';
import {requireDanceRigProfile} from './dance-rig-profiles.mjs';
import {createPmxBodyClearance} from './pmx-body-clearance.mjs?v=3';
import {createPmxLimbClearance} from './pmx-limb-clearance.mjs?v=3';
import {resolveDanceSkeleton} from './shared-dance-retarget.mjs?v=common-dance-369';
import {FIRESTARTER_RELEASE,FIRESTARTER_TRACK} from './dance-motion-catalog.mjs';
import {makeLimb} from './rig-v3.js?v=3';
import {createDynamicHand,attachLiveUsagiHand} from './arrest2-dynamic-hand.js?v=usagi-hand-lifecycle1-paw2';
import {createUsagiReferenceShell} from './arrest2-reference-shell.js';
import {aimArrest2Arm} from './arrest2-quick-fix.mjs';
import {repairFirestarterSource,firestarterRootTravel} from './firestarter-source-repair.mjs?v=r2-admin1';

import {reduceFirestarterJitter} from './firestarter-microjitter.mjs?v=2';
import {smoothFirestarterLateKick} from './firestarter-late-kick.mjs?v=1';
import {firestarterTorsoPitch,firestarterUprightPitch} from './firestarter-torso-level.mjs?v=upright-test1';
import {firestarterSoleContact,createStandingSoleSampler,createNeutralSoleDriver} from './firestarter-standing-soles.mjs?v=sole-history-test1';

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

function envelope(T,clip,seconds){
    if(!clip.support)return [0,0,0];
    const timeline=T.MathUtils.clamp(seconds*clip.fps,0,clip.count-1);
    const frame=Math.floor(timeline),end=Math.min(frame+1,clip.count-1);
    return [0,1,2].map(i=>T.MathUtils.lerp(clip.support[frame*3+i],clip.support[end*3+i],timeline-frame)/255);
}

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
function plantFoot(T,upper,knee,foot,target,weight){
    const orientation=foot.getWorldQuaternion(new T.Quaternion());
    aimArrest2Arm(T,upper,knee,foot,target,weight);
    const parent=foot.parent.getWorldQuaternion(new T.Quaternion()).invert();
    foot.quaternion.copy(parent.multiply(orientation));
    foot.updateWorldMatrix(false,true);
}

const sides=[
    {side:'L',sign:1,arm:[5,7,62],leg:[9,11,13,15,17],digit:42,japanese:'左'},
    {side:'R',sign:-1,arm:[6,8,41],leg:[10,12,14,18,20],digit:21,japanese:'右'},
];
const digits=['Thumb','Index','Middle','Ring','Pinky'];

const pointSamplers=new WeakMap();
function readFrame(T,clip){
    let byClip=pointSamplers.get(T);if(!byClip){byClip=new WeakMap();pointSamplers.set(T,byClip);}
    if(byClip.has(clip))return byClip.get(clip);
    const points=Array.from({length:70},()=>new T.Vector3());let previous=NaN;
    const sample=seconds=>{
        if(seconds===previous)return points;
        previous=seconds;
        const t=T.MathUtils.clamp(seconds*clip.fps,0,clip.count-1);
        const frame=Math.floor(t),u=t-frame,a=frame*210,b=(clip.cuts?.includes(frame+1)?frame:Math.min(frame+1,clip.count-1))*210;
        for(let i=0;i<points.length;i++){
            const offset=i*3;
            const at=j=>T.MathUtils.lerp(clip.positions[a+offset+j],clip.positions[b+offset+j],u)*.0001;
            points[i].set(at(0),at(1),at(2));
        }
        return points;
    };byClip.set(clip,sample);return sample;
}

function frameBasis(T,along,across){
    const y=along.clone().normalize(),z=across.clone().cross(y).normalize();
    if(z.lengthSq()<.5)return new T.Quaternion();
    const x=y.clone().cross(z);
    return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
}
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
        bone.quaternion.copy(result.setFromUnitVectors(restAxis,direction)).multiply(rest);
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

export function bindHumanoidFirestarter(T,rig,clip,floorRoot=rig,{rootTravel=true,clearance:enableClearance=true,mapping={},axes={}}={}){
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
    [m.pelvis,m.chest,m.head,upperPivot,...sides.flatMap((s,i)=>[m['foot'+s.side],toe[i]])].forEach(remember);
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
    const soleHeight=clip.firestarterStandingSoles?createStandingSoleSampler(T,rig,feet,{syncAttachedBind:clip.firestarterStableSoleHistory===true}):null;
    for(const [i,f] of feet.entries()){
        f.neutralSole=clip.firestarterStandingSoles?createNeutralSoleDriver(T,f.ankle,f.toe):null;
        f.restSole=soleHeight?.(i);
        f.restMarker=Math.min(position(f.ankle).y,f.toe?position(f.toe).y:Infinity);
    }
    const nativeSides=sides.map((s,index)=>({index,arm:[m['upperArm'+s.side],m['lowerArm'+s.side],m['hand'+s.side]],leg:[m['thigh'+s.side],m['shin'+s.side],m['foot'+s.side]],fingers:digits.map(name=>[1,2,3].map(j=>m[name+j+s.side]))}));
    const clearance=enableClearance?createPmxBodyClearance(T,rig,{sides:nativeSides,head:m.head,neck:m.neck,pelvis:m.pelvis,aimArm:aimArrest2Arm}):null;
    const limbClearance=enableClearance?createPmxLimbClearance(T,rig,{sides:nativeSides,aimArm:aimArrest2Arm,protectFinger:()=>true,allowLegCorrection:false}):null;
    const footHeight=items=>Math.min(...items.flatMap(f=>[position(f.ankle).y,f.toe?position(f.toe).y:Infinity]));
    const groundOffset=footHeight(feet)-(floorRoot.parent?.getWorldPosition(new T.Vector3()).y??0);
    const sample=readFrame(T,clip),first=sample(0),origin=hip(clip.neonUneditedOpening?readFrame(T,{...clip,count:1,positions:clip.neonUneditedOpening})(0):first);
    const length=feet.reduce((n,f)=>n+position(m['thigh'+f.s.side]).distanceTo(position(f.ankle)),0)/2;
    const sourceLength=sides.reduce((n,s)=>n+first[s.leg[0]].distanceTo(first[s.leg[1]])+
        first[s.leg[1]].distanceTo(first[s.leg[2]]),0)/2;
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
    return {duration:clip.count/clip.fps,get clearanceStats(){return {body:clearance?.stats??null,limb:limbClearance?.stats??null};},apply(seconds){
        restore();
        // The world/formation may translate across sloped terrain between frames.
        const ground=groundOffset+(floorRoot.parent?.getWorldPosition(groundOrigin).y??0);
        rig.getWorldQuaternion(rootFacing);
        working.copy(rootFacing).multiply(axisCorrection);
        const vec=(a,b)=>delta(a,b).applyQuaternion(working);
        const p=sample(seconds),centre=hip(p),shoulder=shoulders(p);
        const upward=vec(centre,shoulder);
        const ha=vec(p[10],p[9]),sa=vec(p[6],p[5]);
        const pitch=firestarterTorsoPitch(clip,seconds);
        if(pitch){
            levelQ.setFromAxisAngle(levelAxis.set(1,0,0).applyQuaternion(working),pitch);
            upward.applyQuaternion(levelQ);ha.applyQuaternion(levelQ);sa.applyQuaternion(levelQ);
        }
        const rootMove=delta(origin,centre).applyQuaternion(axisCorrection).multiplyScalar(scale/rootParentScale);
        // Shared world travel is already collision-tested by the leader. Do not apply it a second time inside each PMX skeleton.
        if(!rootTravel){rootMove.x=0;rootMove.z=0;}
        m.pelvis.position.copy(pelvisRest).add(rootMove);
        torso(frameBasis(T,upward,ha));
        chestDrive(frameBasis(T,upward,sa));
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
        if(headDrive){
            if(clip.headMarkersFromBvh===true){
                // The dense BVH markers have known offsets in the Head bone's
                // local frame. Recover its up and left axes independently of
                // neck length, camera foreshortening and synthetic face depth.
                const ears=mid(p[3],p[4]),eyes=mid(p[1],p[2]);
                const headUp=vec(ears,eyes).multiplyScalar(.075).addScaledVector(vec(ears,p[0]),-.062);
                headDrive(frameBasis(T,headUp,vec(p[1],p[2])));
            }else headDrive(frameBasis(T,vec(p[69],mid(p[1],p[2])),vec(p[2],p[1])));
        }
        for(const [i,f] of feet.entries()){
            const [a,b,c]=f.s.arm,[h,k,n,t,heel]=f.s.leg;
            f.upper?.(vec(p[a],p[b]));f.forearm?.(vec(p[b],p[c]));
            f.thigh?.(vec(p[h],p[k]));f.shin?.(vec(p[k],p[n]));
            f.foot?.(vec(p[n],p[t]));
            if(f.neutralSole){
                // Marker 17/20 is the heel, unlike the ankle-to-toe ray
                // (which is steep even when an ordinary shoe is planted).
                const sole=vec(p[heel],p[t]),pitch=Math.atan2(sole.y,Math.hypot(sole.x,sole.z));
                const fit=firestarterSoleContact(clip,seconds,support,i,pitch);
                f.neutralSole(vec(p[n],p[t]),fit.pitch,fit.weight);
                soleWeight[i]=fit.weight;
            }
            const hand=handPoints(p,f.s.digit);
            f.palm?.(frameBasis(T,vec(p[c],hand[2][0]),vec(hand[4][0],hand[1][0])));
            for(let i=0;i<digits.length;i++)for(let j=0;j<3;j++)f.fingers[i][j]?.(vec(hand[i][j],hand[i][j+1]));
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
        const heights=feet.map(lowest);
        const bodyHeight=Math.min(position(m.pelvis).y,position(m.chest).y)-length*.14;
        const shift=contactCorrection(T,ground,heights,support,bodyHeight);
        floorRoot.position.y+=shift/parentScale;
        rig.updateWorldMatrix(true,true);
        for(let i=0;i<feet.length;i++){
            const f=feet[i],strength=support[i];
            if(strength<.05)continue;
            const tip=position(f.ankle);
            tip.y+=ground-lowest(f,i);
            if(clip.softWalkoffReach)softenNeonWalkoffReach(T,f.hip,f.knee,f.ankle,tip,seconds);
            plantFoot(T,f.hip,f.knee,f.ankle,tip,strength);
        }
        rig.updateWorldMatrix(true,true);
        const shoulderWidth=position(m.upperArmL).distanceTo(position(m.upperArmR));
        clearance?.apply(seconds,{protectSide:side=>support[2]>.05||position(side.arm[2]).y<=ground+shoulderWidth*.8});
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
export function bindLiveUsagiFirestarter(T,rig,limbs,clip,{heightAt=null,moveRoot=null,body=null,rootTravel=true}={}){
 if(limbs?.length!==2)throw Error('Live Usagi limbs missing');
 rig.updateWorldMatrix(true,true);
 const rootP=rig.position.clone(),rootQ=rig.quaternion.clone(),V=()=>new T.Vector3(),Q=()=>new T.Quaternion();
 const parent=rig.parent,baseFloor=parent?.getWorldPosition(V()).y??0;
 const sample=readFrame(T,clip),first=sample(0),origin=hip(first),baseBasis=frameBasis(T,delta(origin,shoulders(first)),delta(first[10],first[9])).invert();
 const oldOpening=clip.neonUneditedOpening?readFrame(T,{...clip,count:1,positions:clip.neonUneditedOpening})(0):null;
 const oldBasis=oldOpening?frameBasis(T,delta(hip(oldOpening),shoulders(oldOpening)),delta(oldOpening[10],oldOpening[9])).invert():null,activeBasis=Q();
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
  return {s,arm,leg,hand,drivers};
 });
 function restorePose(){rig.position.copy(rootP);rig.quaternion.copy(rootQ);for(const {n,p,q} of nodes){n.position.copy(p);n.quaternion.copy(q);}rig.updateMatrixWorld(true);}
 function minFoot(part){
  const skin=part.leg.skin,g=skin.geometry.attributes.position,p=V();skin.updateMatrixWorld(true);
  let low=Infinity;
  for(let i=0;i<g.count;i+=5){skin.getVertexPosition(i,p);p.applyMatrix4(skin.matrixWorld);low=Math.min(low,p.y-(heightAt?heightAt(p.x,p.z):baseFloor));}
  return low;
 }
 function bodyHeight(){
  const mesh=body??rig.getObjectByName('Sculpted seamless head and body');
  if(!mesh?.geometry)return Math.min(...parts.map(minFoot));
  const g=mesh.geometry.attributes.position,p=V();if(!g?.count)return Math.min(...parts.map(minFoot));let y=Infinity;
  const stride=Math.max(1,Math.floor(g.count/1400));
  for(let i=0;i<g.count;i+=stride){mesh.getVertexPosition(i,p);p.applyMatrix4(mesh.matrixWorld);y=Math.min(y,p.y-(heightAt?heightAt(p.x,p.z):baseFloor));}
  return y;
 }
 let lastTime=0,disposed=false;
 return {duration:Number.isFinite(clip.rootTravelDepth)?clip.count/clip.fps:FIRESTARTER_DURATION,motion,apply(seconds){
  if(disposed)return;restorePose();
  const p=sample(seconds),centre=hip(p),d=delta(oldOpening?hip(oldOpening):origin,centre);
  const [travelX,travelZ]=clip.adminR2===true?firestarterRootTravel(d.x,d.z):[d.x*.63,d.z*rootDepth(clip)];
  const desired=V().set(travelX,0,travelZ);
  if(moveRoot){if(seconds>=lastTime){const diff=desired.clone().sub(travel);moveRoot(diff.x,diff.z);}travel.copy(desired);}
  else if(rootTravel){rig.position.x+=desired.x;rig.position.z+=desired.z;}
  const support=envelope(T,clip,seconds);
  rig.position.y+=d.y*.42;
    // Usagi already subtracts the opening basis; change coordinates on both
  // sides of that relative rotation, keeping the neutral opening untouched.
  const reference=oldBasis?activeBasis.copy(oldBasis).slerp(baseBasis,clip.neonSameOpeningWeight(seconds)):baseBasis;
  const relative=frameBasis(T,delta(centre,shoulders(p)),delta(p[10],p[9])).multiply(reference);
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
  if(parent)parent.getWorldQuaternion(facing).multiply(rootQ);else facing.copy(rootQ);
  rig.updateMatrixWorld(true);
  for(const {s,hand,drivers} of parts){
   const [a,b,c]=s.arm,[h,k,n,t]=s.leg,hs=handPoints(p,s.digit);
   const aim=(track,i,j)=>track?.(delta(i,j).applyQuaternion(facing));
   aim(drivers[0][0],p[a],p[b]);aim(drivers[0][1],p[b],p[c]);aim(drivers[0][2],p[c],hs[2][0]);
   aim(drivers[1][0],p[h],p[k]);aim(drivers[1][1],p[k],p[n]);aim(drivers[1][2],p[n],p[t]);
   const rot=frameBasis(T,delta(p[c],hs[2][0]),delta(hs[4][0],hs[1][0])).invert(),down=V().set(0,-1,0);
   const quats=hs.flatMap(chain=>{
    let previous=Q();
    return chain.slice(1).map((joint,j)=>{
     const local=delta(chain[j],joint).normalize().applyQuaternion(rot);
     local.set(local.x*s.sign,-local.y,local.z);
     const wanted=local.lengthSq()>.5?Q().setFromUnitVectors(down,local):previous.clone();
     const result=previous.clone().invert().multiply(wanted);previous=wanted;return result.toArray();
    });
   });
   hand.applyJointQuaternions(.94,quats);
  }
  rig.updateMatrixWorld(true);
  const scale=Math.max(.0001,Math.abs(parent?.getWorldScale(V()).y??1));
  const heights=parts.map(minFoot),low=support[2]>.001?bodyHeight():0;
  const correction=contactCorrection(T,0,heights,support,low);
  if(Number.isFinite(correction))rig.position.y+=correction/scale;
  rig.updateMatrixWorld(true);
  for(let i=0;i<parts.length;i++){
   const part=parts[i];if(support[i]<.05)continue;
   const tip=part.leg.bones[2].getWorldPosition(V()),offset=minFoot(part);
   if(Number.isFinite(offset)){tip.y-=offset;plantFoot(T,...part.leg.bones,tip,support[i]);}
  }
  rig.updateMatrixWorld(true);
  Object.assign(motion,{floor:support[2],air:Math.max(...support)<.05,reset:seconds===0});lastTime=seconds;
 },dispose(){if(disposed)return;disposed=true;for(const {hand} of parts)hand.detach();restorePose();}};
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
export function bindSharedLandmarkPose(T,{characterId,original,limbs,clip,floorRoot=original.parent??original,groundHeightAt=null,rootTravel=true,moveRoot=null,body=null}){
 const profile=requireDanceRigProfile(characterId);
 if(profile.family==='compact')return bindLiveUsagiFirestarter(T,original,limbs,clip,{heightAt:groundHeightAt,moveRoot,body,rootTravel});
 return bindHumanoidFirestarter(T,original,clip,floorRoot,{rootTravel,clearance:profile.clearance.enabled!==false,mapping:profile.mapping,axes:profile.axes});
}
