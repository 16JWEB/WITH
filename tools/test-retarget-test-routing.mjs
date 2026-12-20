import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
const root=new URL('../world/',import.meta.url);
const read=name=>readFile(new URL(name,root),'utf8');
const html=await read('index.html');
const setup=html.match(/<script>\s*(\/\/ Published playback and authenticated test preview[\s\S]*?)<\/script>/)?.[1];
assert(setup,'Missing test routing');
function routes(admin,allowed,standalone=false) {
 let map;
 const window={};
 runInNewContext(setup,{
  window, parent:standalone?window:{withWorldAccess:child=>allowed&&child===window},
  location:{search:admin?'?admin=1':''},URLSearchParams,
  document:{createElement:()=>({}),head:{append(el){assert.equal(el.type,'importmap');map=JSON.parse(el.textContent);}}}
 });
 return map.imports;
}
for(const mode of [[true,false],[true,false,true],[true,true,true]]){
 assert.deepEqual(Object.keys(routes(...mode)),['three','three/addons/']);
}
const test=routes(true,true);
for(const mode of [[false,false],[false,true],[false,false,true]]){
 assert.deepEqual(routes(...mode),test,'Public and authorized test worlds must load the same engine graph.');
}
const resolve=url=>test[url]??url;
const urls=s=>Array.from(s.matchAll(/['"](\.\/[\w.-]+\.(?:js|mjs)(?:\?[^'"]*)?)['"]/g),m=>m[1]);
const files=await readdir(new URL('retarget-test/',root));
for(const target of new Set(Object.values(test).filter(url=>url.startsWith('./retarget-test/')))){
 assert(files.includes(target.split('?')[0].split('/').pop()),target);
}
const external=[html,...await Promise.all(['motion-dance-inline-admin.mjs','formation-character-admin.mjs',
 'original-pmx-local-admin.mjs','neon-walkoff-plant.mjs','dance-rig-calibration.mjs'].map(read))];
for(const src of external)for(const url of urls(src)){
 const file=url.slice(2).split('?')[0];
 if(files.includes(file))assert(resolve(url).startsWith('./retarget-test/'+file+'?'),url);
}
const candidate=await Promise.all(files.map(file=>read('retarget-test/'+file)));
const masters=new Set();
for(const source of candidate){
 assert(!/leni-arrest2\.motion|felix-arrest2-donor|apprentice-dance-admin|usagi-arrest-player|arrest-v006-upper-body-candidate/.test(source));
 for(const spec of source.matchAll(/['"](\.\.\/shared-dance-masters\.mjs[^'"]*)['"]/g))masters.add(spec[1]);
 for(const url of urls(source)){
  const file=url.slice(2).split('?')[0];
  assert(files.includes(file),url);
  if(test['./'+file])assert.equal('./retarget-test/'+url.slice(2),test['./'+file]);
 }
}
assert.equal(masters.size,1);
console.log('Shared engine routing verified for public and authorized admin; denied admin remains isolated.');
