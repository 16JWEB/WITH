// Preview-only skin deformation. The live rig and the face UVs are unchanged.
export function createPreviewNeck(T,group,shell){
    const body=shell.getObjectByName('Sculpted seamless head and body');
    const ears=shell.children.filter(node=>node.name.startsWith('Ear ')||node.children.some(child=>child.name.startsWith('Ear ')))
        .map(node=>({node,position:node.position.clone(),rotation:node.quaternion.clone()}));
    const geometry=body.geometry;
    const position=geometry.attributes.position,normal=geometry.attributes.normal;
    const source=position.array.slice(),sourceNormals=normal.array.slice();
    const yAxis=new T.Vector3(0,1,0),zAxis=new T.Vector3(0,0,1);
    const pivot=new T.Vector3(0,.642/shell.scale.y,.075/shell.scale.y);
    // Keep the complete face rigid. Blend through more of the torso below the chin.
    const weightAt=(height)=>step(height,.39,.655);
    const twistAt=(height)=>step(height,.36,.62);
    const chest=new T.Quaternion(),head=new T.Quaternion(),q=new T.Quaternion(),identity=new T.Quaternion();
    const v=new T.Vector3(),n=new T.Vector3();
    const clamp=T.MathUtils.clamp, step=T.MathUtils.smoothstep;
    function transform(point,blendY){
        q.copy(identity).slerp(chest,twistAt(blendY));
        point.applyQuaternion(q);
        q.copy(identity).slerp(head,weightAt(blendY));
        point.sub(pivot).applyQuaternion(q).add(pivot);
        return point;
    }
    function apply(twist,yaw,roll){
        chest.setFromAxisAngle(yAxis,twist);
        head.setFromAxisAngle(zAxis,clamp(roll,-.60,.60))
            .multiply(new T.Quaternion().setFromAxisAngle(yAxis,clamp(yaw,-.5,.5)));
        const scale=shell.scale.y;
        for(let i=0,j=0;i<position.count;i++,j+=3){
            const y=source[j+1],blendY=y*scale;
            v.set(source[j],y,source[j+2]);
            transform(v,blendY);
            position.setXYZ(i,v.x,v.y,v.z);
            n.set(sourceNormals[j],sourceNormals[j+1],sourceNormals[j+2])
                .applyQuaternion(q.copy(identity).slerp(chest,twistAt(blendY)))
                .applyQuaternion(q.copy(identity).slerp(head,weightAt(blendY)));
            normal.setXYZ(i,n.x,n.y,n.z);
        }
        position.needsUpdate=true;
        geometry.computeVertexNormals();
        body.frustumCulled=false;
        for(const {node,position,rotation} of ears){
            node.position.copy(transform(position.clone(),position.y*scale));
            node.quaternion.copy(head).multiply(chest).multiply(rotation);
        }
    }
    function tip(){
        const local=transform(new T.Vector3(0,1.17/shell.scale.y,.03),1.17);
        return group.worldToLocal(shell.localToWorld(local));
    }
    function headPose(center,rotation){
        center.set(0,.92/shell.scale.y,0);
        transform(center,.92).multiply(shell.scale).add(shell.position);
        rotation.copy(head).multiply(chest);
    }
    return {apply,tip,headPose};
}
