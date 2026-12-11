import {createCloneRuntime} from '../world/clone-runtime.mjs';
import assert from 'node:assert/strict';
async function regress(make,assert){
 let plan={formation:'line',slots:[{number:1,character:'usagi',outfit:{head:'hat'}},{number:2,character:'leni',outfit:{}}]},status='idle',dancing=false,seq=0,scene=[],disposed=[],failed=false,space=true,allowed=true,replaceFail=false,loadCount=0,offset=0,gate=null;
 const settings={snapshot:()=>({status,dancing}),plan:()=>allowed?{ok:true,...plan}:{ok:false,code:'locked-character'},beginSummon(){status='loading';return {ok:true,...plan,token:++seq}},finishSummon(t,ok){if(t!==seq||status!=='loading')return {ok:false};status=ok?'ready':'failed';return {ok:true}},dismiss(){seq++;status='idle';return {ok:true}}};
 const rt=make({settings,placement:p=>space?{ok:true,placements:p.slots.map(s=>({id:s.number,x:s.number+offset,y:0,z:0}))}:{ok:false},loadModel:async s=>{loadCount++;if(gate)await gate;if(failed&&s.number===2)throw Error('bad');return {n:s.number}},replaceModels:(next)=>{if(replaceFail)return false;scene=next;return true;},disposeModel:m=>disposed.push(m)});
 failed=true;assert((await rt.summon()).code==='model-load-failed','partial failure');assert(scene.length===0&&disposed.length===1&&status==='failed','partial cleanup');
 failed=false;space=false;const before=loadCount;assert((await rt.summon()).code==='insufficient-space'&&loadCount===before,'preflight placement');
 space=true;assert((await rt.summon()).ok&&scene.length===2,'atomic summon');const first=scene[0].model;offset=5;assert(rt.reposition().ok&&scene[0].model===first&&scene[0].position.x===6,'identity preserved');
 dancing=true;assert(rt.dismiss().code==='dancing'&&rt.reposition().code==='dancing'&&scene.length===2,'dance lock');dancing=false;
 replaceFail=true;assert(rt.dismiss().code==='scene-commit-failed'&&scene.length===2,'failed dismiss unchanged');replaceFail=false;assert(rt.dismiss().ok&&scene.length===0,'dismiss');
 let release;gate=new Promise(r=>release=r);const pending=rt.summon();assert(rt.snapshot().busy,'loading');assert(rt.dismiss().ok,'cancel loading');release();assert((await pending).code==='cancelled'&&scene.length===0,'late completion ignored');
 gate=null;let unlock;gate=new Promise(r=>unlock=r);const invalidated=rt.summon();allowed=false;unlock();assert((await invalidated).code==='authorization-changed'&&scene.length===0,'authorization revalidated');allowed=true;gate=null;
 replaceFail=true;assert((await rt.summon()).code==='scene-commit-failed'&&scene.length===0,'failed publish');replaceFail=false;
 let release2;gate=new Promise(r=>release2=r);const moved=rt.summon();space=false;release2();assert((await moved).code==='insufficient-space'&&scene.length===0,'placement revalidated');
}
await regress(createCloneRuntime,(value,message)=>assert.ok(value,message));
console.log('clone runtime regression passed');
