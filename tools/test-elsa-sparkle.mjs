import assert from 'node:assert/strict';
import {installElsaSparkle,stepElsaSparkle} from '../world/elsa-costume-admin.js';
function verify(check){
 const cape=installElsaSparkle({userData:{}},true),dress=installElsaSparkle({userData:{}});
 for(const material of [cape,dress]){
  const shader={uniforms:{},fragmentShader:'#include <alphatest_fragment>\n#include <emissivemap_fragment>'};material.onBeforeCompile(shader);
  check(shader.fragmentShader.includes('elsaGlint(vMapUv)')&&shader.fragmentShader.includes('totalEmissiveRadiance+='),'shader hook');
  check(shader.uniforms.elsaTime===material.userData.elsaSparkle.time,'live uniform');
  const root={visible:true,children:[{material},{material}]};
  stepElsaSparkle(root,.02,0);check(Math.abs(shader.uniforms.elsaTime.value-.02)<1e-10,'shared material stepped once');
  root.visible=false;stepElsaSparkle(root,.02,1);check(Math.abs(shader.uniforms.elsaTime.value-.02)<1e-10,'hidden effects idle');
  root.visible=true;for(let i=0;i<100;i++)stepElsaSparkle(root,.016,1);
  check(shader.uniforms.elsaMotion.value>.9&&shader.uniforms.elsaMotion.value<=1,'movement response');
  check(Number.isFinite(shader.uniforms.elsaTime.value),'finite time');
 }
 check(cape.customProgramCacheKey()!==dress.customProgramCacheKey(),'distinct shader variants');return 'logic passed; GPU shader compilation untested';
}
console.log(verify(assert.ok));
