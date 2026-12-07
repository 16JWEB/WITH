import * as T from 'three';import assert from 'node:assert/strict';import {createHumanShell} from '../world/human-shell-v1-admin.js';
const e=createHumanShell(T),stats=e.verify();assert.equal(stats.bones,67);console.log(JSON.stringify(stats,null,2));assert.throws(()=>e.preview(()=>false),/Admin required/);
