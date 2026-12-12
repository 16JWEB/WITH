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
    thighL:['leftupleg','leftupperleg','leftthigh','lthigh','左足D','左足'],
    shinL:['leftleg','leftlowerleg','leftshin','左ひざD','左ひざ'],
    footL:['leftfoot','leftankle','lfoot','左足首D','左足首'],
    toeL:['lefttoebase','lefttoe','左足先EX','左つま先'],
    thighR:['rightupleg','rightupperleg','rightthigh','rthigh','右足D','右足'],
    shinR:['rightleg','rightlowerleg','rightshin','右ひざD','右ひざ'],
    footR:['rightfoot','rightankle','rfoot','右足首D','右足首'],
    toeR:['righttoebase','righttoe','右足先EX','右つま先']
});
const required=Object.keys(aliases).filter(key=>!['neck','head','toeL','toeR'].includes(key));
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
                ...(name==='Pinky'?[long+'Little'+joint,long+'HandLittle'+joint]:[]),
                japanese+pmxFingers[finger]+(finger===0?joint-1:joint)
            ];
        }
    }
}

export function resolveDanceSkeleton(rig){
    const explicit=rig.userData.motionBones??{}, bones=new Map(), repeated=new Set();
    rig.traverse(bone=>{
        if(!bone.isBone)return;
        const key=norm(bone.name);
        if(bones.has(key))repeated.add(key);
        else bones.set(key,bone);
    });
    const mapping={};
    for(const [key,choices] of Object.entries({...aliases,...fingerKeys})){
        const selected=typeof explicit[key]==='string'
            ? rig.getObjectByName(explicit[key])
            : choices.map(norm).filter(candidate=>!repeated.has(candidate)).map(candidate=>bones.get(candidate)).find(Boolean);
        if(selected?.isBone)mapping[key]=selected;
    }
    const missing=required.filter(key=>!mapping[key]);
    const descendant=(bone,ancestor)=>{
        for(let n=bone.parent;n;n=n.parent)if(n===ancestor)return true;
        return false;
    };
    const malformed=chains.filter(([a,b,c])=>mapping[a]&&mapping[b]&&mapping[c]&&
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
    const delta=new T.Vector3(),pose=new T.Quaternion();
    const definitions=[];
    rig.updateWorldMatrix(true,true);
    function define(joint,child,source,target){
        const n=mapping[joint], next=mapping[child];
        if(!n||!next)return;
        const anchor=n.getWorldPosition(new T.Vector3());
        const axis=n.worldToLocal(next.getWorldPosition(new T.Vector3())).normalize();
        if(axis.lengthSq()<.8||!Number.isFinite(anchor.lengthSq()))return;
        definitions.push({n,axis,rest:n.quaternion.clone(),source,target});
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
    function sourcePoint(frame,joint,out){
        const offset=frame*210;
        const take=i=>out.fromArray(clip.positions,offset+i*3).multiplyScalar(.0001);
        if(joint>=0)return take(joint);
        const [left,right]=joint===-1?[9,10]:[5,6];
        take(left);
        point.fromArray(clip.positions,offset+right*3).multiplyScalar(.0001);
        return out.lerp(point,.5);
    }
    const restore=()=>{for(const item of definitions)item.n.quaternion.copy(item.rest);};
    return {
        duration:clip.count/clip.fps,
        apply(seconds){
            const current=Math.min(clip.count-1,Math.max(0,Math.floor(seconds*clip.fps)));
            rig.getWorldQuaternion(rigFacing);
            restore();
            rig.updateWorldMatrix(true,true);
            for(const {n,axis,rest,source,target} of definitions){
                sourcePoint(current,source,a);
                sourcePoint(current,target,b);
                delta.copy(b).sub(a);
                if(delta.lengthSq()<1e-9)continue;
                n.parent.getWorldQuaternion(parentFacing).invert();
                delta.normalize().applyQuaternion(rigFacing).applyQuaternion(parentFacing);
                pose.setFromUnitVectors(axis.clone().applyQuaternion(rest),delta).multiply(rest);
                n.quaternion.copy(pose);
                n.updateMatrixWorld(true);
            }
        },
        dispose(){restore();rig.updateWorldMatrix(true,true);}
    };
}

// Deterministic rotation repair: isolated reversals first, then redistribute only
// extreme frame-to-frame jumps. Unaffected samples remain bit-for-bit unchanged.
export function repairRotationTrack(T,raw,{spikeDegrees=35,returnDegrees=15,jumpDegrees=65,spread=.25,protectedFrames=null}={}){
 const rad=Math.PI/180,frames=raw.map(q=>q.clone().normalize());
 const distance=(x,y)=>x.angleTo(y),locked=i=>!!protectedFrames?.[i];
 for(let i=1;i<raw.length-1;i++){
  if(locked(i))continue;
  const a=raw[i-1],b=raw[i],c=raw[i+1];
  if(distance(a,b)>spikeDegrees*rad&&distance(b,c)>spikeDegrees*rad&&distance(a,c)<returnDegrees*rad)frames[i].copy(a).slerp(c,.5);
 }
 // Two deterministic passes, no time-history dependency at runtime.
 for(let pass=0;pass<2;pass++)for(let i=1;i<frames.length;i++){
  const a=frames[i-1],b=frames[i];if(distance(a,b)<=jumpDegrees*rad)continue;
  const lo=Math.max(0,i-2),hi=Math.min(frames.length-1,i+1);
  const x=i>1&&!locked(i-1)?a.clone().slerp(b,spread):a.clone(),y=i<frames.length-1&&!locked(i)?b.clone().slerp(a,spread):b.clone();
  const before=Math.max(...Array.from({length:hi-lo},(_,j)=>distance(frames[lo+j],frames[lo+j+1])));
  const at=j=>j===i-1?x:j===i?y:frames[j];
  const after=Math.max(...Array.from({length:hi-lo},(_,j)=>distance(at(lo+j),at(lo+j+1))));
  if(after<before-1e-6){a.copy(x);b.copy(y);}
 }
 const corrections=frames.map((q,i)=>q.clone().multiply(raw[i].clone().invert()).normalize());
 const maxStep=seq=>seq.reduce((m,q,i)=>i?Math.max(m,distance(q,seq[i-1])/rad):m,0);
 return {corrections,stats:{frames:raw.length,changed:corrections.filter(q=>q.angleTo(new T.Quaternion())>1e-5).length,maxBefore:maxStep(raw),maxAfter:maxStep(frames)}};
}

// Signed axial palm twist in radians. Both lateral axes are projected onto
// the current wrist plane so the longitudinal pointing direction stays fixed.
export function signedPalmRoll(T,orientation,localAcross,targetAcross,localAxis){
 const axis=localAxis.clone().normalize().applyQuaternion(orientation);
 const project=v=>v.addScaledVector(axis,-v.dot(axis));
 const from=project(localAcross.clone().applyQuaternion(orientation)),to=project(targetAcross.clone());
 if(from.lengthSq()<1e-10||to.lengthSq()<1e-10)return null;
 from.normalize();to.normalize();return Math.atan2(axis.dot(from.clone().cross(to)),Math.max(-1,Math.min(1,from.dot(to))));
}
// Small, symmetric, time-indexed correction; protected contacts stay at zero.
export function limitAxialRoll(raw,locked,{maxDegrees=45,stepDegrees=4}={}){
 const rad=Math.PI/180,max=maxDegrees*rad,step=stepDegrees*rad;
 const values=raw.map((v,i)=>locked[i]||!Number.isFinite(v)?0:Math.max(-max,Math.min(max,v)));
 const out=values.map((v,i)=>locked[i]?0:(values[Math.max(0,i-1)]+2*v+values[Math.min(values.length-1,i+1)])/4);
 // Reduce only magnitude to meet the slope bound, never introduce a new twist.
 const bound=(v,neighbor)=>Math.sign(v)*Math.min(Math.abs(v),Math.max(0,step+Math.sign(v)*neighbor));
 for(let pass=0;pass<2;pass++){
  for(let i=1;i<out.length;i++)if(!locked[i])out[i]=bound(out[i],out[i-1]);
  for(let i=out.length-2;i>=0;i--)if(!locked[i])out[i]=bound(out[i],out[i+1]);
 }
 return out;
}
