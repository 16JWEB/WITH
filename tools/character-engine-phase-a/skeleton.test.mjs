import {createSkeleton} from './skeleton.mjs';
function runChecks(createSkeleton){
 let count=0;const check=(v,msg)=>{if(!v)throw Error(msg);count++;};
 const near=(a,b)=>a.length===b.length&&a.every((v,i)=>Math.abs(v-b[i])<1e-9);
 const reject=(fn,msg)=>{let failed=false;try{fn();}catch{failed=true;}check(failed,msg);};
 const def={schema:"WITH_SKELETON_V1",units:"m",axes:"RH_Y_UP_Z_FORWARD",joints:[{id:"hand",parent:"arm",offset:[1,0,0]},{id:"root",parent:null,offset:[0,0,0]},{id:"arm",parent:"root",offset:[0,1,0]}]};
 const s=createSkeleton(def),q=[0,0,Math.SQRT1_2,Math.SQRT1_2];
 check(near(s.forward().hand.position,[1,1,0]),"rest");
 check(s.order.join(",")==="root,arm,hand","topological order");
 check(near(s.forward({arm:q}).hand.position,[0,2,0]),"parent rotation");
 check(near(s.forward({arm:q.map(x=>-x)}).hand.position,[0,2,0]),"sign equivalence");
 check(near(s.forward({},[2,3,4]).hand.position,[3,4,4]),"root translation");
 check(near(s.forward({root:q}).hand.position,[-1,1,0]),"root rotation");
 check(near(s.forward({arm:[0,0,2,2]}).hand.position,[0,2,0]),"normalize");
 const p=s.forward({arm:q});check(Math.abs(Math.hypot(...p.hand.position.map((v,i)=>v-p.arm.position[i]))-1)<1e-9,"bone length");
 const edit=f=>{const d=JSON.parse(JSON.stringify(def));f(d);return d;};
 check(near(createSkeleton(edit(d=>d.joints[2].rest=q)).forward().hand.position,[0,2,0]),"rest rotation");
 reject(()=>createSkeleton(edit(d=>d.joints.push(d.joints[0]))),"duplicate");
 reject(()=>createSkeleton(edit(d=>d.joints[0].parent="missing")),"missing parent");
 reject(()=>createSkeleton(edit(d=>d.joints[2].parent="hand")),"cycle");
 reject(()=>createSkeleton(edit(d=>d.joints[2].parent=null)),"multi root");
 reject(()=>createSkeleton(edit(d=>d.joints[0].offset=[NaN,0,0])),"nonfinite offset");
 reject(()=>createSkeleton(edit(d=>d.units="cm")),"units");
 reject(()=>createSkeleton(edit(d=>d.axes="unknown")),"axes");
 reject(()=>s.forward({unknown:q}),"unknown joint");
 reject(()=>s.forward({arm:[0,0,0,0]}),"zero quaternion");
 reject(()=>s.forward({arm:null}),"null quaternion");
 reject(()=>s.forward({},[0,Infinity,0]),"invalid translation");
 const mutable=edit(()=>{}),frozen=createSkeleton(mutable);mutable.joints[0].offset[0]=100;check(near(frozen.forward().hand.position,[1,1,0]),"defensive copy");
 for(let i=0;i<360;i++){const a=i*Math.PI/180/2,r=s.forward({arm:[0,0,Math.sin(a),Math.cos(a)]}),v=r.hand.position.map((x,j)=>x-r.arm.position[j]);check(Math.abs(Math.hypot(...v)-1)<1e-9,"rotation sweep length");}
 return count;
}
console.log('A1 synthetic assertions passed:',runChecks(createSkeleton));
