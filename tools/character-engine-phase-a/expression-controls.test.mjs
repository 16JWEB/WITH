import assert from 'node:assert/strict';
import {normalizeExpression} from './expression-controls.mjs';
function verify(check){
 for(let i=0;i<=360;i++){
 const v=i/180-.5,a=normalizeExpression({blinkL:v,jawOpen:.3,smileR:.7},["blinkL","jawOpen","blinkR"]);
 check(a.values.blinkL===Math.max(0,Math.min(1,v)));
 check(a.values.jawOpen===.3);
 check(a.unsupported.join()==="smileR");
 check(a.missing.join()==="blinkR");
 check(a.clamped.includes("blinkL")===(v<0||v>1));
 check(!a.meshVerified);
 }
}
let n=0;verify(v=>{assert.ok(v);n++});
for(const input of [{blinkL:NaN},{unknown:0},{jawOpen:Infinity}]){assert.throws(()=>normalizeExpression(input,['blinkL']));n++;}
console.log('A10a expression assertions:',n);
