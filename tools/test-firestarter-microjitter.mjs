import assert from 'node:assert/strict';
import fs from 'node:fs';
import {decodeSharedDance} from '../world/shared-dance-retarget.mjs';
import {attachFirestarterSupport} from '../world/firestarter-motion.mjs';
import {repairFirestarterSource} from '../world/firestarter-source-repair.mjs';
import {reduceFirestarterJitter} from '../world/firestarter-microjitter.mjs';

const read=name=>{const b=fs.readFileSync(new URL('../world/assets/motion/'+name,import.meta.url));return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);};
const raw=decodeSharedDance(read('firestarter-shared.motion')), buffer=read('firestarter-support.bin');
const support=new Uint8Array(buffer,8), snapshot=raw.positions.slice();
assert.equal(reduceFirestarterJitter({...raw,count:20}).positions,raw.positions);
for(const adminR2 of [false,true]){
    const original=adminR2?repairFirestarterSource({...raw,support}):{...raw,support};
    const result=attachFirestarterSupport(raw,buffer,{adminR2});
    assert.equal(result.fps,raw.fps);assert.equal(result.count,raw.count);
    assert.deepEqual(result.support,original.support);
    const groups=[{name:'hips',lo:9,hi:10,cap:55},{name:'knees',lo:11,hi:12,cap:75},{name:'feet',lo:13,hi:20,cap:48}];
    for(const g of groups)Object.assign(g,{changed:0,before:0,after:0,max:0});
    for(let f=0;f<result.count;f++)for(let j=0;j<70;j++){
        const at=f*210+j*3,t=f/result.fps;
        const before=original.positions.subarray(at,at+3),after=result.positions.subarray(at,at+3);
        const group=groups.find(g=>j>=g.lo&&j<=g.hi);
        const locked=f<4||f>=result.count-4||t>=6.25&&t<=6.82||t>=10.05&&t<=11||t>=12.05&&t<=12.9||original.support[f*3+2]>12||!group;
        if(locked)assert.deepEqual(after,before,`unexpected change ${f}/${j}`);
        const dist=Math.hypot(...Array.from(before,(x,i)=>x-after[i]));
        if(!dist)continue;
        group.max=Math.max(group.max,dist);
        if(f%2)continue;
        group.changed++;
        for(let axis=0;axis<3;axis++){
            const i=at+axis,k=420;
            const impulse=p=>p[i-2*k]-4*p[i-k]+6*p[i]-4*p[i+k]+p[i+2*k];
            group.before+=impulse(original.positions)**2;
            group.after+=impulse(result.positions)**2;
        }
    }
    for(const {name,changed,before,after,max,cap} of groups){
        assert.ok(changed>=20,`${name}: filtered only ${changed} joint/key pairs`);
        const residual=Math.sqrt(after/before);
        assert.ok(residual<.85,`${name}: residual ${residual}`);
        assert.ok(max<=cap+1,`${name}: correction ${max} too high`);
        console.log(`${adminR2?'admin R2':'release'} ${name}: ${changed} joint/key pairs, fourth-difference RMS ${((1-residual)*100).toFixed(1)}% lower at detected keys, max shift ${(max/10).toFixed(2)} mm`);
    }
}
assert.deepEqual(raw.positions,snapshot,'input motion was mutated');
