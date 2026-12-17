import * as T from 'three';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
const original=execFileSync('git',['show','9a5ea4d:world/world-rig-v3.js'],{encoding:'utf8'}).replace('./rig-v3.js?v=3',pathToFileURL(process.cwd()+'/world/rig-v3.js').href);
const {createWorldRig:before}=await import('data:text/javascript;base64,'+Buffer.from(original).toString('base64'));
import {createWorldRig as after} from '../world/world-rig-v3.js';
function sample(create,{road=true,dash=true,hz=60}={}){
 const parent=new T.Group(),root=new T.Group();parent.add(root);
 const limbs=()=>[new T.Object3D(),new T.Object3D()];
 const arms=limbs(),feet=limbs();
 const height=(_x,z)=>road?(z>=0&&z<.4?.018:0):0;
 const bridge=create(T,root,new T.MeshBasicMaterial(),arms,feet,{heightAt:height});
 const out=[];
 for(let i=0;i<.51*hz;i++){
  const time=i/hz;
  parent.position.z=-1.4+4*time; parent.position.y=height(0,parent.position.z);
  root.position.y=0;
  root.rotation.x=dash?.4:0;
  bridge.sync({dt:1/hz,dash:dash?{age:.16+time,support:0,releaseAge:null}:null});
  out.push(root.getWorldPosition(new T.Vector3()).y);
 }
 return out;
}
const maxDelta=a=> Math.max(...a.slice(1).map((v,i)=>Math.abs(v-a[i])));
for(const hz of [30,60,120]){
 const a=sample(before,{hz}),b=sample(after,{hz});
 if(maxDelta(a)<.008||maxDelta(b)>=maxDelta(a))throw Error('Did not smooth road');
 if(Math.max(...b.map((v,i)=>Math.abs(v-a[i])))>.008001)throw Error('Exceeded contact tolerance');
 for(const opts of [{road:false},{dash:false}]){
  const c=sample(before,{hz,...opts}),d=sample(after,{hz,...opts});
  if(c.some((v,i)=>Math.abs(v-d[i])>1e-12))throw Error('Changed a control');
 }
 console.log(hz,maxDelta(a),maxDelta(b));
}
