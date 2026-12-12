// Visual-only native PMX floor guard. Never modify player travel, wardrobe or captured rotations.
export function createArrest2FloorGuard(T,{mesh,player,groundHeightAt}){
    const carrier=mesh.parent, geo=mesh.geometry, pos=geo?.attributes?.position;
    if(!mesh.isSkinnedMesh||!carrier||carrier.parent!==player||!pos||!pos.count)return null;
    const materials=Array.isArray(mesh.material)?mesh.material:[mesh.material];
    let lo=Infinity,hi=-Infinity;
    for(let i=0;i<pos.count;i++){const y=pos.getY(i);lo=Math.min(lo,y);hi=Math.max(hi,y);}
    if(!Number.isFinite(lo)||hi<=lo)return null;
    // Match native locomotion's low shoe band, but keep material visibility
    // so hiding shoes switches the contact surface to the visible bare feet.
    const cut=lo+(hi-lo)*.075;
    const groups=geo.groups?.length?geo.groups:[{start:0,count:geo.index?.count??pos.count,materialIndex:0}];
    const byMaterial=new Map();
    for(const g of groups){
        const ids=byMaterial.get(g.materialIndex)??new Set();
        for(let k=g.start;k<g.start+g.count;k++){
            const i=geo.index?geo.index.getX(k):k;
            if(i>=0&&i<pos.count&&pos.getY(i)<=cut)ids.add(i);
        }
        byMaterial.set(g.materialIndex,ids);
    }
    const pools=[...byMaterial].map(([id,ids])=>{
        const ordered=[...ids].sort((a,b)=>pos.getY(a)-pos.getY(b));
        // Always keep the lowest rest-pose points as well as distributed samples.
        const samples=ordered.length<=256?ordered:[...new Set([...ordered.slice(0,48),...ordered.filter((_,i)=>i%Math.ceil(ordered.length/208)===0)])];
        return {material:materials[id],samples};
    }).filter(p=>p.samples.length);
    if(!pools.length)return null;
    const v=new T.Vector3(),scale=new T.Vector3(),origin=new T.Vector3();
    let offset=0;
    function clear(){
        carrier.position.y-=offset;offset=0;
    }
    function apply(targetClearance=null){
        clear();
        player.updateMatrixWorld(true);
        mesh.skeleton.update();
        player.getWorldScale(scale);
        if(!Number.isFinite(scale.y)||scale.y<=0)return;
        let clearance=Infinity;
        for(const pool of pools){
            if(!pool.material||pool.material.visible===false)continue;
            for(const i of pool.samples){
                mesh.applyBoneTransform(i,v.fromBufferAttribute(pos,i));
                mesh.localToWorld(v);
                const floor=typeof groundHeightAt==='function'?groundHeightAt(v.x,v.z):player.getWorldPosition(origin).y;
                if(Number.isFinite(floor)&&Number.isFinite(v.y))clearance=Math.min(clearance,v.y-floor);
            }
        }
        player.getWorldScale(scale);
        // All other characters keep the existing upward-only guard.
        // Felix supplies the source's expected lowest sole clearance, including air frames.
        const desired=Number.isFinite(targetClearance)?Math.max(0,targetClearance):null;
        const depth=Number.isFinite(clearance)?(clearance<0?-clearance:
            desired===null?0:-Math.min(.40,Math.max(0,clearance-desired))):0;
        if(depth!==0&&Number.isFinite(depth)){
            offset=depth/scale.y;
            carrier.position.y+=offset;
            player.updateMatrixWorld(true);
            mesh.skeleton.update();
        }
    }
    return {clear,apply,dispose(){clear();player.updateMatrixWorld(true);mesh.skeleton.update();},get offset(){return offset;}};
}

// Same positive-only floor constraint for the native Usagi articulated legs.
// Clear the previous visual offset BEFORE the motion overwrites rig.position.
export function createUsagiArrest2FloorGuard(T,{rig,limbs,player,groundHeightAt}){
    const legs=limbs?.map(l=>l.leg.skin).filter(s=>s?.isSkinnedMesh)??[];
    if(!legs.length||rig.parent!==player)return null;
    const v=new T.Vector3(),scale=new T.Vector3(),origin=new T.Vector3();
    let offset=0;
    function clear(){rig.position.y-=offset;offset=0;}
    function apply(){
        player.updateMatrixWorld(true);
        player.getWorldScale(scale);
        if(!Number.isFinite(scale.y)||scale.y<=0)return;
        let depth=0;
        for(const skin of legs){
            skin.skeleton.update();
            const count=skin.geometry.attributes.position.count;
            for(let i=0;i<count;i++){
                if(i!==count-1&&i%3!==0)continue;
                skin.getVertexPosition(i,v);
                v.applyMatrix4(skin.matrixWorld);
                const floor=typeof groundHeightAt==='function'?groundHeightAt(v.x,v.z):player.getWorldPosition(origin).y;
                if(Number.isFinite(floor)&&Number.isFinite(v.y))depth=Math.max(depth,floor-v.y);
            }
        }
        if(depth>0&&Number.isFinite(depth)){
            offset=depth/scale.y;
            rig.position.y+=offset;
            player.updateMatrixWorld(true);
            for(const skin of legs)skin.skeleton.update();
        }
    }
    return {clear,apply,dispose(){clear();player.updateMatrixWorld(true);},get offset(){return offset;}};
}
