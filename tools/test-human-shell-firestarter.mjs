import assert from 'node:assert/strict';
import * as T from 'three';
import {createHumanShellFirestarter} from '../world/human-shell-firestarter-admin.js';
const engine=createHumanShellFirestarter(T);
const result=engine.verify();
assert.equal(result.frames,481);assert.equal(result.bones,67);assert.ok(result.maxMove>.02);
console.log(JSON.stringify(result));
