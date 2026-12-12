import {createPmxBodyClearance} from './pmx-body-clearance.mjs?v=3';
import {createPmxLimbClearance} from './pmx-limb-clearance.mjs?v=3';
import {decodeSharedDance,resolveDanceSkeleton} from './shared-dance-retarget.mjs';
import {makeLimb} from './rig-v3.js?v=3';
import {createDynamicHand} from './arrest2-dynamic-hand.js';
import {createUsagiReferenceShell} from './arrest2-reference-shell.js';
import {aimArrest2Arm} from './arrest2-quick-fix.mjs';

export const FIRESTARTER_AUDIO='./assets/firestarter/FIRESTARTER_reextract_20261212.m4a';
export const FIRESTARTER_DURATION=481/30;
let cached;
export function loadFirestarterMotion(){
    const fetchAsset=path=>fetch(new URL(path,import.meta.url)).then(response=>{
            if(!response.ok)throw Error('FIRESTARTER motion unavailable');
            return response.arrayBuffer();
        });
    cached??=Promise.all([fetchAsset('./assets/motion/firestarter-shared.motion'),
        fetchAsset('./assets/motion/firestarter-support.bin')]).then(([motion,contact])=>{
        return attachFirestarterSupport(decodeSharedDance(motion),contact);
    }).catch(error=>{cached=null;throw error;});
    return cached;
}

export function attachFirestarterSupport(clip,buffer){
    const header=new DataView(buffer);
    if(buffer.byteLength!==8+3*clip.count||header.getUint32(0)!==0x57465331||
        header.getUint32(4,true)!==clip.count)throw Error('Invalid FIRESTARTER support track');
    return {...clip,support:new Uint8Array(buffer,8)};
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

function readFrame(T,clip){
    const points=Array.from({length:70},()=>new T.Vector3());
    return seconds=>{
        const t=T.MathUtils.clamp(seconds*clip.fps,0,clip.count-1);
        const frame=Math.floor(t),u=t-frame,a=frame*210,b=Math.min(frame+1,clip.count-1)*210;
        for(let i=0;i<points.length;i++){
            const offset=i*3;
            const at=j=>T.MathUtils.lerp(clip.positions[a+offset+j],clip.positions[b+offset+j],u)*.0001;
            points[i].set(at(0),at(1),at(2));
        }
        return points;
    };
}

function frameBasis(T,along,across){
    const y=along.clone().normalize(),z=across.clone().cross(y).normalize();
    if(z.lengthSq()<.5)return new T.Quaternion();
    const x=y.clone().cross(z);
    return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
}
const delta=(a,b)=>b.clone().sub(a);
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

export function bindHumanoidFirestarter(T,rig,clip,floorRoot=rig,options={}){
    const {mapping:m,missing,malformed,compatible}=resolveDanceSkeleton(rig);
    if(!compatible)throw Error('공통 관절 매핑 오류: '+[...missing,...malformed].join(', '));
    rig.updateWorldMatrix(true,true);
    const position=bone=>bone.getWorldPosition(new T.Vector3());
    const floor=floorRoot.position.clone(),pelvisRest=m.pelvis.position.clone();
    const toe=sides.map(s=>rig.getObjectByName(s.japanese+'足先EX')??m['toe'+s.side]);
    const footForward=sides.reduce((sum,s,i)=>{
        if(!toe[i])return sum;
        return sum+delta(position(m['foot'+s.side]),position(toe[i]))
            .applyQuaternion(rig.getWorldQuaternion(new T.Quaternion()).invert()).z;
    },0);
    const axisCorrection=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),footForward<0?Math.PI:0);
    const baseFacing=rig.getWorldQuaternion(new T.Quaternion());
    const torso=basisDriver(T,m.pelvis,delta(position(m.pelvis),position(m.chest)),
                           delta(position(m.thighR),position(m.thighL)));
    const chestDrive=basisDriver(T,m.chest,delta(position(m.pelvis),position(m.chest)),
                                delta(position(m.upperArmR),position(m.upperArmL)));
    const headDrive=m.head?basisDriver(T,m.head,new T.Vector3(0,1,0).applyQuaternion(baseFacing),
                                      new T.Vector3(1,0,0).applyQuaternion(baseFacing)):null;
    const restored=new Map();
    function remember(bone){
        if(bone&&!restored.has(bone))restored.set(bone,bone.quaternion.clone());
    }
    [m.pelvis,m.chest,m.head,...sides.flatMap((s,i)=>[m['foot'+s.side],toe[i]])].forEach(remember);
    const feet=sides.map((s,i)=>{
        const side=s.side;
        const make=(first,second)=>{
            const a=m[first+side],b=m[second+side];remember(a);
            return limbDriver(T,a,b);
        };
        const ankle=m['foot'+side],wrist=m['hand'+side];
        const finger=(name,j)=>m[name+j+side];
        remember(wrist);
        const index=finger('Index',1),little=finger('Pinky',1),middle=finger('Middle',1);
        const palm=index&&little&&middle?basisDriver(T,wrist,delta(position(wrist),position(middle)),
                                                     delta(position(little),position(index))):null;
        const bones=digits.map(name=>[1,2,3].map(j=>finger(name,j)));
        const fingers=bones.map(chain=>chain.map((bone,i)=>{
            if(!bone)return null;
            remember(bone);
            if(chain[i+1])return limbDriver(T,bone,chain[i+1]);
            if(i===2&&chain[1]){
                const axis=delta(position(chain[1]),position(bone)).normalize()
                    .applyQuaternion(bone.getWorldQuaternion(new T.Quaternion()).invert());
                return limbDriver(T,bone,null,axis);
            }
            return null;
        }));
        return {s,ankle,toe:toe[i],hip:m['thigh'+side],knee:m['shin'+side],palm,fingers,upper:make('upperArm','lowerArm'),forearm:make('lowerArm','hand'),
            thigh:make('thigh','shin'),shin:make('shin','foot'),foot:limbDriver(T,ankle,toe[i])};
    });
    const nativeSides=sides.map((s,index)=>({index,arm:[m['upperArm'+s.side],m['lowerArm'+s.side],m['hand'+s.side]],leg:[m['thigh'+s.side],m['shin'+s.side],m['foot'+s.side]],fingers:digits.map(name=>[1,2,3].map(j=>m[name+j+s.side]))}));
    const clearance=options.clearance!==false?createPmxBodyClearance(T,rig,{sides:nativeSides,head:m.head,neck:m.neck,pelvis:m.pelvis,aimArm:aimArrest2Arm}):null;
    const limbClearance=options.clearance!==false?createPmxLimbClearance(T,rig,{sides:nativeSides,aimArm:aimArrest2Arm,protectFinger:()=>true,allowLegCorrection:false}):null;
    const footHeight=items=>Math.min(...items.flatMap(f=>[position(f.ankle).y,f.toe?position(f.toe).y:Infinity]));
    const ground=footHeight(feet);
    const sample=readFrame(T,clip),first=sample(0),origin=hip(first);
    const length=feet.reduce((n,f)=>n+position(m['thigh'+f.s.side]).distanceTo(position(f.ankle)),0)/2;
    const sourceLength=sides.reduce((n,s)=>n+first[s.leg[0]].distanceTo(first[s.leg[1]])+
        first[s.leg[1]].distanceTo(first[s.leg[2]]),0)/2;
    const scale=length/Math.max(.2,sourceLength);
    const parentScale=floorRoot.parent?.getWorldScale(new T.Vector3()).y||1;
    const floorScale=floorRoot.getWorldScale(new T.Vector3()).y||1;
    const rootParentScale=m.pelvis.parent.getWorldScale(new T.Vector3()).y||floorScale;
    const rootFacing=new T.Quaternion(),working=new T.Quaternion();
    const restore=()=>{
        floorRoot.position.copy(floor);m.pelvis.position.copy(pelvisRest);
        for(const [bone,rotation] of restored)bone.quaternion.copy(rotation);
        rig.updateWorldMatrix(true,true);
    };
    return {duration:clip.count/clip.fps,get clearanceStats(){return {body:clearance?.stats??null,limb:limbClearance?.stats??null};},apply(seconds){
        restore();
        rig.getWorldQuaternion(rootFacing);
        working.copy(rootFacing).multiply(axisCorrection);
        const vec=(a,b)=>delta(a,b).applyQuaternion(working);
        const p=sample(seconds),centre=hip(p),shoulder=shoulders(p);
        const upward=vec(centre,shoulder);
        const ha=vec(p[10],p[9]),sa=vec(p[6],p[5]);
        const rootMove=delta(origin,centre).applyQuaternion(axisCorrection).multiplyScalar(scale/rootParentScale);
        m.pelvis.position.copy(pelvisRest).add(rootMove);
        torso(frameBasis(T,upward,ha));
        chestDrive(frameBasis(T,upward,sa));
        if(headDrive)headDrive(frameBasis(T,vec(p[69],mid(p[1],p[2])),vec(p[2],p[1])));
        for(const f of feet){
            const [a,b,c]=f.s.arm,[h,k,n,t]=f.s.leg;
            f.upper?.(vec(p[a],p[b]));f.forearm?.(vec(p[b],p[c]));
            f.thigh?.(vec(p[h],p[k]));f.shin?.(vec(p[k],p[n]));
            f.foot?.(vec(p[n],p[t]));
            const hand=handPoints(p,f.s.digit);
            f.palm?.(frameBasis(T,vec(p[c],hand[2][0]),vec(hand[4][0],hand[1][0])));
            for(let i=0;i<digits.length;i++)for(let j=0;j<3;j++)f.fingers[i][j]?.(vec(hand[i][j],hand[i][j+1]));
        }
        const support=envelope(T,clip,seconds);
        const heights=feet.map(f=>footHeight([f]));
        const bodyHeight=Math.min(position(m.pelvis).y,position(m.chest).y)-length*.14;
        const shift=contactCorrection(T,ground,heights,support,bodyHeight);
        floorRoot.position.y+=shift/parentScale;
        rig.updateWorldMatrix(true,true);
        for(let i=0;i<feet.length;i++){
            const f=feet[i],strength=support[i];
            if(strength<.05)continue;
            const tip=position(f.ankle);
            tip.y+=ground-footHeight([f]);
            plantFoot(T,f.hip,f.knee,f.ankle,tip,strength);
        }
        rig.updateWorldMatrix(true,true);
        // Body-support frames include deliberate hand/torso contact. Preserve these,
        // plus low wrists during floor transitions; the source support track owns feet.
        const shoulderWidth=position(m.upperArmL).distanceTo(position(m.upperArmR));
        clearance?.apply(seconds,{protectSide:side=>support[2]>.05||position(side.arm[2]).y<=ground+shoulderWidth*.8});
        limbClearance?.apply(seconds);
        rig.updateWorldMatrix(true,true);rig.skeleton?.update();
    },dispose(){clearance?.reset();restore();}};
}

// Shared external-clock adapter for current avatar previews and future live formation routing.
// No independent Audio: callers own one authoritative soundtrack and source time.
export function createNativeFirestarterDriver(T,{mesh,group,clip,canAccess=()=>true}){
    let pose=null,last=null,disposed=false;
    function restore(){pose?.dispose();pose=null;last=null;}
    return {sourceId:'firestarter-reextract-20261212',duration:clip.count/clip.fps,
        sampleAt(seconds){
            if(disposed||!canAccess()||!Number.isFinite(seconds))return false;
            const t=Math.min(clip.count/clip.fps,Math.max(0,seconds));
            if(t===last)return true;
            pose??=bindHumanoidFirestarter(T,mesh,clip,group);
            pose.apply(t);last=t;return true;
        },restore,dispose(){restore();disposed=true;},
        get sampleTime(){return last;},get clearanceStats(){return pose?.clearanceStats??null;}
    };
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
        group.position.copy(delta(origin,centre).multiply(new T.Vector3(.63,.42,.18)));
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
