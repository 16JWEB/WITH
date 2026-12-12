import assert from 'node:assert/strict';
import {decideSync} from '../world/with-cross-device-sync.mjs';
const p={fileId:'f',hash:'base'};
for(const [localHash,remoteHash,fileId,previous,result] of [['a',null,null,null,'first'],['a',null,null,p,'missing'],['a','a','f',null,'equal'],['a','b','f',null,'choose'],['base','b','f',p,'download'],['a','base','f',p,'upload'],['a','b','f',p,'choose'],['base','b','other',p,'choose']])assert.equal(decideSync({localHash,remoteHash,fileId,previous}),result);
console.log('Cross-device reconciliation policy: 8 cases passed');
