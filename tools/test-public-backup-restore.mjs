import assert from 'node:assert/strict';
import {fingerprint,validateBackup} from '../world/with-backup-core.mjs';
import {requireComplete} from '../world/with-backup-restore.mjs';
const x={format:'WITH-public-save',environment:'public',version:1,createdAt:new Date().toISOString(),local:{'WITH.world.avatar.v1':'{}'},databases:{'WITH.world.currency.v1':{wallet:[{id:'wallet',balance:0,revision:0}],receipts:[]},'WITH.world.word-catch.v1':{words:[{id:'b',value:1},{id:'a',value:2}]},'WITH.world.word-matching.v1':{words:[]}}};
assert.equal(requireComplete(x),x);
const y=structuredClone(x);y.databases['WITH.world.word-catch.v1'].words.reverse();assert.equal(fingerprint(x),fingerprint(y));delete y.databases['WITH.world.word-matching.v1'];assert.throws(()=>requireComplete(y));assert.throws(()=>validateBackup({...x,environment:'admin'}));console.log('Restore preflight checks passed');
