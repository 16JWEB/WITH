import {createStandingSoleSampler} from './firestarter-standing-soles.mjs?v=retarget-420';
import {resolveDanceSkeleton} from './shared-dance-retarget.mjs?v=retarget-420';

// Run after every authored layer. Move the visual carrier only if a measured
// sole would penetrate the terrain. Never pull a swing foot or a jump down.
export function bindDanceFloor(T,pose,{original,floorRoot,groundHeightAt},profile){
    if(typeof groundHeightAt!=='function')return pose;
    const {mapping:m}=resolveDanceSkeleton(original,profile.mapping);
    const carrier=m.pelvis===original?original:floorRoot??original.parent;
    if(!carrier?.parent||!m.footL||!m.footR)return pose;
    const feet=[m.footL,m.footR];
    const sole=createStandingSoleSampler(T,original,feet.map(ankle=>({ankle})),{syncAttachedBind:true,includeEdges:true});
    if(!sole)return pose;
    const world=new T.Vector3(),offset=new T.Vector3();
    function clear(){
        carrier.position.sub(offset);
        offset.set(0,0,0);
        carrier.updateWorldMatrix(true,true);
    }
    function apply(seconds){
        clear();
        play(seconds);
        carrier.updateWorldMatrix(true,true);
        let depth=0;
        for(const [i,foot] of feet.entries()){
            foot.getWorldPosition(world);
            const floor=groundHeightAt(world.x,world.z),height=sole(i);
            if(Number.isFinite(floor)&&Number.isFinite(height))depth=Math.max(depth,floor-height);
        }
        if(depth<1e-6)return;
        carrier.getWorldPosition(world);
        world.y+=depth;
        offset.copy(carrier.parent.worldToLocal(world)).sub(carrier.position);
        carrier.position.add(offset);
        carrier.updateMatrixWorld(true);
    }
    const play=pose.apply.bind(pose),dispose=pose.dispose.bind(pose);
    pose.apply=apply;
    pose.dispose=()=>{clear();dispose();carrier.updateMatrixWorld(true);};
    return pose;
}

// Measure the horizontal outline of a continuous torso in its own bind space.
// Project each segment onto the reachable part of that outline. The end of
// each link remains exactly one measured link length from its parent.
export function bindShellClearance(T,surface,parts,torsoFrame){
    if(!surface?.geometry?.attributes?.position)return null;
    const V=()=>new T.Vector3(),Q=()=>new T.Quaternion();
    const points=surface.geometry.attributes.position;
    const bounds=new T.Box3().setFromBufferAttribute(points);
    const height=bounds.max.y-bounds.min.y;
    if(!(height>0))return null;
    const count=64,bands=Array.from({length:count},()=>new T.Box3());
    const level=y=>T.MathUtils.clamp((y-bounds.min.y)/height*(count-1),0,count-1);
    const v=V();
    for(let i=0;i<points.count;i++){
        v.fromBufferAttribute(points,i);
        bands[Math.round(level(v.y))].expandByPoint(v);
    }
    const rings=bands.map((box,i)=>{
        if(box.isEmpty())box=bands.filter(b=>!b.isEmpty()).reduce((a,b)=>
            Math.abs(level(a.min.y)-i)<Math.abs(level(b.min.y)-i)?a:b);
        return {center:box.getCenter(V()),radius:box.getSize(V()).multiplyScalar(.5)};
    });
    const inverse=new T.Matrix4(),toWorld=new T.Matrix4();
    const point=b=>b.getWorldPosition(V()).applyMatrix4(inverse);
    const arms=parts.map(({arm,hand,s})=>{
        const [upper,elbow,wrist]=arm.bones;
        const widths=hand.digits.map(d=>d.bones[0].getWorldPosition(V()).distanceTo(wrist.getWorldPosition(V())));
        const scale=Math.max(.0001,Math.abs(surface.getWorldScale(V()).x));
        return {upper,elbow,wrist,side:s.sign,radius:Math.max(...widths)/scale};
    });
    function project(origin,desired,length,side,pad){
        const ray=desired.clone().sub(origin);
        if(ray.lengthSq()<1e-10)return desired;
        ray.setLength(length);
        const target=origin.clone().add(ray);
        for(let step=0;step<4;step++){
            const f=level(target.y),i=Math.floor(f),a=rings[i],b=rings[Math.min(count-1,i+1)];
            const center=a.center.clone().lerp(b.center,f-i),radius=a.radius.clone().lerp(b.radius,f-i);
            const dz=(target.z-center.z)/(radius.z+pad);
            const boundary=(radius.x+pad)*Math.sqrt(Math.max(0,1-dz*dz));
            const missing=boundary-side*(target.x-center.x);
            if(missing<=1e-5)break;
            target.x+=side*missing;
            const delta=target.clone().sub(origin);
            if(delta.lengthSq()<1e-9)delta.set(side,0,0);
            target.copy(origin).add(delta.setLength(length));
        }
        return target;
    }
    function orient(node,child,target){
        const p=node.getWorldPosition(V());
        const current=child.getWorldPosition(V()).sub(p).normalize();
        const desired=target.clone().applyMatrix4(toWorld).sub(p).normalize();
        const delta=Q().setFromUnitVectors(current,desired);
        const world=delta.multiply(node.getWorldQuaternion(Q()));
        node.quaternion.copy(node.parent.getWorldQuaternion(Q()).invert().multiply(world)).normalize();
        node.updateWorldMatrix(false,true);
    }
    return ()=>{
        torsoFrame.updateWorldMatrix(true,true);
        toWorld.multiplyMatrices(torsoFrame.matrixWorld,surface.matrix);
        inverse.copy(toWorld).invert();
        for(const {upper,elbow,wrist,side,radius} of arms){
            const a=point(upper),b=point(elbow),c=point(wrist),hand=wrist.getWorldQuaternion(Q());
            const mid=project(a,b,a.distanceTo(b),side,radius*.75);
            const end=project(mid,c,b.distanceTo(c),side,radius);
            if(mid.distanceToSquared(b)+end.distanceToSquared(c)<1e-10)continue;
            orient(upper,elbow,mid);
            orient(elbow,wrist,end);
            wrist.quaternion.copy(wrist.parent.getWorldQuaternion(Q()).invert().multiply(hand)).normalize();
            wrist.updateWorldMatrix(false,true);
        }
    };
}
