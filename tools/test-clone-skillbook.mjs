import assert from 'node:assert/strict';
import {cloneBookPlan,cloneBookState} from '../world/with-coin.js';
function regress(assert){
 const blank=()=>Array(4).fill(undefined);let legacy=blank(),bought=blank(),used=blank(),w={id:'wallet',balance:20000,revision:0};
 const run=(t,action,expected=null)=>cloneBookPlan(w,legacy,bought,used,t,action,expected,1);
 assert(run(2,'buy').code==='prerequisite');assert(run(1,'use').code==='not-owned');assert(run(1,'buy',1).code==='price-changed');
 let p=run(1,'buy',2000);assert(p.ok&&p.tier===0&&p.states[0]==='owned'&&p.balance===18000);bought[0]=p.receipt;w=p.next;
 assert(run(1,'buy').duplicate);assert(run(2,'buy').code==='prerequisite');
 p=run(1,'use');assert(p.ok&&p.tier===1&&p.balance===18000&&!p.next);used[0]=p.receipt;assert(run(1,'use').duplicate);assert(run(1,'buy').duplicate);
 p=run(2,'buy',3000);assert(p.ok&&p.tier===1&&p.balance===15000);bought[1]=p.receipt;w=p.next;p=run(2,'use');used[1]=p.receipt;assert(p.tier===2);
 assert(cloneBookState(legacy,bought,used).tier===2);
 legacy=blank();bought=blank();used=blank();legacy[0]={id:'shop:clone-lesson-v1:1',source:'shop',kind:'spend',tier:1,amount:2000};legacy[1]={id:'shop:clone-lesson-v1:2',source:'shop',kind:'spend',tier:2,amount:4000};
 assert(cloneBookState(legacy,bought,used).tier===2);assert(run(2,'buy').duplicate);assert(run(3,'buy',5000).ok);w.balance=1;assert(run(3,'buy').code==='insufficient');used[2]={id:'clone-book-use-v1:3',kind:'clone-book-unlock',tier:3};assert(cloneBookState(legacy,bought,used)===null);
}
regress(value=>assert.ok(value));
console.log('clone skillbook checks passed');
