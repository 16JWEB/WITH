import * as T from 'three';
import {createLowerBodyV2} from '../world/lower-body-v2-admin.js';
const engine=createLowerBodyV2(T);console.log(JSON.stringify(engine.verify(),null,2));let denied=false;try{engine.preview(()=>false)}catch(e){denied=e.message==='Admin required'}if(!denied)throw Error('Admin gate');
