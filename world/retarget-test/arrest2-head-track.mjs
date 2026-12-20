const frameCount=2472,fps=60,joints=2,headerBytes=12;
let request;

export function decodeArrest2Head(bytes){
    const view=new DataView(bytes);
    if(view.byteLength!==headerBytes+frameCount*joints*8||view.getUint32(0)!==0x57485131||
        view.getUint32(4,true)!==frameCount||view.getUint16(8,true)!==fps||view.getUint16(10,true)!==joints){
        throw Error('Invalid Arrest neck/head track');
    }
    const values=new Int16Array(bytes,headerBytes);
    for(let i=0;i<values.length;i+=4){
        const norm=Math.hypot(values[i],values[i+1],values[i+2],values[i+3]);
        if(Math.abs(norm-32767)>2)throw Error('Invalid Arrest neck/head rotation');
    }
    return values;
}

export function loadArrest2Head(){
    return request??=(fetch(new URL('../assets/motion/arrest-v003-neck-head.motion?v=pmx-head1',import.meta.url))
        .then(response=>{if(!response.ok)throw Error('Arrest neck/head track unavailable');return response.arrayBuffer();})
        .then(decodeArrest2Head).catch(error=>{request=null;throw error;}));
}

export function bindArrest2Head(T,rig,values,mapping=null){
    if(mapping){
        const {neck,head,upperArmL,upperArmR,pelvis}=mapping;
        const position=bone=>bone.getWorldPosition(new T.Vector3());
        const across=position(upperArmL).sub(position(upperArmR)).normalize();
        const up=position(head).sub(position(pelvis));
        up.addScaledVector(across,-up.dot(across)).normalize();
        const forward=across.clone().cross(up).normalize();
        const basis=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(across,up,forward));
        const channels=[neck,head].map(bone=>{
            const change=bone.getWorldQuaternion(new T.Quaternion()).invert().multiply(basis);
            return {bone,rest:bone.quaternion.clone(),change,inverse:change.clone().invert()};
        });
        return sampleHead(T,values,channels,neck);
    }
    const vroid=!!rig.getObjectByName('J_Bip_C_Hips');
    let skeleton=vroid?rig.getObjectByName('Body')?.skeleton:rig.skeleton;
    if(!skeleton)rig.traverse(node=>{if(!skeleton&&node.isSkinnedMesh)skeleton=node.skeleton;});
    if(!skeleton)throw Error('PMX neck/head rig unavailable');
    const named=new Map(skeleton.bones.map(bone=>[bone.name.normalize('NFKC'),bone]));
    const bind=new Map(skeleton.bones.map((bone,i)=>[bone,skeleton.boneInverses[i].clone().invert()]));
    const neck=named.get(vroid?'J_Bip_C_Neck':'首'),head=named.get(vroid?'J_Bip_C_Head':'頭'),
        left=named.get(vroid?'J_Bip_L_UpperArm':'左腕'),right=named.get(vroid?'J_Bip_R_UpperArm':'右腕');
    const hips=vroid?named.get('J_Bip_C_Hips'):named.get('腰')??named.get('下半身');
    if(!neck||!head||!left||!right||!hips||!bind.has(neck.parent)||!bind.has(head.parent)){
        throw Error('PMX neck/head bind pose incomplete');
    }
    const Q=()=>new T.Quaternion(),V=()=>new T.Vector3();
    const point=bone=>V().setFromMatrixPosition(bind.get(bone));
    const across=point(left).sub(point(right)).normalize();
    const up=point(head).sub(point(hips));
    up.addScaledVector(across,-up.dot(across)).normalize();
    const forward=across.clone().cross(up).normalize();
    if(Math.min(across.lengthSq(),up.lengthSq(),forward.lengthSq())<.9)throw Error('PMX head basis invalid');
    // BVH deltas use shared rest axes. Change basis before applying to native bone channels.
    const basis=Q().setFromRotationMatrix(new T.Matrix4().makeBasis(across,up,forward));
    const bindRotation=bone=>Q().setFromRotationMatrix(new T.Matrix4().extractRotation(bind.get(bone)));
    const channels=[neck,head].map(bone=>{
        const restFrame=bindRotation(bone);
        const rest=bindRotation(bone.parent).invert().multiply(restFrame);
        const change=restFrame.invert().multiply(basis);
        return {bone,rest,change,inverse:change.clone().invert()};
    });
    return sampleHead(T,values,channels,neck);
}

function sampleHead(T,values,channels,neck){
    const a=new T.Quaternion(),b=new T.Quaternion();
    return seconds=>{
        const frame=Math.max(0,Math.min(frameCount-1,seconds*fps));
        const lo=Math.floor(frame),hi=Math.min(lo+1,frameCount-1),u=frame-lo;
        for(let index=0;index<channels.length;index++){
            const {bone,rest,change,inverse}=channels[index];
            a.fromArray(values,(lo*joints+index)*4).normalize();
            b.fromArray(values,(hi*joints+index)*4).normalize();
            a.slerp(b,u);
            bone.quaternion.copy(rest).multiply(change).multiply(a).multiply(inverse).normalize();
        }
        neck.updateWorldMatrix(false,true);
    };
}
