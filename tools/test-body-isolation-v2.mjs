import * as T from 'three';
import {createMasterMotionV2} from '../world/master-motion-v2-admin.js';
import {createBodyIsolation} from '../world/body-isolation-v2-admin.js';
console.log(JSON.stringify({stage1:createMasterMotionV2(T).verify(),stage2:createBodyIsolation(T).verify()},null,2));
