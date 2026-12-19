// Arrest source correction for the reference PMX rig. Replays the verified bake
// from the common WDC2 landmarks at load time, using only static bind geometry.
import {LENI_REST_NODES} from './leni-motion-bind-profile.mjs';

const vec=(a,b)=>b.clone().sub(a);
const mid=(a,b)=>a.clone().lerp(b,.5);
const q=T=>new T.Quaternion();
const sides=[
    {name:'right',sign:-1,shoulder:6,elbow:8,wrist:41,hip:10,knee:12,ankle:14,toe:18,heel:20,
        arm:[38,43,48],leg:[16,17,18,23],d:[25,26,27,28],digit:50},
    {name:'left',sign:1,shoulder:5,elbow:7,wrist:62,hip:9,knee:11,ankle:13,toe:15,heel:17,
        arm:[68,73,78],leg:[20,21,22,24],d:[29,30,31,32],digit:80}
];

function facing(T,up,across){
    const vertical=up.clone().normalize();
    const forward=across.clone().cross(vertical).normalize();
    if(forward.lengthSq()<.8) return q(T);
    const horizontal=vertical.clone().cross(forward).normalize();
    return q(T).setFromRotationMatrix(new T.Matrix4().makeBasis(horizontal,vertical,forward));
}

function fingerData(points,wrist){
    const begin=wrist-20;
    return Array.from({length:5},(_,f)=>[3,2,1,0].map(j=>points[begin+f*4+j]));
}

function makeReferenceRig(T,nodesData,count){
    const root=new T.Group(),nodes=nodesData.map((item,i)=>{
        const n=new T.Bone(); n.name=item.name??String(i);
        n.position.fromArray(item.translation??[0,0,0]);
        n.quaternion.fromArray(item.rotation??[0,0,0,1]);
        return n;
    });
    nodesData.forEach((item,i)=>item.children?.forEach(child=>nodes[i].add(nodes[child])));
    nodes.filter(n=>!n.parent).forEach(n=>root.add(n));root.updateMatrixWorld(true);
    const animated=[4,11,12,13,33,34,...sides.flatMap(s=>[...s.arm,...s.leg,...s.d,
        ...Array.from({length:15},(_,i)=>s.digit+i)])];
    return {root,nodes,rest:nodes.map(n=>n.quaternion.clone()),
        pos:nodes.map(n=>n.position.clone()),
        rotations:new Map(animated.map(k=>[k,new Float32Array(count*4)])),
        locations:new Float32Array(count*3)};
}

function stableAim(T,n,axis,desired,rest){
    if(desired.lengthSq()<1e-8) return;
    const inverse=n.parent.getWorldQuaternion(q(T)).invert();
    const target=desired.clone().normalize().applyQuaternion(inverse);
    const neutral=axis.clone().normalize().applyQuaternion(rest);
    n.quaternion.copy(q(T).setFromUnitVectors(neutral,target).multiply(rest));
    n.updateMatrixWorld(true);
}

function writeFrame(T,rig,points,origin,index,support){
    const {root,nodes,rest,pos,rotations,locations}=rig;
    const hip=mid(points[9],points[10]), shoulder=mid(points[5],points[6]);
    const pelvis=nodes[4];
    for(const id of rotations.keys()) nodes[id].quaternion.copy(rest[id]);
    pelvis.position.copy(pos[4]).addScaledVector(vec(origin,hip),.97);
    pelvis.quaternion.copy(facing(T,vec(hip,shoulder),vec(points[10],points[9])));
    root.updateMatrixWorld(true);
    let chest=facing(T,vec(hip,shoulder),vec(points[6],points[5]));
    chest=pelvis.getWorldQuaternion(q(T)).invert().multiply(chest);
    const shared=q(T).slerp(chest,.33);
    for(const id of [11,12,13]){
        nodes[id].quaternion.copy(rest[id]).multiply(shared);
        nodes[id].updateMatrixWorld(true);
    }
    stableAim(T,nodes[33],pos[34],vec(points[69],points[0]),rest[33]);
    const headUp=vec(points[69],mid(points[1],points[2]));
    const headRotation=facing(T,headUp,vec(points[2],points[1]));
    nodes[34].quaternion.copy(nodes[34].parent.getWorldQuaternion(q(T)).invert()
        .multiply(headRotation)).slerp(rest[34],.30);
    nodes[34].updateMatrixWorld(true);
    for(const s of sides){
        for(const [chain,pair] of [[s.arm,[s.shoulder,s.elbow,s.wrist]],[s.leg,[s.hip,s.knee,s.ankle]]]){
            const [a,b,c]=chain;
            stableAim(T,nodes[a],pos[b],vec(points[pair[0]],points[pair[1]]),rest[a]);
            stableAim(T,nodes[b],pos[c],vec(points[pair[1]],points[pair[2]]),rest[b]);
        }
        const hand=s.arm[2], fingers=fingerData(points,s.wrist);
        const handAxis=mid(pos[s.digit+3],pos[s.digit+6]);
        stableAim(T,nodes[hand],handAxis,vec(points[s.wrist],fingers[2][0]),rest[hand]);
        const foot=s.leg[2], toe=s.leg[3];
        const toeDir=vec(points[s.heel],points[s.toe]);
        if(support[s.sign>0?0:1])toeDir.y*=.32;
        stableAim(T,nodes[foot],pos[toe],toeDir,rest[foot]);
        for(let j=0;j<5;j++){
            const i=s.digit+3*(4-j),chain=fingers[j];
            for(let k=0;k<3;k++){
                const boneId=i+k;
                const axis=k===2?pos[boneId]:pos[boneId+1];
                stableAim(T,nodes[boneId],axis,vec(chain[k],chain[k+1]),rest[boneId]);
            }
        }
        for(let i=0;i<4;i++){
            nodes[s.d[i]].quaternion.copy(nodes[s.leg[i]].quaternion);
            nodes[s.d[i]].updateMatrixWorld(true);
        }
    }
    for(const [id,track] of rotations){
        const qq=nodes[id].quaternion;
        if(index&&track[index*4-4]*qq.x+track[index*4-3]*qq.y+track[index*4-2]*qq.z+
                track[index*4-1]*qq.w<0) qq.set(-qq.x,-qq.y,-qq.z,-qq.w);
        qq.toArray(track,index*4);
    }
    pelvis.position.toArray(locations,index*3);
}


// Match the historical wire quantization exactly, including Float32 rounding.
function int16Quaternion(value){
    const x=Math.fround(Math.max(-1,Math.min(1,value))*32767);
    const floor=Math.floor(x);
    return x-floor===.5 ? floor+(floor%2!==0?1:0) : Math.round(x);
}

export function bakeArrestReference(T,clip,restNodes=LENI_REST_NODES){
    if(clip.count!==2472||clip.fps!==60)throw Error('Invalid Arrest master timeline');
    const rig=makeReferenceRig(T,restNodes,clip.count);
    const points=Array.from({length:70},()=>new T.Vector3());
    let origin;
    for(let i=0;i<clip.count;i++){
        for(let j=0;j<70;j++){
            const k=i*210+j*3;
            points[j].set(clip.positions[k]/10000,clip.positions[k+1]/10000,clip.positions[k+2]/10000);
        }
        if(i===0)origin=mid(points[9],points[10]);
        // The approved reference bake used zero contact flags before its later runtime foot guard.
        writeFrame(T,rig,points,origin,i,[0,0]);
    }
    const tracks=[];let offset=0;
    for(const [id,values] of rig.rotations){
        tracks.push({bone:restNodes[id].name,kind:'rotation',offset});
        offset+=values.length*2;
    }
    tracks.push({bone:restNodes[4].name,kind:'translation',offset});
    offset+=rig.locations.length*4;
    const header=new TextEncoder().encode(JSON.stringify({fps:clip.fps,frameCount:clip.count,tracks}));
    const headerBytes=Math.ceil(header.length/4)*4,start=8+headerBytes;
    const buffer=new ArrayBuffer(start+offset),view=new DataView(buffer),bytes=new Uint8Array(buffer);
    view.setUint32(0,0x574c4132);view.setUint32(4,headerBytes,true);
    bytes.fill(32,8,start);bytes.set(header,8);
    for(const [index,values] of [...rig.rotations.values()].entries()){
        const data=new Int16Array(buffer,start+tracks[index].offset,values.length);
        for(let j=0;j<values.length;j++)data[j]=int16Quaternion(values[j]);
    }
    new Float32Array(buffer,start+tracks.at(-1).offset,rig.locations.length).set(rig.locations);
    return buffer;
}
