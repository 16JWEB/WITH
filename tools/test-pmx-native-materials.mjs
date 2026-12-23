import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {installPmxShadowDefaults} from '../world/pmx-soft-tone.mjs';
const immutable=new Proxy({},{
 get(){throw Error('PMX material/geometry must remain untouched');},
 set(){throw Error('PMX material/geometry must remain untouched');}
});
for(const id of ['leni','felix','new-pmx','preview','clone']){
 const mesh={name:id,castShadow:false,receiveShadow:true,material:immutable,geometry:immutable};
 const shadows=installPmxShadowDefaults(mesh);
 assert.equal(mesh.castShadow,true);
 assert.equal(mesh.receiveShadow,false);
 assert.equal(mesh.material,immutable);
 assert.equal(mesh.geometry,immutable);
 shadows.apply(true);assert.equal(mesh.receiveShadow,true);
 assert.equal(installPmxShadowDefaults(mesh),shadows);assert.equal(mesh.receiveShadow,true);
 shadows.apply();assert.equal(mesh.receiveShadow,false);
 assert.equal(mesh.castShadow,true);
}
const mod=await fs.readFile(new URL('../world/pmx-soft-tone.mjs',import.meta.url),'utf8');
assert(!/pmxContactAO|estimatePmxContactAO|onBeforeCompile|pmxCompression|multiplyScalar|emissiveIntensity/.test(mod));
for(const name of ['index.html','original-pmx-local-admin.mjs','formation-character-admin.mjs','polymorph-reagent-preview-admin.mjs','felix-arrest2-donor.mjs']){
 const code=await fs.readFile(new URL('../world/'+name,import.meta.url),'utf8');
 assert(!/pmx-soft-tone-1|pmx-soft-tone\.mjs\?v=1['"]/.test(code),name);
}
console.log('PMX native material/shadow invariants: five paths; no AO, tint, emissive dimming, or shader patch');
