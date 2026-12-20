// Semantic attachments share one bind-space contract. A fitted accessory
// declares its slot or an explicit canonical joint; the live joint supplies
// the animated transform. Existing skinned meshes keep their own skin.
const slots={head:'head',face:'head',hair:'head',neck:'neck',top:'chest',chest:'chest',back:'pelvis',bottom:'pelvis'};
function attachmentJoint(node){
    const {danceJoint,danceAttachment,danceSide}=node.userData;
    if(danceJoint)return danceJoint;
    if(danceSide==='L'||danceSide==='R'){
        if(danceAttachment==='hands')return 'hand'+danceSide;
        if(danceAttachment==='feet')return 'foot'+danceSide;
    }
    return slots[danceAttachment];
}
export function bindDanceAttachments(T,rig,mapping,options={}){
    const bound=new Map(),bindFrames=new Map();
    rig.updateWorldMatrix(true,true);
    const inverseRig=rig.matrixWorld.clone().invert();
    for(const [key,joint] of Object.entries(mapping)){
        if(joint?.isObject3D)bindFrames.set(key,inverseRig.clone().multiply(joint.matrixWorld).invert());
    }
    const garments=options.deformGarments===false?null:bindGarmentSurfaces(T,rig,mapping,bindFrames);
    function sync(){
        garments?.sync();
        for(const node of rig.children.slice()){
            if(bound.has(node)||node.isBone||node.isSkinnedMesh)continue;
            const key=attachmentJoint(node),joint=mapping[key],inverseBind=bindFrames.get(key);
            if(!joint||!inverseBind||joint===rig||joint===node)continue;
            const rest={position:node.position.clone(),quaternion:node.quaternion.clone(),scale:node.scale.clone(),parent:rig,joint};
            node.updateMatrix();
            const local=inverseBind.clone().multiply(node.matrix);
            joint.add(node);
            local.decompose(node.position,node.quaternion,node.scale);
            node.updateMatrixWorld(true);
            bound.set(node,rest);
        }
    }
    sync();
    return {sync,deform(){garments?.deform();},dispose(){
        garments?.dispose();
        for(const [node,rest] of bound){
            if(node.parent!==rest.joint)continue;
            rest.parent.add(node);
            node.position.copy(rest.position);node.quaternion.copy(rest.quaternion);node.scale.copy(rest.scale);
        }
        bound.clear();
        rig.updateWorldMatrix(true,true);
    }};
}


// Standalone fitted garment meshes can be enrolled without a separate motion
// file. Measure influences in rest space once, then use the live joint frames.
// Authored SkinnedMesh garments already have weights and are left intact.
function bindGarmentSurfaces(T,rig,mapping,inverseBind){
    const garments=new Map(),points=new Map(),segments=[];
    for(const [key,matrix] of inverseBind){
        if(key.startsWith('Thumb')||key.startsWith('Index')||key.startsWith('Middle')||
           key.startsWith('Ring')||key.startsWith('Pinky'))continue;
        points.set(key,new T.Vector3().setFromMatrixPosition(matrix.clone().invert()));
    }
    const edges=[['pelvis','chest'],['chest','neck'],['neck','head']];
    for(const side of ['L','R']){
        edges.push(['chest','upperArm'+side],['upperArm'+side,'lowerArm'+side],
            ['lowerArm'+side,'hand'+side],['pelvis','thigh'+side],
            ['thigh'+side,'shin'+side],['shin'+side,'foot'+side]);
    }
    for(const [a,b] of edges){
        if(!points.has(a)||!points.has(b))continue;
        const start=points.get(a),end=points.get(b),ray=end.clone().sub(start),length2=ray.lengthSq();
        if(length2>1e-10)segments.push({a,b,start,ray,length2});
    }
    if(!segments.length)return null;
    const v=new T.Vector3(),q=new T.Vector3(),out=new T.Vector3(),normal=new T.Vector3();
    function weightsAt(p,allowed){
        const candidates=[];
        for(const segment of segments){
            if(allowed&&(!allowed.has(segment.a)||!allowed.has(segment.b)))continue;
            const t=T.MathUtils.clamp(q.copy(p).sub(segment.start).dot(segment.ray)/segment.length2,0,1);
            const distance=p.distanceToSquared(q.copy(segment.start).addScaledVector(segment.ray,t));
            candidates.push({segment,t,distance});
        }
        candidates.sort((a,b)=>a.distance-b.distance);
        const influences=new Map();
        for(const {segment,t,distance} of candidates.slice(0,2)){
            const w=1/Math.max(1e-8,distance+segment.length2*.015);
            influences.set(segment.a,(influences.get(segment.a)??0)+w*(1-t));
            influences.set(segment.b,(influences.get(segment.b)??0)+w*t);
        }
        const sum=Array.from(influences.values()).reduce((a,b)=>a+b,0);
        return Array.from(influences).filter(([,w])=>w>1e-8).map(([key,w])=>[key,w/sum]);
    }
    function sync(){
        rig.updateWorldMatrix(true,true);
        const rootInverse=rig.matrixWorld.clone().invert();
        for(const root of rig.children){
            if(root.userData.danceAttachment!=='costume')continue;
            const allowed=Array.isArray(root.userData.danceSkinJoints)?new Set(root.userData.danceSkinJoints):null;
            root.traverse(mesh=>{
                if(!mesh.isMesh||mesh.isSkinnedMesh||garments.has(mesh)||!mesh.geometry?.attributes.position)return;
                const rest=mesh.geometry,copy=rest.clone(),toRig=rootInverse.clone().multiply(mesh.matrixWorld);
                const source=rest.attributes.position,weights=Array.from({length:source.count},(_,i)=>weightsAt(v.fromBufferAttribute(source,i).applyMatrix4(toRig),allowed));
                if(weights.some(list=>!list.length)){copy.dispose();return;}
                mesh.geometry=copy;
                garments.set(mesh,{root,rest,copy,toRig,weights});
            });
        }
    }
    function deform(){
        if(!garments.size)return;
        rig.updateWorldMatrix(true,true);
        for(const [mesh,{root,rest,copy,toRig,weights}] of garments){
            if(root.parent!==rig||mesh.geometry!==copy)continue;
            const toMesh=mesh.matrixWorld.clone().invert();
            const transforms=new Map();
            for(const [key,joint] of Object.entries(mapping)){
                if(inverseBind.has(key)&&joint?.isObject3D){
                    const matrix=toMesh.clone().multiply(joint.matrixWorld).multiply(inverseBind.get(key)).multiply(toRig);
                    transforms.set(key,{matrix,normal:new T.Matrix3().getNormalMatrix(matrix)});
                }
            }
            const dst=copy.attributes.position,n=copy.attributes.normal;
            for(let i=0;i<weights.length;i++){
                out.set(0,0,0);normal.set(0,0,0);
                v.fromBufferAttribute(rest.attributes.position,i);
                for(const [key,w] of weights[i]){
                    const transform=transforms.get(key);
                    out.addScaledVector(q.copy(v).applyMatrix4(transform.matrix),w);
                    if(n&&rest.attributes.normal)normal.addScaledVector(q.fromBufferAttribute(rest.attributes.normal,i).applyMatrix3(transform.normal),w);
                }
                dst.setXYZ(i,out.x,out.y,out.z);
                if(n){normal.normalize();n.setXYZ(i,normal.x,normal.y,normal.z);}
            }
            dst.needsUpdate=true;if(n)n.needsUpdate=true;
        }
    }
    return {sync,deform,dispose(){
        for(const [mesh,{rest,copy}] of garments){
            if(mesh.geometry===copy)mesh.geometry=rest;
            copy.dispose();
        }
        garments.clear();
    }};
}
