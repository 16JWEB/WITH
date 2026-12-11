const waistSections=[[0,6.18],[9.95,13.25]];
const threeFingerSections=[[6.96,9.65],[26.42,39.60]];
const pinky=[13.54,17.18];

function phase(t,[start,end],fade=.1){
    if(t<start||t>=end)return 0;
    const u=Math.min(1,(t-start)/fade,(end-t)/fade);
    return u*u*(3-2*u);
}

export function arrest2HandCue(seconds,side){
    const sweepWeight=Math.max(...threeFingerSections.map(section=>phase(seconds,section)));
    if(sweepWeight)return {pose:'threeFinger',weight:sweepWeight};
    const pinkyWeight=side==='right'?phase(seconds,pinky,.065):0;
    if(pinkyWeight)return {pose:'pinky',weight:pinkyWeight};
    const waist=Math.max(...waistSections.map((section,i)=>
        i===0&&seconds>=0&&seconds<section[0]+.1?1:phase(seconds,section)));
    return waist?{pose:'waist',weight:waist}:null;
}

export function arrest2FingerAngles(pose){
    return Array.from({length:5},(_,i)=>{
        if(pose==='waist')return [.20,.29,.22];
        const straight=pose==='threeFinger'?i<3:i===4;
        return straight?[.035,.045,.035]:[i===0?.44:1.02,1.22,.85];
    });
}

const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));

export function aimArrest2Arm(T,upper,forearm,wrist,target,weight){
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
    const plane=elbow.clone().sub(origin);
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

const digits=['親指','人指','中指','薬指','小指'];
const fullwidth='０１２３';

export function createLeniArrest2Fix(T,rig){
    const find=name=>rig.getObjectByName(name);
    const neck=find('首');
    const pelvis=find('腰');
    const restNeck=neck?.quaternion.clone();
    const euler=new T.Euler(0,0,0,'YXZ');
    const corrections=[];
    rig.updateWorldMatrix(true,true);
    for(const [side,letter] of [['right','右'],['left','左']]){
        const upper=find(letter+'腕'),elbow=find(letter+'ひじ'),wrist=find(letter+'手首'),hip=find(letter+'足');
        const chains=digits.map((name,i)=>Array.from({length:3},(_,j)=>
            find(letter+name+fullwidth[j+(i===0?0:1)])));
        if(!upper||!elbow||!wrist||!hip||chains.some(finger=>finger.some(n=>!n)))continue;
        const point=node=>node.getWorldPosition(new T.Vector3());
        const along=point(chains[2][0]).sub(point(wrist)).normalize();
        const palm=point(chains[1][0]).sub(point(chains[4][0])).cross(along).normalize()
            .multiplyScalar(side==='right'?1:-1);
        const inverse=wrist.getWorldQuaternion(new T.Quaternion()).invert();
        const restBasis=basis(T,along.clone().applyQuaternion(inverse),palm.clone().applyQuaternion(inverse));
        const fingers=chains.map(chain=>chain.map((bone,i)=>{
            const ray=i<2?point(chain[i+1]).sub(point(bone)):point(bone).sub(point(chain[i-1]));
            let axis=ray.normalize().cross(palm).normalize();
            if(axis.lengthSq()<1e-6)axis=along.clone().cross(palm);
            axis.applyQuaternion(bone.getWorldQuaternion(new T.Quaternion()).invert());
            return {bone,axis,rest:bone.quaternion.clone()};
        }));
        corrections.push({side,upper,elbow,wrist,hip,restBasis,fingers});
    }
    return function apply(seconds){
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
            const cue=arrest2HandCue(seconds,part.side);
            if(!cue)continue;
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
            const bends=arrest2FingerAngles(cue.pose);
            part.fingers.forEach((chain,i)=>chain.forEach(({bone,axis,rest},j)=>{
                const target=rest.clone().multiply(new T.Quaternion().setFromAxisAngle(axis,bends[i][j]));
                bone.quaternion.slerp(target,cue.weight);
            }));
        }
        rig.updateMatrixWorld(true);
    };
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
