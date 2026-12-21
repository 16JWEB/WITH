// FIRESTARTER was performed in heels. Map stable planted-foot orientation
// to the receiving shoe's own bind sole, not to the donor ankle-to-toe pitch.
const DEG=Math.PI/180,UP=[0,1,0],HEEL_BASELINE=-22;
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};

export function firestarterSoleContact(clip,seconds,support,side,heelPitch){
    if(clip.firestarterStandingSoles!==true||!Number.isFinite(seconds+heelPitch))return {weight:0,pitch:0};
    const relative=heelPitch/DEG-HEEL_BASELINE;
    // Protect the authored foot flicks, kicks, air and floor-support poses.
    let weight=smooth((support[side]-.85)/.15)*(1-smooth(support[2]/.10));
    for(const [a,b] of [[6.25,6.82],[10.05,11],[11.77,12.90],[13.53,17]]){
        weight*=smooth(Math.max(a-seconds,seconds-b,0)/.14);
    }
    // Taper throughout the ~100 ms leading into and out of a tracked
    // contact switch. Avoid flipping a flat sole on/off on one bad key.
    if(weight>0&&clip.fps>0&&clip.support?.length===clip.count*3){
        const frame=seconds*clip.fps,radius=clip.fps*.10;
        for(let i=Math.max(0,Math.floor(frame-radius));i<=Math.min(clip.count-1,Math.ceil(frame+radius));i++){
            if(clip.support[i*3+side]<217)weight=Math.min(weight,smooth(Math.abs(i-frame)/radius));
        }
    }
    // Large toe/heel rocking is choreography, not footwear. Preserve it.
    weight*=1-smooth((Math.abs(relative)-9)/14);
    return {weight,pitch:relative*DEG};
}

export function createStandingSoleSampler(T,rig,feet,{syncAttachedBind=false,includeEdges=false,includeSoleSections=false}={}){
    // Capture the lower contour once from the neutral mesh, split in bind
    // space by nearest ankle, and sample skinned vertices at runtime. Works
    // with native PMX and child skinned GLB meshes; no shoe/rig name lists.
    // Sampling can happen between renders, twice around a floor-root shift.
    // Object3D.updateWorldMatrix refreshes matrixWorld but intentionally skips
    // the SkinnedMesh.updateMatrixWorld bind-inverse override. Synchronize
    // only attached skin at the point of use; detached skin keeps its bind.
    const refresh=mesh=>{
        if(syncAttachedBind&&mesh.isSkinnedMesh&&mesh.bindMode===T.AttachedBindMode)mesh.bindMatrixInverse.copy(mesh.matrixWorld).invert();
    };
    rig.traverse(refresh);
    const meshes=[],v=new T.Vector3(),bounds=new T.Box3().setFromObject(rig,true);
    if(!Number.isFinite(bounds.min.y))return null;
    const f=feet.map(({ankle})=>ankle.getWorldPosition(new T.Vector3()));
    const cutoff=bounds.min.y+bounds.getSize(new T.Vector3()).y*.075;
    const axes=includeSoleSections?feet.map(({toe},i)=>{
        const axis=toe?.getWorldPosition(new T.Vector3()).sub(f[i])??new T.Vector3(0,0,1);
        return axis.setY(0).normalize();
    }):null;
    rig.traverse(mesh=>{
        const vertices=mesh.geometry?.attributes.position;
        if(!mesh.isSkinnedMesh||!vertices||!mesh.visible)return;
        const candidates=[[],[]];
        for(let i=0;i<vertices.count;i++){
            mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld);
            if(v.y>cutoff)continue;
            const a=(v.x-f[0].x)**2+(v.z-f[0].z)**2,b=(v.x-f[1].x)**2+(v.z-f[1].z)**2;
            const side=a<=b?0:1;
            const forward=axes?(v.x-f[side].x)*axes[side].x+(v.z-f[side].z)*axes[side].z:0;
            candidates[side].push({i,y:v.y,x:v.x,z:v.z,forward});
        }
        const samples=candidates.map(rows=>{
            const sorted=rows.slice().sort((a,b)=>a.y-b.y),first=sorted.slice(0,24);
            if(includeEdges&&rows.length){
                // Include support vertices for a tilted shoe. The vertices lowest
                // in bind pose alone miss the edges of long boots during turns.
                for(let i=0;i<16;i++){
                    const angle=i*Math.PI/8,x=Math.sin(angle),z=Math.cos(angle);
                    for(const slope of [.25,1,3]){
                        const cost=p=>p.y+slope*(p.x*x+p.z*z);
                        first.push(rows.reduce((a,b)=>cost(a)<cost(b)?a:b));
                    }
                }
            }
            const stride=Math.max(1,Math.ceil(rows.length/136));
            return [...new Set([...first,...rows.filter((_,j)=>j%stride===0)].map(row=>row.i))];
        });
        const edgeSamples=includeSoleSections?candidates.map(rows=>{
            if(!rows.length)return [[],[]];
            const lo=Math.min(...rows.map(x=>x.forward)),hi=Math.max(...rows.map(x=>x.forward));
            if(hi-lo<1e-5)return [[],[]];
            const compact=section=>section.sort((a,b)=>a.y-b.y).slice(0,28).map(x=>x.i);
            return [compact(rows.filter(r=>r.forward<lo+(hi-lo)*.30)),
                    compact(rows.filter(r=>r.forward>hi-(hi-lo)*.30))];
        }):null;
        if(samples.some(a=>a.length))meshes.push({mesh,samples,edgeSamples});
    });
    function height(side){
        let low=Infinity;
        for(const {mesh,samples} of meshes){
            if(!mesh.visible)continue;
            refresh(mesh);
            for(const i of samples[side]){
                mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld);
                low=Math.min(low,v.y);
            }
        }
        return low;
    }
    if(includeSoleSections)height.edges=side=>{
        const lows=[Infinity,Infinity],points=[new T.Vector3(),new T.Vector3()];
        for(const {mesh,edgeSamples} of meshes){
            if(!mesh.visible)continue;
            refresh(mesh);
            for(let k=0;k<2;k++)for(const i of edgeSamples[side][k]){
                mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld);
                if(v.y<lows[k]){lows[k]=v.y;points[k].copy(v);}
            }
        }
        const span=Math.hypot(points[1].x-points[0].x,points[1].z-points[0].z);
        return {heel:lows[0],toe:lows[1],span};
    };
    return meshes.length?height:null;
}

export function createNeutralSoleDriver(T,ankle,toe){
    if(!toe)return null;
    const up=new T.Vector3(...UP),front=new T.Vector3(),lateral=new T.Vector3(),normal=new T.Vector3();
    const matrix=new T.Matrix4(),frame=new T.Quaternion(),rest=new T.Quaternion(),local=new T.Quaternion(),parent=new T.Quaternion();
    const orient=(yaw,pitch)=>{
        front.copy(yaw);front.y=0;
        if(front.lengthSq()<1e-10)return false;
        front.normalize();lateral.crossVectors(up,front).normalize();
        front.multiplyScalar(Math.cos(pitch)).addScaledVector(up,Math.sin(pitch));
        normal.crossVectors(front,lateral).normalize();
        frame.setFromRotationMatrix(matrix.makeBasis(lateral,normal,front));
        return true;
    };
    const neutral=toe.getWorldPosition(new T.Vector3()).sub(ankle.getWorldPosition(new T.Vector3()));
    if(!orient(neutral,0))return null;
    rest.copy(frame).invert().multiply(ankle.getWorldQuaternion(new T.Quaternion()));
    return (yaw,pitch,weight)=>{
        if(weight<=0||!orient(yaw,pitch))return;
        ankle.parent.getWorldQuaternion(parent).invert();
        local.copy(parent).multiply(frame).multiply(rest).normalize();
        ankle.quaternion.slerp(local,weight).normalize();
        ankle.updateWorldMatrix(false,true);
    };
}
