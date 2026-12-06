import * as T from 'three';
import {anatomy,createMasterMotionV2} from '../world/master-motion-v2-admin.js';
console.log(JSON.stringify({math:anatomy.verify(),mesh:createMasterMotionV2(T).verify()},null,2));
