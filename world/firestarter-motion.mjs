import {createPmxBodyClearance} from './pmx-body-clearance.mjs?v=3';
import {createPmxLimbClearance} from './pmx-limb-clearance.mjs?v=3';
import {decodeSharedDance,resolveDanceSkeleton,repairRotationTrack,signedPalmRoll,limitAxialRoll} from './shared-dance-retarget.mjs';
import {FIRESTARTER_RELEASE,FIRESTARTER_TRACK,danceAssetURL} from './dance-motion-catalog.mjs';
import {makeLimb} from './rig-v3.js?v=3';
import {createDynamicHand} from './arrest2-dynamic-hand.js';
import {createUsagiReferenceShell} from './arrest2-reference-shell.js';
import {aimArrest2Arm} from './arrest2-quick-fix.mjs';

export const FIRESTARTER_AUDIO=FIRESTARTER_TRACK.audio;
export const FIRESTARTER_DURATION=FIRESTARTER_RELEASE.duration;
let cached;
export function loadFirestarterMotion(){
    const fetchAsset=path=>fetch(danceAssetURL(path),{cache:'no-cache'}).then(response=>{
            if(!response.ok)throw Error('FIRESTARTER motion unavailable');
            return response.arrayBuffer();
        });
    cached??=Promise.all([fetchAsset(FIRESTARTER_RELEASE.motion),
        fetchAsset(FIRESTARTER_RELEASE.support)]).then(([motion,contact])=>{
        const clip=decodeSharedDance(motion);
        if(Math.abs(clip.count/clip.fps-FIRESTARTER_DURATION)>1/clip.fps)throw Error('FIRESTARTER release duration mismatch');
        return attachFirestarterSupport(clip,contact);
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

const pointSamplers=new WeakMap();
function readFrame(T,clip){
    let byClip=pointSamplers.get(T);if(!byClip){byClip=new WeakMap();pointSamplers.set(T,byClip);}
    if(byClip.has(clip))return byClip.get(clip);
    const points=Array.from({length:70},()=>new T.Vector3());let previous=NaN;
    const sample=seconds=>{
        if(seconds===previous)return points;
        previous=seconds;
        const t=T.MathUtils.clamp(seconds*clip.fps,0,clip.count-1);
        const frame=Math.floor(t),u=t-frame,a=frame*210,b=Math.min(frame+1,clip.count-1)*210;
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

export function bindHumanoidFirestarter(T,rig,clip,floorRoot=rig,{rootTravel=true,clearance:enableClearance=true}={}){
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
    const clearance=enableClearance?createPmxBodyClearance(T,rig,{sides:nativeSides,head:m.head,neck:m.neck,pelvis:m.pelvis,aimArm:aimArrest2Arm}):null;
    const limbClearance=enableClearance?createPmxLimbClearance(T,rig,{sides:nativeSides,aimArm:aimArrest2Arm,protectFinger:()=>true,allowLegCorrection:false}):null;
    const footHeight=items=>Math.min(...items.flatMap(f=>[position(f.ankle).y,f.toe?position(f.toe).y:Infinity]));
    const groundOffset=footHeight(feet)-(floorRoot.parent?.getWorldPosition(new T.Vector3()).y??0);
    const sample=readFrame(T,clip),first=sample(0),origin=hip(first);
    const length=feet.reduce((n,f)=>n+position(m['thigh'+f.s.side]).distanceTo(position(f.ankle)),0)/2;
    const sourceLength=sides.reduce((n,s)=>n+first[s.leg[0]].distanceTo(first[s.leg[1]])+
        first[s.leg[1]].distanceTo(first[s.leg[2]]),0)/2;
    const scale=length/Math.max(.2,sourceLength);
    const parentScale=floorRoot.parent?.getWorldScale(new T.Vector3()).y||1;
    const floorScale=floorRoot.getWorldScale(new T.Vector3()).y||1;
    const rootParentScale=m.pelvis.parent.getWorldScale(new T.Vector3()).y||floorScale;
    const rootFacing=new T.Quaternion(),working=new T.Quaternion(),groundOrigin=new T.Vector3();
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
        const rootMove=delta(origin,centre).applyQuaternion(axisCorrection).multiplyScalar(scale/rootParentScale);
        // Shared world travel is already collision-tested by the leader. Do not apply it a second time inside each PMX skeleton.
        if(!rootTravel){rootMove.x=0;rootMove.z=0;}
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

// Usagi has a seamless head/body rather than native humanoid head and neck bones.
// Calibrate a conservative internal capsule from the actual mesh in rig-local space.
function usagiBodyProxies(T,rig,mesh){
 if(!mesh?.geometry)return null;
 mesh.geometry.computeBoundingBox();
 const bounds=mesh.geometry.boundingBox;if(!bounds||bounds.isEmpty())return null;
 const local=new T.Matrix4().copy(rig.matrixWorld).invert().multiply(mesh.matrixWorld);
 const box=bounds.clone().applyMatrix4(local),size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3());
 if(![size.x,size.y,size.z].every(v=>Number.isFinite(v)&&v>1e-5))return null;
 const radius=Math.min(size.x,size.z,size.y)*.36;
 const half=Math.max(0,size.y*.5-radius)*.75;
 return [[center.clone().add(new T.Vector3(0,-half,0)),center.clone().add(new T.Vector3(0,half,0)),radius]];
}

// Usagi's seamless body has one torso/pelvis transform. Repair only its
// orientation, not the shared root travel or the independent limb targets.
const bodyContinuityCache=new WeakMap();
function buildUsagiBodyContinuity(T,clip,sample,baseBasis){
 let clips=bodyContinuityCache.get(T);if(!clips){clips=new WeakMap();bodyContinuityCache.set(T,clips);}
 if(clips.has(clip))return clips.get(clip);
 const raw=[],locked=[],rad=Math.PI/180;
 for(let i=0;i<clip.count;i++){
  const t=i/clip.fps,p=sample(t),h=hip(p);
  raw.push(frameBasis(T,delta(h,shoulders(p)),delta(p[10],p[9])).multiply(baseBasis).normalize());
  // Protect the complete floor-work transition, not just full contact.
  locked.push(i===0||i===clip.count-1||envelope(T,clip,t)[2]>.001);
 }
 const repaired=repairRotationTrack(T,raw,{spikeDegrees:4,returnDegrees:3,jumpDegrees:18,spread:.25,protectedFrames:locked});
 const identity=new T.Quaternion();
 const corrections=repaired.corrections.map((q,i)=>locked[i]?identity.clone():identity.clone().rotateTowards(q,8*rad));
 // Keep the added correction small and taper into protected frames.
 for(let i=1;i<corrections.length;i++)if(!locked[i])corrections[i].copy(corrections[i-1].clone().rotateTowards(corrections[i],3*rad));
 for(let i=corrections.length-2;i>=0;i--)if(!locked[i])corrections[i].copy(corrections[i+1].clone().rotateTowards(corrections[i],3*rad));
 const after=raw.map((q,i)=>corrections[i].clone().multiply(q));
 const peak=track=>track.reduce((m,q,i)=>i?Math.max(m,q.angleTo(track[i-1])/rad):m,0);
 // Fail closed if limiting and tapering would create a larger global jump.
 if(peak(after)>peak(raw)+1e-6)corrections.forEach(q=>q.identity());
 const result={corrections,stats:{frames:clip.count,protected:locked.filter(Boolean).length,changed:corrections.filter(q=>q.angleTo(identity)>1e-5).length,maxBefore:peak(raw),maxAfter:peak(raw.map((q,i)=>corrections[i].clone().multiply(q))),maxCorrection:Math.max(...corrections.map(q=>q.angleTo(identity)/rad)),maxStep:peak(corrections)}};
 clips.set(clip,result);return result;
}

// Bake the existing short-limb solver in facing-relative space, without touching
// the actual bones. Apply only additive rotation corrections at the shared clock.
function buildUsagiArmContinuity(T,parts,rig,clip,sample,baseBasis){
 const Q=()=>new T.Quaternion(),V=()=>new T.Vector3();
 const rigInverse=rig.getWorldQuaternion(Q()).invert();
 return parts.map(({s,arm})=>{
  const bones=arm.bones,rest=bones.map(b=>b.quaternion.clone());
  const axes=bones.map((b,i)=>i<2?b.worldToLocal(bones[i+1].getWorldPosition(V())).normalize():V().set(0,-1,0));
  const restAxes=axes.map((v,i)=>v.applyQuaternion(rest[i]).normalize());
  const parentBasis=rigInverse.clone().multiply(bones[0].parent.getWorldQuaternion(Q()));
  const tracks=[[],[],[]];
  for(let i=0;i<clip.count;i++){
   const p=sample(i/clip.fps),h=hip(p),[a,b,c]=s.arm,hs=handPoints(p,s.digit);
   let parent=frameBasis(T,delta(h,shoulders(p)),delta(p[10],p[9])).multiply(baseBasis).multiply(parentBasis);
   const dirs=[delta(p[a],p[b]),delta(p[b],p[c]),delta(p[c],hs[2][0])];
   for(let j=0;j<3;j++){
    const direction=dirs[j],local=direction.lengthSq()<1e-8?rest[j].clone():Q().setFromUnitVectors(restAxes[j],direction.normalize().applyQuaternion(parent.clone().invert())).multiply(rest[j]);
    parent=parent.clone().multiply(local).normalize();tracks[j].push(parent);
   }
  }
  return tracks.slice(1).map(track=>({...repairRotationTrack(T,track),raw:track}));
 });
}

// Calibrate actual rounded-hand lateral axis, not a humanoid bone alias.
// A bounded axial correction preserves wrist pointing direction and finger curls.
function buildUsagiPalmRoll(T,parts,clip,sample,continuity){
 const down=new T.Vector3(0,-1,0),rad=Math.PI/180;
 return parts.map(({s,hand},side)=>{
  const localAcross=hand.digits[1].root.clone().sub(hand.digits[4].root);
  const wrist=continuity[side][1],raw=[],locked=[];
  for(let i=0;i<clip.count;i++){
   const t=i/clip.fps,p=sample(t),hs=handPoints(p,s.digit);
   const across=delta(hs[4][0],hs[1][0]),along=delta(p[s.arm[2]],hs[2][0]);
   const orientation=wrist.corrections[i].clone().multiply(wrist.raw[i]);
   const valid=across.length()>.005&&along.length()>.005&&Math.abs(across.clone().normalize().dot(along.clone().normalize()))<.92;
   const protectedFrame=envelope(T,clip,t)[2]>.05||!valid;
   const angle=valid?signedPalmRoll(T,orientation,localAcross,across,down):null;
   locked.push(protectedFrame||angle===null);
   // At a near-antipodal lateral axis the observed roll sign is ambiguous.
   const confidence=angle===null?0:T.MathUtils.clamp((Math.PI-Math.abs(angle))/(35*rad),0,1);
   raw.push(angle===null?0:angle*confidence);
  }
  const roll=limitAxialRoll(raw,locked),stats={frames:clip.count,protected:locked.filter(Boolean).length,changed:roll.filter(v=>Math.abs(v)>1e-6).length,maxRoll:Math.max(...roll.map(v=>Math.abs(v)/rad)),maxStep:roll.reduce((m,v,i)=>i?Math.max(m,Math.abs(v-roll[i-1])/rad):m,0)};
  return {roll,stats,localAcross};
 });
}

// Keep authored grips, crossed digits, and floor work out of automatic separation.
// Normalize the cue to the source palm width so it is independent of avatar size.
function protectUsagiFingerPose(p,s){
 const hand=handPoints(p,s.digit),width=hand[1][0].distanceTo(hand[4][0]);
 if(!Number.isFinite(width)||width<.005)return true;
 for(let i=0;i<hand.length;i++)for(let j=i+1;j<hand.length;j++){
  for(let u=1;u<4;u++)for(let v=1;v<4;v++)if(hand[i][u].distanceTo(hand[j][v])<width*.28)return true;
 }
 return false;
}

// Use the original hand geometry's local joint convention, shared by baking and playback.
function usagiFingerQuats(T,p,s){
 const hs=handPoints(p,s.digit),Q=()=>new T.Quaternion(),down=new T.Vector3(0,-1,0);
 const rot=frameBasis(T,delta(p[s.arm[2]],hs[2][0]),delta(hs[4][0],hs[1][0])).invert();
 return hs.flatMap(chain=>{
  let previous=Q();
  return chain.slice(1).map((joint,j)=>{
   const local=delta(chain[j],joint).normalize().applyQuaternion(rot);
   local.set(local.x*s.sign,-local.y,local.z);
   const wanted=local.lengthSq()>.5?Q().setFromUnitVectors(down,local):previous.clone();
   const result=previous.clone().invert().multiply(wanted).normalize();previous=wanted;
   return Q().rotateTowards(result,1.9);
  });
 });
}
// Clip-specific, rig-independent cache: 30 local finger tracks shared by all
// equipped Usagi instances, including formations and shop previews.
const fingerContinuityCache=new WeakMap();
function buildUsagiFingerContinuity(T,clip,sample){
 let clips=fingerContinuityCache.get(T);if(!clips){clips=new WeakMap();fingerContinuityCache.set(T,clips);}
 if(clips.has(clip))return clips.get(clip);
 const all=sides.map(s=>{
  const tracks=Array.from({length:15},()=>[]),protectedFrames=[];
  for(let i=0;i<clip.count;i++){
   const t=i/clip.fps,p=sample(t);
   protectedFrames.push(envelope(T,clip,t)[2]>.05||protectUsagiFingerPose(p,s));
   usagiFingerQuats(T,p,s).forEach((q,j)=>tracks[j].push(q));
  }
  return {tracks:tracks.map(track=>repairRotationTrack(T,track,{spikeDegrees:25,returnDegrees:12,jumpDegrees:45,spread:.25,protectedFrames})),protectedFrames};
 });
 clips.set(clip,all);return all;
}

// Bind the actual equipped Usagi; never swap to a generated preview shell.
// World and shop use exactly the same point sampler, hands and contact track.
const liveHandCache=new WeakMap();
export function bindLiveUsagiFirestarter(T,rig,limbs,clip,{heightAt=null,moveRoot=null,body=null,clearance:enableClearance=true,continuity:enableContinuity=true,fingerContinuity:enableFingerContinuity=enableContinuity,palmRoll:enablePalmRoll=enableContinuity,bodyContinuity:enableBodyContinuity=enableContinuity,contactRefinement=true}={}){
 if(limbs?.length!==2)throw Error('Live Usagi limbs missing');
 rig.updateWorldMatrix(true,true);
 const rootP=rig.position.clone(),rootQ=rig.quaternion.clone(),V=()=>new T.Vector3(),Q=()=>new T.Quaternion();
 const parent=rig.parent,baseFloor=parent?.getWorldPosition(V()).y??0;
 const sample=readFrame(T,clip),first=sample(0),origin=hip(first),baseBasis=frameBasis(T,delta(origin,shoulders(first)),delta(first[10],first[9])).invert();
 const facing=Q(),travel=V(),motion={speed:0,turn:0,yaw:0,vy:0,floor:0,air:false,landing:false,recovering:false,reset:true};
 const nodes=limbs.flatMap(l=>[l.arm,l.leg]).flatMap(p=>[p.group,...p.bones]).map(n=>({n,p:n.position.clone(),q:n.quaternion.clone()}));
 const parts=sides.map(s=>{
  const l=limbs.find(l=>l.side===s.sign);if(!l)throw Error('Usagi handedness missing');
  const arm=l.arm,leg=l.leg,skin=arm.skin,original=skin.geometry;
  let saved=liveHandCache.get(skin);
  if(!saved||saved.original!==original){
   if(saved)saved.hand.geometry.dispose();
   saved={original,hand:createDynamicHand(T,arm,s.sign,{continuous:true})};liveHandCache.set(skin,saved);
  }
  const hand=saved.hand;
  const drivers=[arm,leg].map(part=>[
   limbDriver(T,part.bones[0],part.bones[1]),
   limbDriver(T,part.bones[1],part.bones[2]),
   limbDriver(T,part.bones[2],null,V().set(0,-1,0))
  ]);
  return {s,arm,leg,hand,original,drivers};
 });
 const continuity=enableContinuity?buildUsagiArmContinuity(T,parts,rig,clip,sample,baseBasis):null;
 const fingerContinuity=enableFingerContinuity?buildUsagiFingerContinuity(T,clip,sample):null;
 const palmRoll=enablePalmRoll&&continuity?buildUsagiPalmRoll(T,parts,clip,sample,continuity):null;
 const bodyContinuity=enableBodyContinuity?buildUsagiBodyContinuity(T,clip,sample,baseBasis):null;
 const meshBody=body??rig.getObjectByName('Sculpted seamless head and body');
 const proxies=enableClearance?usagiBodyProxies(T,rig,meshBody):null;
 const nativeSides=parts.map(({arm,leg,hand},index)=>({index,arm:arm.bones,leg:leg.bones,fingers:hand.digits.map(d=>d.bones)}));
 const clearance=proxies?createPmxBodyClearance(T,rig,{sides:nativeSides,bodyProxies:proxies,aimArm:aimArrest2Arm}):null;
 const protectedFingers=[true,true];
 const limbClearance=enableClearance?createPmxLimbClearance(T,rig,{sides:nativeSides,aimArm:aimArrest2Arm,protectFinger:side=>protectedFingers[side.index],allowLegCorrection:false}):null;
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
 const contactStats={frames:0,attempted:0,accepted:0,maxBefore:0,maxAfter:0,protected:0};
 let lastTime=0,disposed=false;
 return {duration:FIRESTARTER_DURATION,motion,get contactStats(){return contactStats;},get clearanceStats(){return clearance?.stats??null;},get limbClearanceStats(){return limbClearance?.stats??null;},get continuityStats(){return continuity?.map(s=>s.map(t=>t.stats))??null;},get fingerContinuityStats(){return fingerContinuity?.map(s=>({protected:s.protectedFrames.filter(Boolean).length,tracks:s.tracks.map(t=>t.stats)}))??null;},get palmRollStats(){return palmRoll?.map(s=>s.stats)??null;},get bodyContinuityStats(){return bodyContinuity?.stats??null;},apply(seconds){
  if(disposed)return;restorePose();
  const p=sample(seconds),centre=hip(p),d=delta(origin,centre);
  const desired=V().set(d.x*.63,0,d.z*.18);
  if(moveRoot){if(seconds>=lastTime){const diff=desired.clone().sub(travel);moveRoot(diff.x,diff.z);}travel.copy(desired);}
  else{rig.position.x+=desired.x;rig.position.z+=desired.z;}
  const support=envelope(T,clip,seconds);
  rig.position.y+=d.y*.42;
  rig.quaternion.copy(rootQ).multiply(frameBasis(T,delta(centre,shoulders(p)),delta(p[10],p[9])).multiply(baseBasis));
  if(parent)parent.getWorldQuaternion(facing).multiply(rootQ);else facing.copy(rootQ);
  rig.updateMatrixWorld(true);
  for(const [sideIndex,{s,hand,drivers}] of parts.entries()){
   const [a,b,c]=s.arm,[h,k,n,t]=s.leg,hs=handPoints(p,s.digit);
   const aim=(track,i,j)=>track?.(delta(i,j).applyQuaternion(facing));
   aim(drivers[0][0],p[a],p[b]);aim(drivers[0][1],p[b],p[c]);aim(drivers[0][2],p[c],hs[2][0]);
   aim(drivers[1][0],p[h],p[k]);aim(drivers[1][1],p[k],p[n]);aim(drivers[1][2],p[n],p[t]);
   const quats=usagiFingerQuats(T,p,s);
   if(fingerContinuity&&support[2]<=.05&&!protectUsagiFingerPose(p,s)){
    const frame=T.MathUtils.clamp(seconds*clip.fps,0,clip.count-1),i=Math.floor(frame),j=Math.min(i+1,clip.count-1),u=frame-i;
    for(let k=0;k<quats.length;k++){
     const track=fingerContinuity[sideIndex].tracks[k].corrections;
     quats[k].premultiply(track[i].clone().slerp(track[j],u)).normalize();
    }
   }
   hand.applyJointQuaternions(.94,quats.map(q=>q.toArray()));
  }
  if(continuity&&support[2]<=.05){
   const frame=T.MathUtils.clamp(seconds*clip.fps,0,clip.count-1),i=Math.floor(frame),j=Math.min(i+1,clip.count-1),u=frame-i;
   for(let side=0;side<parts.length;side++){
    const arm=parts[side].arm.bones,raw=arm.slice(1).map(b=>b.getWorldQuaternion(Q()));
    // Preserve the source palm target when correcting the parent forearm.
    for(let k=0;k<2;k++){
     const bone=arm[k+1],track=continuity[side][k].corrections;
     const change=track[i].clone().slerp(track[j],u);
     const desired=facing.clone().multiply(change).multiply(facing.clone().invert()).multiply(raw[k]);
     bone.quaternion.copy(bone.parent.getWorldQuaternion(Q()).invert().multiply(desired)).normalize();bone.updateWorldMatrix(false,true);
    }
   }
  }
  if(palmRoll&&support[2]<=.05){
   const frame=T.MathUtils.clamp(seconds*clip.fps,0,clip.count-1),i=Math.floor(frame),j=Math.min(i+1,clip.count-1),u=frame-i;
   for(let k=0;k<parts.length;k++){
    const wrist=parts[k].arm.bones[2],track=palmRoll[k].roll;
    wrist.quaternion.multiply(Q().setFromAxisAngle(V().set(0,-1,0),T.MathUtils.lerp(track[i],track[j],u))).normalize();
    wrist.updateWorldMatrix(false,true);
   }
  }
  if(bodyContinuity&&support[2]<=.001){
   const f=T.MathUtils.clamp(seconds*clip.fps,0,clip.count-1),i=Math.floor(f),j=Math.min(i+1,clip.count-1);
   const change=bodyContinuity.corrections[i].clone().slerp(bodyContinuity.corrections[j],f-i);
   if(change.angleTo(Q())>1e-7){
    const anchors=parts.flatMap(({arm,leg})=>[arm.bones[0],leg.bones[0]]),orientations=anchors.map(b=>b.getWorldQuaternion(Q()));
    rig.quaternion.copy(rootQ.clone().multiply(change).multiply(rootQ.clone().invert()).multiply(rig.quaternion)).normalize();
    rig.updateMatrixWorld(true);
    // Counter-rotate first limb bones; preserve all world limb orientations
    // before the existing foot-contact solve re-establishes ground height.
    anchors.forEach((b,k)=>{b.quaternion.copy(b.parent.getWorldQuaternion(Q()).invert().multiply(orientations[k])).normalize();b.updateWorldMatrix(false,true);});
   }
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
  // Refine only strongly supported feet after the original contact solve.
  // No root translation, no change to kick/airborne feet or floor choreography.
  if(contactRefinement){
   contactStats.frames++;
   for(let i=0;i<parts.length;i++){
    if(support[2]>.001||support[i]<.8){contactStats.protected++;continue;}
    const part=parts[i],bones=part.leg.bones,offset=minFoot(part);
    if(!Number.isFinite(offset))continue;
    const error=Math.abs(offset);contactStats.maxBefore=Math.max(contactStats.maxBefore,error/scale);
    let best=error;
    if(error>.002*scale){
     contactStats.attempted++;
     for(let pass=0;pass<2;pass++){
      const saved=bones.map(b=>b.quaternion.clone()),tip=bones[2].getWorldPosition(V());
      const residual=minFoot(part);
      tip.y-=T.MathUtils.clamp(residual,-.035*scale,.035*scale);
      plantFoot(T,...bones,tip,.8);
      rig.updateMatrixWorld(true);
      const candidate=Math.abs(minFoot(part));
      if(Number.isFinite(candidate)&&candidate<best-1e-7){best=candidate;contactStats.accepted++;}
      else{bones.forEach((b,j)=>b.quaternion.copy(saved[j]));rig.updateMatrixWorld(true);break;}
     }
    }
    contactStats.maxAfter=Math.max(contactStats.maxAfter,best/scale);
   }
  }
  const shoulderWidth=parts[0].arm.bones[0].getWorldPosition(V()).distanceTo(parts[1].arm.bones[0].getWorldPosition(V()));
  clearance?.apply(seconds,{protectSide:side=>{const w=side.arm[2].getWorldPosition(V());return support[2]>.05||w.y-(heightAt?heightAt(w.x,w.z):baseFloor)<=shoulderWidth*.8;}});
  for(let i=0;i<parts.length;i++)protectedFingers[i]=support[2]>.05||protectUsagiFingerPose(p,parts[i].s);
  limbClearance?.apply(seconds);
  if(limbClearance)for(const {hand} of parts)hand.updateShape(hand.amount);
  rig.updateMatrixWorld(true);
  Object.assign(motion,{floor:support[2],air:Math.max(...support)<.05,reset:seconds===0});lastTime=seconds;
 },dispose(){if(disposed)return;disposed=true;clearance?.reset();for(const {arm,hand,original} of parts){hand.reset();arm.skin.geometry=original;arm.skin.updateMorphTargets();}restorePose();}};
}

// Same controller contract as the existing world dance; the UI and formation clock stay unchanged.
export function createFirestarterWorldController(T,{rig,limbs,clip,heightAt,moveRoot,body,canFloor,onFloorBlocked,isNative=()=>false}){
 let pose=null,active=false,time=0,checked=false;
 function stop(){const was=active;active=false;pose?.dispose();pose=null;return was;}
 return {get active(){return active;},get sampleTime(){return time;},get stopping(){return false;},get costumesUpdated(){return false;},get motion(){return pose?.motion??null;},
  start(){if(active)return false;time=0;checked=false;try{pose=bindLiveUsagiFirestarter(T,rig,limbs,clip,{heightAt,moveRoot,body});active=true;pose.apply(0);return true;}catch(e){stop();console.warn('FIRESTARTER live binding unavailable',e);return false;}},
  stop,tick(dt,elapsed=dt,audioTime=null){if(!active)return false;time=Math.max(time,Number.isFinite(audioTime)?audioTime:time+Math.max(0,elapsed));if(time>=FIRESTARTER_DURATION){stop();return false;}
   const support=envelope(T,clip,time);if(!checked&&support[2]>.05){checked=true;if(canFloor&&!canFloor()){onFloorBlocked?.();stop();return false;}}
   pose.apply(time);return true;
  }};
}
