/* Shared humanoid adapter. New rigs can supply canonical names in userData.motionBones. */
const aliases=Object.freeze({
    pelvis:['hips','pelvis','腰','下半身'],
    chest:['chest','upperchest','spine2','上半身3','上半身2','上半身'],
    neck:['neck','首'], head:['head','頭'],
    upperArmL:['leftarm','leftupperarm','lupperarm','左腕'],
    lowerArmL:['leftforearm','leftlowerarm','lforearm','左ひじ'],
    handL:['lefthand','leftwrist','lhand','左手首'],
    upperArmR:['rightarm','rightupperarm','rupperarm','右腕'],
    lowerArmR:['rightforearm','rightlowerarm','rforearm','右ひじ'],
    handR:['righthand','rightwrist','rhand','右手首'],
    thighL:['leftupleg','leftthigh','lthigh','左足D','左足'],
    shinL:['leftleg','leftlowerleg','leftshin','左ひざD','左ひざ'],
    footL:['leftfoot','leftankle','lfoot','左足首D','左足首'],
    thighR:['rightupleg','rightthigh','rthigh','右足D','右足'],
    shinR:['rightleg','rightlowerleg','rightshin','右ひざD','右ひざ'],
    footR:['rightfoot','rightankle','rfoot','右足首D','右足首']
});
const required=Object.keys(aliases).filter(key=>key!=='neck'&&key!=='head');
const norm=name=>String(name).normalize('NFKC').toLowerCase().replace(/^mixamorig[:_]?/,'').replace(/[\s._-]/g,'');
const chains=[
    [['upperArmL','lowerArmL','handL'],[5,7,62]],
    [['upperArmR','lowerArmR','handR'],[6,8,41]],
    [['thighL','shinL','footL'],[9,11,13]],
    [['thighR','shinR','footR'],[10,12,14]]
];

const fingerNames=['Thumb','Index','Middle','Ring','Pinky'];
const pmxFingers=['親指','人指','中指','薬指','小指'];
const fingerKeys={};
for(const [side,long,japanese] of [['L','Left','左'],['R','Right','右']]){
    for(let finger=0;finger<fingerNames.length;finger++){
        for(let joint=1;joint<=3;joint++){
            const name=fingerNames[finger];
            fingerKeys[name+joint+side]=[
                long+'Hand'+name+joint,long+name+joint,
                japanese+pmxFingers[finger]+(finger===0?joint-1:joint)
            ];
        }
    }
}

export function resolveDanceSkeleton(rig){
    const explicit=rig.userData.motionBones??{}, bones=new Map(), repeated=new Set();
    const collect=bone=>{
        if(!bone.isBone)return;
        const key=norm(bone.name);
        if(bones.has(key))repeated.add(key);
        else bones.set(key,bone);
    };
    if(Array.isArray(rig.skeleton?.bones))rig.skeleton.bones.forEach(collect);
    else rig.traverse(collect);
    const mapping={};
    for(const [key,choices] of Object.entries({...aliases,...fingerKeys})){
        const selected=typeof explicit[key]==='string'
            ? (rig.skeleton?.bones?.find(b=>b.name===explicit[key])??rig.getObjectByName(explicit[key]))
            : choices.map(norm).filter(candidate=>!repeated.has(candidate)).map(candidate=>bones.get(candidate)).find(Boolean);
        if(selected?.isBone)mapping[key]=selected;
    }
    const missing=required.filter(key=>!mapping[key]);
    const descendant=(bone,ancestor)=>{
        for(let n=bone.parent;n;n=n.parent)if(n===ancestor)return true;
        return false;
    };
    const malformed=chains.filter(([[a,b,c]])=>mapping[a]&&mapping[b]&&mapping[c]&&
        (!descendant(mapping[b],mapping[a])||!descendant(mapping[c],mapping[b]))).map(([a])=>a[0]);
    return {mapping,missing,malformed,compatible:!missing.length&&!malformed.length};
}

export function decodeSharedDance(buffer){
    const data=new DataView(buffer);
    if(data.byteLength<12||data.getUint32(0)!==0x57444332){
        throw Error('Invalid shared dance motion header');
    }
    const count=data.getUint32(4,true),fps=data.getUint16(8,true),joints=data.getUint16(10,true);
    if(count<1||fps<1||joints!==70||data.byteLength!==12+count*joints*3*2){
        throw Error('Invalid shared dance motion length');
    }
    return {fps,count,positions:new Int16Array(buffer,12)};
}

export function bindSharedDance(T,rig,clip){
    const {mapping,missing,malformed,compatible}=resolveDanceSkeleton(rig);
    if(!compatible)throw Error('Dance skeleton mapping incomplete: '+[...missing,...malformed].join(', '));
    const rigFacing=new T.Quaternion(),parentFacing=new T.Quaternion();
    const point=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3();
    const delta=new T.Vector3(),pose=new T.Quaternion(),axisRest=new T.Vector3(),interpolated=new T.Vector3();
    const definitions=[],skipped=[];
    rig.updateWorldMatrix(true,true);
    function define(joint,child,source,target){
        const n=mapping[joint], next=mapping[child];
        if(!n||!next){skipped.push(joint);return;}
        const anchor=n.getWorldPosition(new T.Vector3());
        const axis=n.worldToLocal(next.getWorldPosition(new T.Vector3())).normalize();
        if(axis.lengthSq()<.8||!Number.isFinite(anchor.lengthSq())){skipped.push(joint);return;}
        definitions.push({joint,n,axis,rest:n.quaternion.clone(),source,target});
    }
    define('pelvis','chest',-1,-2);
    define('neck','head',69,0);
    for(const [[first,second,end],[p0,p1,p2]] of chains){
        define(first,second,p0,p1);
        define(second,end,p1,p2);
    }
    for(const [side,wrist] of [['L',62],['R',41]]){
        define('hand'+side,'Middle1'+side,wrist,wrist-9);
        for(let finger=0;finger<fingerNames.length;finger++){
            const key=fingerNames[finger];
            const base=wrist-20+finger*4+3;
            define(key+'1'+side,key+'2'+side,base,base-1);
            define(key+'2'+side,key+'3'+side,base-1,base-2);
        }
    }
    const depth=n=>{let d=0;for(let p=n.parent;p;p=p.parent)d++;return d;};
    definitions.sort((a,b)=>depth(a.n)-depth(b.n));
    const essential=['pelvis',...chains.flatMap(([names])=>names.slice(0,2))];
    const unavailable=essential.filter(key=>!definitions.some(d=>d.joint===key));
    if(unavailable.length)throw Error('Dance joint axis unavailable: '+unavailable.join(', '));
    function sourcePoint(frame,joint,out){
        const offset=frame*210;
        const take=i=>out.fromArray(clip.positions,offset+i*3).multiplyScalar(.0001);
        if(joint>=0)return take(joint);
        const [left,right]=joint===-1?[9,10]:[5,6];
        take(left);
        point.fromArray(clip.positions,offset+right*3).multiplyScalar(.0001);
        return out.lerp(point,.5);
    }
    function samplePoint(frame,next,alpha,joint,out){
        sourcePoint(frame,joint,out);
        if(alpha>0&&next!==frame)out.lerp(sourcePoint(next,joint,interpolated),alpha);
        return out;
    }
    const restore=()=>{for(const item of definitions)item.n.quaternion.copy(item.rest);};
    const diagnostics=Object.freeze({mapped:Object.freeze(Object.keys(mapping)),driven:Object.freeze(definitions.map(d=>d.joint)),skipped:Object.freeze([...new Set(skipped)]),fps:clip.fps,frames:clip.count});
    return {
        duration:clip.count/clip.fps,diagnostics,
        apply(seconds){
            if(!Number.isFinite(seconds))throw Error('Invalid dance playback time');
            const position=Math.min(clip.count-1,Math.max(0,seconds*clip.fps));
            const current=Math.floor(position),next=Math.min(current+1,clip.count-1),alpha=position-current;
            rig.getWorldQuaternion(rigFacing);
            restore();
            rig.updateWorldMatrix(true,true);
            for(const {n,axis,rest,source,target} of definitions){
                samplePoint(current,next,alpha,source,a);
                samplePoint(current,next,alpha,target,b);
                delta.copy(b).sub(a);
                if(delta.lengthSq()<1e-9)continue;
                n.parent.getWorldQuaternion(parentFacing).invert();
                delta.normalize().applyQuaternion(rigFacing).applyQuaternion(parentFacing);
                pose.setFromUnitVectors(axisRest.copy(axis).applyQuaternion(rest),delta).multiply(rest).normalize();
                if(![pose.x,pose.y,pose.z,pose.w].every(Number.isFinite))throw Error('Invalid dance joint rotation: '+n.name);
                n.quaternion.copy(pose);
                n.updateWorldMatrix(false,true);
            }
            rig.skeleton?.update();
        },
        dispose(){restore();rig.updateWorldMatrix(true,true);rig.skeleton?.update();}
    };
}
