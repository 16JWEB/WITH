import {bindShellClearance} from './dance-surface-constraints.mjs?v=retarget-410';
// A rigid shell with articulated limbs has no spine in the source scene.
// Add temporary joints at the actual attachment points and drive its surface
// from those joints. No time, character, or motion data belongs here.
const liveBindings=new WeakMap();
export const articulatedMapping=rig=>liveBindings.get(rig)?.mapping;

export function bindArticulatedSkeleton(T,rig,parts,body){
    if(liveBindings.has(rig))throw Error('Articulated rig already bound');
    const V=()=>new T.Vector3();
    const mapping={pelvis:rig};
    const children=rig.children.slice();
    const midpoint=key=>parts[0][key].group.position.clone().lerp(parts[1][key].group.position,.5);
    const hip=midpoint('leg'),shoulder=midpoint('arm');
    const segment=Math.max(.001,shoulder.distanceTo(hip));
    const surface=body?.geometry?.attributes.position&&body.parent===rig&&!body.isSkinnedMesh?body:null;
    const source=surface?.geometry;
    if(source&&!source.boundingBox)source.computeBoundingBox();
    const top=source?source.boundingBox.max.y*surface.scale.y+surface.position.y:shoulder.y+segment;
    const neckHeight=Math.max(segment*.1,(top-shoulder.y)*.12);
    function joint(parent,offset){
        const bone=new T.Bone();
        bone.position.copy(offset);
        parent.add(bone);
        return bone;
    }
    const spine=joint(rig,hip);
    const chest=joint(spine,shoulder.clone().sub(hip));
    const neck=joint(chest,V().set(0,neckHeight,0));
    const head=joint(neck,V().set(0,Math.max(segment*.2,(top-shoulder.y-neckHeight)*.45),0));
    Object.assign(mapping,{chest,neck,head});
    const socket=new T.Group();
    socket.position.copy(shoulder).negate();
    chest.add(socket);
    for(const {s,arm,leg,hand} of parts){
        socket.add(arm.group);
        for(const [i,key] of ['upperArm','lowerArm','hand'].entries())mapping[key+s.side]=arm.bones[i];
        for(const [i,key] of ['thigh','shin','foot'].entries())mapping[key+s.side]=leg.bones[i];
        for(const digit of hand.digits){
            const name=digit.name[0].toUpperCase()+digit.name.slice(1);
            digit.bones.forEach((bone,i)=>mapping[name+(i+1)+s.side]=bone);
        }
    }
    const neckRest=shoulder.clone().add(neck.position);
    const faceMount=new T.Group();
    faceMount.position.copy(neckRest).add(head.position).negate();
    head.add(faceMount);
    for(const node of children){
        if(node!==surface&&node.parent===rig&&node.position.y>neckRest.y&&!node.isLight&&!node.isAudio)
            faceMount.add(node);
    }
    rig.updateMatrixWorld(true);
    const clearArms=bindShellClearance(T,surface,parts,socket);
    const geometry=source?.clone();
    if(surface)surface.geometry=geometry;
    const base=source?.attributes.position,normal=source?.attributes.normal;
    const weights=new Float32Array(base?.count??0);
    const worldToRig=new T.Matrix4(),torso=new T.Matrix4(),face=new T.Matrix4();
    const a=V(),b=V();
    for(let i=0;i<weights.length;i++){
        const y=a.fromBufferAttribute(base,i).applyMatrix4(surface.matrix).y;
        weights[i]=T.MathUtils.smoothstep(y,shoulder.y,neckRest.y+segment*.4);
    }
    function sync(){
        if(!geometry||surface.geometry!==geometry)return;
        clearArms?.();
        updateSkin();
    }
    function updateSkin(){
        if(!geometry||surface.geometry!==geometry)return;
        rig.updateWorldMatrix(true,true);
        worldToRig.copy(rig.matrixWorld).multiply(surface.matrix).invert();
        torso.multiplyMatrices(worldToRig,socket.matrixWorld).multiply(surface.matrix);
        face.multiplyMatrices(worldToRig,faceMount.matrixWorld).multiply(surface.matrix);
        const dst=geometry.attributes.position,n=geometry.attributes.normal;
        for(let i=0;i<base.count;i++){
            a.fromBufferAttribute(base,i);
            b.copy(a).applyMatrix4(face);
            a.applyMatrix4(torso).lerp(b,weights[i]);
            dst.setXYZ(i,a.x,a.y,a.z);
            if(!normal)continue;
            a.fromBufferAttribute(normal,i);
            b.copy(a).transformDirection(face);
            a.transformDirection(torso).lerp(b,weights[i]).normalize();
            n.setXYZ(i,a.x,a.y,a.z);
        }
        dst.needsUpdate=true;
        if(n)n.needsUpdate=true;
    }
    function reset(){
        for(const node of [spine,chest,neck,head])node.quaternion.identity();
    }
    function dispose(){
        if(!liveBindings.delete(rig))return;
        for(const node of [...socket.children,...faceMount.children])rig.add(node);
        spine.removeFromParent();
        const order=new Map(children.map((node,i)=>[node,i]));
        rig.children.sort((a,b)=>(order.get(a)??children.length)-(order.get(b)??children.length));
        if(surface&&surface.geometry===geometry)surface.geometry=source;
        geometry?.dispose();
        rig.updateMatrixWorld(true);
    }
    const binding={mapping,spine,chest,neck,head,sync,updateSkin,reset,dispose};
    liveBindings.set(rig,binding);
    return binding;
}
