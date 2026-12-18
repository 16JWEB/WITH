import {adminArrestV005Enabled} from './arrest2-knee-v005-admin.mjs?v=1';
const waistSections=[[0,6.18],[9.95,13.25]];
const threeFingerSections=[[7.06,9.55],[26.55,39.50]];
const pinky=[13.67,17.05];
const promiseStart=20, fistStart=21.72, fistClosed=21.80;
const whistleStart=23.45, whistleHeld=23.55;

function ramp(t,start,end){
    const u=clamp((t-start)/(end-start),0,1);
    return u*u*(3-2*u);
}

function hold(t,[start,end],fade=.1){
    if(t>=start&&t<=end)return 1;
    if(t<start)return ramp(t,start-fade,start);
    return 1-ramp(t,end,end+fade);
}

function phase(t,[start,end],fade=.1){
    if(t<start||t>=end)return 0;
    const u=Math.min(1,(t-start)/fade,(end-t)/fade);
    return u*u*(3-2*u);
}

export function arrest2HandCue(seconds,side,{pinkySide='right'}={}){
    const sweepWeight=Math.max(...threeFingerSections.map(section=>hold(seconds,section)));
    if(sweepWeight)return {pose:'threeFinger',weight:sweepWeight};
    const pinkyWeight=side===pinkySide?hold(seconds,pinky,.065):0;
    if(pinkyWeight)return {pose:'pinky',weight:pinkyWeight};
    // The shared capture extends L at 20.25–20.75 s; R remains close to the chest.
    // Keep the taught thumb/pinky shape on that moving hand through the next beat.
    if(side==='left'&&seconds>=19.92&&seconds<=fistStart){
        return {pose:'outwardShaka',weight:ramp(seconds,19.92,promiseStart)};
    }
    if(seconds>fistStart&&seconds<fistClosed){
        const close=ramp(seconds,fistStart,fistClosed);
        return side==='left'
            ?{pose:'fist',weight:1,promise:1-close,fromPose:'outwardShaka'}
            :{pose:'fist',weight:close};
    }
    if(side==='left'&&seconds>=whistleStart&&seconds<25.94){
        const grip=ramp(seconds,whistleStart,whistleHeld);
        return {pose:'whistle',weight:1-ramp(seconds,25.78,25.94),grip};
    }
    const fistEnd=side==='left'?whistleStart:25.10;
    if(seconds>=fistClosed&&seconds<fistEnd){
        return {pose:'fist',weight:side==='left'?1:1-ramp(seconds,25.00,fistEnd)};
    }
    const waist=Math.max(...waistSections.map((section,i)=>
        i===0&&seconds>=0&&seconds<section[0]+.1?1:phase(seconds,section)));
    return waist?{pose:'waist',weight:waist}:null;
}

const straight=[.035,.045,.035];
const thumb=[.44,1.22,.85], curled=[1.02,1.22,.85], relaxed=[.20,.29,.22];
const poses={
    waist:Array(5).fill(relaxed),
    threeFinger:[straight,straight,straight,curled,curled],
    pinky:[thumb,curled,curled,curled,straight],
    promise:[straight,curled,curled,curled,straight],
    outwardShaka:[straight,curled,curled,curled,straight],
    fist:[thumb,curled,curled,curled,curled],
    whistle:[[.36,.68,.57],[.75,.72,.51],curled,curled,curled],
};

// V008 user correction: only pinky extended during the promise cue.
// Preserve legacy public motion until the new candidate is approved.
export function arrest2FingerAngles(pose,promise=0,grip=1,{review=adminArrestV005Enabled(),fromPose}={}){
    const promisePose=review?poses.pinky:poses.promise;
    const from=promise?(poses[fromPose]??promisePose):grip<1?poses.fist:null;
    const weight=promise||1-grip;
    const target=pose==='promise'?promisePose:poses[pose];
    // Exact endpoints avoid floating-point cancellation at full cue weight.
    if(from&&weight===1)return from;
    return from?target.map((digit,i)=>digit.map((angle,j)=>angle+(from[i][j]-angle)*weight)):target;
}

const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));

export function aimArrest2Arm(T,upper,forearm,wrist,target,weight,elbowPole=null){
    upper.updateWorldMatrix(true,true);
    const origin=upper.getWorldPosition(new T.Vector3());
    const elbow=forearm.getWorldPosition(new T.Vector3());
    const hand=wrist.getWorldPosition(new T.Vector3());
    const a=elbow.distanceTo(origin),b=hand.distanceTo(elbow);
    const delta=target.clone().sub(origin);
    const length=delta.length();
    if(Math.min(a,b,length)<1e-5)return;
    const axis=delta.multiplyScalar(1/length);
    const reach=clamp(length,Math.abs(a-b)+1e-5,a+b-1e-5);
    const parallel=(a*a+reach*reach-b*b)/(2*reach);
    const plane=(elbowPole??elbow).clone().sub(origin);
    plane.addScaledVector(axis,-plane.dot(axis));
    if(plane.lengthSq()<1e-8){
        plane.set(0,0,-1).applyQuaternion(upper.parent.getWorldQuaternion(new T.Quaternion()));
        plane.addScaledVector(axis,-plane.dot(axis));
        if(plane.lengthSq()<1e-8)plane.set(1,0,0).cross(axis);
        if(plane.lengthSq()<1e-8)plane.set(0,1,0).cross(axis);
    }
    const solvedElbow=origin.clone().addScaledVector(axis,parallel)
        .addScaledVector(plane.normalize(),Math.sqrt(Math.max(0,a*a-parallel*parallel)));
    const solvedWrist=origin.clone().addScaledVector(axis,reach);

    function aim(bone,child,endpoint){
        const at=bone.getWorldPosition(new T.Vector3());
        const current=child.getWorldPosition(new T.Vector3()).sub(at).normalize();
        const desired=endpoint.clone().sub(at).normalize();
        if(!desired.lengthSq())return;
        const joint=bone.getWorldQuaternion(new T.Quaternion());
        joint.premultiply(new T.Quaternion().setFromUnitVectors(current,desired));
        const parent=bone.parent.getWorldQuaternion(new T.Quaternion()).invert();
        bone.quaternion.slerp(parent.multiply(joint),weight);
        bone.updateWorldMatrix(false,true);
    }
    aim(upper,forearm,solvedElbow);
    aim(forearm,wrist,solvedWrist);
    return a+b;
}

function basis(T,along,palm){
    const x=along.clone().normalize();
    const y=palm.clone().addScaledVector(x,-palm.dot(x)).normalize();
    const z=x.clone().cross(y).normalize();
    return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
}

function orientPalm(T,wrist,restBasis,along,palm,weight){
    const desired=basis(T,along,palm).multiply(restBasis.clone().invert());
    const parent=wrist.parent.getWorldQuaternion(new T.Quaternion()).invert();
    wrist.quaternion.slerp(parent.multiply(desired),weight);
    wrist.updateWorldMatrix(false,true);
}

// 18-second palms-up accent: twist the wrists only; never shift the elbow or hand position.
export function arrest2PalmUpWeight(seconds){
    return Number.isFinite(seconds)?hold(seconds,[18.02,18.52],.12):0;
}
export function turnArrest2PalmUp(T,wrist,elbow,bindNormal,seconds){
    const weight=arrest2PalmUpWeight(seconds);
    if(!weight||!wrist?.parent||!elbow||!bindNormal)return false;
    const q=wrist.getWorldQuaternion(new T.Quaternion());
    const along=wrist.getWorldPosition(new T.Vector3()).sub(elbow.getWorldPosition(new T.Vector3())).normalize();
    if(along.lengthSq()<.9)return false;
    const up=new T.Vector3(0,1,0);
    const target=up.clone().addScaledVector(along,-up.dot(along));
    const normal=bindNormal.clone().applyQuaternion(q);
    normal.addScaledVector(along,-normal.dot(along));
    if(target.lengthSq()<.035||normal.lengthSq()<.035)return false;
    const angle=Math.atan2(along.dot(normal.clone().cross(target)),normal.dot(target));
    const delta=clamp(angle,-Math.PI*.85,Math.PI*.85)*weight;
    const goal=q.premultiply(new T.Quaternion().setFromAxisAngle(along,delta));
    wrist.quaternion.copy(wrist.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(goal)).normalize();
    wrist.updateWorldMatrix(false,true);
    return true;
}

export function arrest2OutwardArmWeight(seconds){
    return Number.isFinite(seconds)?hold(seconds,[21.34,21.58],.26):0;
}
// Reference 30fps: hold close through 20.8; opens around 21.0; widest ~21.4–21.6.
 // Test choreography: three directional wrist accents, NOT a 270-degree physical spin.
 const outwardRollKeys=[[20.19,0],[20.31,30],[20.44,-36],[20.57,27],[20.72,-39],[20.89,25],[21.15,-42],[21.42,-14],[21.70,0]];
 export function arrest2OutwardRollDegrees(seconds){
    if(!Number.isFinite(seconds)||seconds<=outwardRollKeys[0][0]||seconds>=outwardRollKeys.at(-1)[0])return 0;
    for(let i=1;i<outwardRollKeys.length;i++){
        const [end,to]=outwardRollKeys[i];
        if(seconds<=end){
            const [start,from]=outwardRollKeys[i-1];
            return from+(to-from)*ramp(seconds,start,end);
        }
    }
    return 0;
 }
 export function rollArrest2LeftWrist(T,wrist,elbow,seconds){
    const degrees=arrest2OutwardRollDegrees(seconds);
    if(!degrees||!wrist?.parent||!elbow)return false;
    const axis=wrist.getWorldPosition(new T.Vector3()).sub(elbow.getWorldPosition(new T.Vector3())).normalize();
    if(axis.lengthSq()<.9)return false;
    const swing=new T.Quaternion().setFromAxisAngle(axis,degrees*Math.PI/180);
    const pose=wrist.getWorldQuaternion(new T.Quaternion());
    wrist.quaternion.copy(wrist.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(swing.multiply(pose))).normalize();
    wrist.updateWorldMatrix(false,true);
    return true;
 }
 export function easeArrest2LeftArmOut(T,upper,elbow,wrist,outward,seconds){
    const weight=arrest2OutwardArmWeight(seconds);
    if(!weight||!upper||!elbow||!wrist||!outward)return false;
    const joint=b=>b.getWorldPosition(new T.Vector3());
    const start=joint(upper),bend=joint(elbow),hand=joint(wrist),bind=wrist.getWorldQuaternion(new T.Quaternion());
    const total=start.distanceTo(bend)+bend.distanceTo(hand);
    const side=outward.clone();side.y=0;if(side.lengthSq()<1e-6||total<1e-6)return false;side.normalize();
    const current=hand.clone().sub(start).dot(side);
    // Preserve a take that already flares out. Only supply the missing lateral motion.
    const add=Math.max(0,total*.66-current);if(add<total*.025)return false;
    const target=hand.clone().addScaledVector(side,add);
    const elbowPole=bend.clone().addScaledVector(side,total*.32);
    aimArrest2Arm(T,upper,elbow,wrist,target,weight,elbowPole);
    wrist.quaternion.copy(wrist.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(bind)).normalize();
    wrist.updateWorldMatrix(false,true);
    return true;
}

// Bring the extended pair together without changing the wrist or phalanx lengths.
export function joinArrest2IndexMiddle(T,index,middle,weight,gapRatio=.70){
    const point=bone=>bone.getWorldPosition(new T.Vector3());
    const base=[point(index[0]),point(middle[0])];
    const tips=[index,middle].map(chain=>{
        const last=point(chain[2]);
        return last.clone().add(last.clone().sub(point(chain[1])).multiplyScalar(.75));
    });
    const rays=tips.map((tip,i)=>tip.clone().sub(base[i]));
    const along=rays[0].clone().normalize().add(rays[1].clone().normalize()).normalize();
    const across=base[1].clone().sub(base[0]);
    across.addScaledVector(along,-across.dot(along));
    const width=across.length();
    if(width<1e-6||along.lengthSq()<.9)return;
    across.multiplyScalar(1/width);
    // Leave room between centerlines for the two finger surfaces.
    const gap=tips[1].clone().sub(tips[0]).dot(across);
    const move=Math.max(0,gap-gapRatio*width)*.5;
    if(move<1e-6)return;
    for(const [i,chain] of [index,middle].entries()){
        const ray=rays[i],bone=chain[0];
        const desired=ray.clone().addScaledVector(across,(i===0?1:-1)*Math.min(move,ray.length()*.24)).normalize();
        const swing=new T.Quaternion().setFromUnitVectors(ray.normalize(),desired);
        const local=bone.parent.getWorldQuaternion(new T.Quaternion()).invert()
            .multiply(swing).multiply(bone.getWorldQuaternion(new T.Quaternion()));
        bone.quaternion.slerp(local,weight);
        bone.updateWorldMatrix(false,true);
    }
}


const digits=['親指','人指','中指','薬指','小指'];
const fullwidth='０１２３';

export function createLeniArrest2Fix(T,rig,{correctNeck=true,gunGap=.70,pinkySide='right'}={}){
    const find=name=>rig.getObjectByName(name)??rig.getObjectByName(name.normalize('NFKC'))??rig.skeleton?.bones.find(b=>b.name.normalize('NFKC')===name.normalize('NFKC'));
    const neck=correctNeck?find('首'):null;
    const pelvis=find('腰')??find('下半身');
    const restNeck=neck?.quaternion.clone();
    const euler=new T.Euler(0,0,0,'YXZ');
    const corrections=[];
    rig.updateWorldMatrix(true,true);
    for(const [side,letter] of [['right','右'],['left','左']]){
        const upper=find(letter+'腕'),elbow=find(letter+'ひじ'),wrist=find(letter+'手首'),hip=find(letter+'足')??find(letter+'足D');
        const chains=digits.map((name,i)=>Array.from({length:3},(_,j)=>
            find(letter+name+fullwidth[j+(i===0?0:1)])));
        if(!upper||!elbow||!wrist||!hip||chains.some(finger=>finger.some(n=>!n)))continue;
        const point=node=>node.getWorldPosition(new T.Vector3());
        const along=point(chains[2][0]).sub(point(wrist)).normalize();
        const across=point(chains[1][0]).sub(point(chains[4][0])).normalize();
        const palm=across.clone().cross(along).normalize()
            .multiplyScalar(side==='right'?1:-1);
        const inverse=wrist.getWorldQuaternion(new T.Quaternion()).invert();
        const restBasis=basis(T,along.clone().applyQuaternion(inverse),palm.clone().applyQuaternion(inverse));
        const fingers=chains.map((chain,digit)=>chain.map((bone,i)=>{
            const ray=i<2?point(chain[i+1]).sub(point(bone)):point(bone).sub(point(chain[i-1]));
            let axis=ray.normalize().cross(palm).normalize();
            if(axis.lengthSq()<1e-6)axis=along.clone().cross(palm);
            const inverse=bone.getWorldQuaternion(new T.Quaternion()).invert();
            axis.applyQuaternion(inverse);
            const spread=i===0&&(digit===0||digit===4)
                ?ray.cross(across).normalize().multiplyScalar(digit===0?1:-1).applyQuaternion(inverse)
                :null;
            return {bone,axis,spread,rest:bone.quaternion.clone()};
        }));
        corrections.push({side,upper,elbow,wrist,hip,restBasis,fingers});
    }
    function apply(seconds){
        if(neck&&restNeck){
            const delta=restNeck.clone().invert().multiply(neck.quaternion);
            euler.setFromQuaternion(delta);
            // The captured neck has a 41° median forward offset. Preserve the
            // original sideways tilt and turn while correcting that bias.
            if(euler.x>0)euler.x=Math.min(.28,euler.x-Math.min(T.MathUtils.degToRad(34),euler.x*.78));
            neck.quaternion.copy(restNeck).multiply(new T.Quaternion().setFromEuler(euler));
        }
        if(!pelvis)return;
        rig.updateMatrixWorld(true);
        const core=pelvis.getWorldQuaternion(new T.Quaternion());
        const up=new T.Vector3(0,1,0).applyQuaternion(core);
        const forward=new T.Vector3(0,0,1).applyQuaternion(core);
        for(const part of corrections){
            if(arrest2PalmUpWeight(seconds))turnArrest2PalmUp(T,part.wrist,part.elbow,new T.Vector3(0,1,0).applyQuaternion(part.restBasis),seconds);
            const cue=arrest2HandCue(seconds,part.side,{pinkySide});
            if(!cue)continue;
            if(cue.pose==='outwardShaka'){
                const other=corrections.find(p=>p.side==='right');
                const outward=other?part.upper.getWorldPosition(new T.Vector3()).sub(other.upper.getWorldPosition(new T.Vector3())):new T.Vector3(1,0,0).applyQuaternion(core);
                easeArrest2LeftArmOut(T,part.upper,part.elbow,part.wrist,outward,seconds);
                rollArrest2LeftWrist(T,part.wrist,part.elbow,seconds);
            }
            if(cue.pose==='waist'){
                const hip=part.hip.getWorldPosition(new T.Vector3());
                const pelvisPoint=pelvis.getWorldPosition(new T.Vector3());
                const outside=hip.clone().sub(pelvisPoint);
                outside.addScaledVector(up,-outside.dot(up)).addScaledVector(forward,-outside.dot(forward));
                if(outside.lengthSq()<1e-7)outside.set(part.side==='right'?-1:1,0,0).applyQuaternion(core);
                outside.normalize();
                const arm=part.upper.getWorldPosition(new T.Vector3())
                    .distanceTo(part.elbow.getWorldPosition(new T.Vector3()));
                const target=hip.clone().addScaledVector(outside,arm*.28)
                    .addScaledVector(up,arm*.48).addScaledVector(forward,-arm*.26);
                aimArrest2Arm(T,part.upper,part.elbow,part.wrist,target,cue.weight);
                const direction=up.clone().negate().addScaledVector(forward,-.14);
                orientPalm(T,part.wrist,part.restBasis,direction,outside,cue.weight);
            }
            const bends=arrest2FingerAngles(cue.pose,cue.promise,cue.grip,{fromPose:cue.fromPose});
            const shaka=cue.pose==='outwardShaka'||cue.fromPose==='outwardShaka';
            const promise=cue.pose==='promise'||cue.pose==='outwardShaka'?1:cue.promise??0;
            part.fingers.forEach((chain,i)=>chain.forEach(({bone,axis,spread,rest},j)=>{
                const target=rest.clone().multiply(new T.Quaternion().setFromAxisAngle(axis,bends[i][j]));
                if(spread&&promise&&(shaka||!adminArrestV005Enabled()||i!==0))target.multiply(new T.Quaternion().setFromAxisAngle(spread,promise*(i===0?.26:.17)));
                if(cue.weight>=1-1e-8)bone.quaternion.copy(target);else bone.quaternion.slerp(target,cue.weight);
            }));
            if(cue.pose==='threeFinger'){
                const [index,middle]=part.fingers.slice(1,3).map(chain=>chain.map(({bone})=>bone));
                joinArrest2IndexMiddle(T,index,middle,cue.weight,gunGap);
            }
        }
        rig.updateMatrixWorld(true);
    }
    apply.mappedHands=corrections.length;
    return apply;
}

export function fixUsagiArrest2Waist(T,rig,arm,side,weight){
    const target=rig.localToWorld(new T.Vector3(side==='right'?-.425:.425,.40,.035));
    aimArrest2Arm(T,...arm.bones,target,weight);
    const wrist=arm.bones[2], rotation=rig.getWorldQuaternion(new T.Quaternion());
    const restBasis=basis(T,new T.Vector3(0,-1,0),new T.Vector3(0,0,1));
    const down=new T.Vector3(0,-1,-.15).applyQuaternion(rotation);
    const outward=new T.Vector3(side==='right'?-1:1,0,0).applyQuaternion(rotation);
    orientPalm(T,wrist,restBasis,down,outward,weight);
}

export function fixUsagiArrest2Whistle(T,shell,arm,weight){
    const face=shell.shell;
    // Stay beside the mouth and leave room for the rounded hand mesh.
    const x=.23,y=.91,scale=face.scale.y;
    const z=(shell.frontAt(x*scale,y*scale)??0)/scale+.17;
    const target=face.localToWorld(new T.Vector3(x,y,z));
    aimArrest2Arm(T,...arm.bones,target,weight);
    const rotation=face.getWorldQuaternion(new T.Quaternion());
    const along=new T.Vector3(-.64,1,0).applyQuaternion(rotation);
    const palm=new T.Vector3(0,0,-1).applyQuaternion(rotation);
    const restBasis=basis(T,new T.Vector3(0,-1,0),new T.Vector3(0,0,1));
    orientPalm(T,arm.bones[2],restBasis,along,palm,weight);
}
