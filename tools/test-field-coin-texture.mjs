import assert from 'node:assert/strict';
import {createFieldCoinFaceTexture} from '../world/with-field-coins.js';
let image={},draws=[],disposed=0,errors=0;
const canvas={width:0,height:0,getContext:()=>({clearRect(){},drawImage(...args){draws.push(args);}})};
class CanvasTexture{constructor(c){this.image=c;this.uploads=1;}set needsUpdate(v){if(v)this.uploads++;}dispose(){disposed++;}}
const T={CanvasTexture,SRGBColorSpace:'srgb'};
const a=createFieldCoinFaceTexture(T,'icon.svg',{makeCanvas:()=>canvas,makeImage:()=>image,onError:()=>errors++});
assert.equal(canvas.width,256);assert.equal(canvas.height,256);assert.equal(a.texture.image,canvas);assert.equal(image.src,'icon.svg');assert.equal(a.ready,false);
image.onload();assert.equal(draws.length,1);assert.deepEqual(draws[0].slice(1),[0,0,256,256]);assert.equal(a.texture.uploads,2);assert.equal(a.ready,true);
const late=image.onload;a.dispose();a.dispose();late();assert.equal(draws.length,1);assert.equal(disposed,1);assert.equal(image.onload,null);assert.equal(errors,0);
image={};const b=createFieldCoinFaceTexture(T,'bad.svg',{makeCanvas:()=>canvas,makeImage:()=>image,onError:()=>errors++});image.onerror();assert.equal(b.ready,false);assert.equal(errors,1);b.dispose();
console.log('Fixed-size coin texture load, upload, failure and disposal passed');
