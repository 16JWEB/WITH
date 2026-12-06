import assert from 'node:assert/strict';
import {mojiriMarkerSpec,mojiriMarkerData,MOJIRI_MARKER} from '../world/mojiri-hair-admin.js';
function checkMarker(sample,check){
 const output=[];
 for(const refined of [false,true])for(const compact of [false,true]){
  const {positions:p,indices:i,segments}=mojiriMarkerData(sample,compact,refined),s=mojiriMarkerSpec(refined);
  check(p.length===segments*6&&i.length===segments*6,'ring topology');
  check(p.every(Number.isFinite)&&i.every(v=>Number.isInteger(v)&&v>=0&&v<p.length/3),'finite and bounded');
  const norm=(x,y,margin)=>(Math.abs(x/(s.rx+margin))**s.power+Math.abs((y-s.centerY)/(s.ry+margin))**s.power)**(1/s.power);
  const transform=(x,y)=>refined?[x*.92,1.275+(y-1.25)*.84]:[x,y];
  const mouthPoints=[[-.156,1.284],[.156,1.284],[-.156,1.25],[.156,1.25],[0,1.312],[0,1.039],[-.093,1.248],[.093,1.248]].map(q=>transform(...q));
  const minMouth=Math.min(...mouthPoints.map(([x,y])=>1-norm(x,y,-s.width/2-.003)));
  const eye=refined?[.267,1.405,.0936,.0999]:[.288,1.425,.104,.111];let minEye=Infinity;
  for(let j=0;j<360;j++){const a=j*Math.PI/180,x=eye[0]+eye[2]*Math.cos(a),y=eye[1]+eye[3]*Math.sin(a);minEye=Math.min(minEye,norm(x,y,s.width/2+.003)-1);}
  check(minMouth>.03,'mouth clearance');check(minEye>.03,'eye clearance');
  for(let k=0;k<p.length;k+=3){const x=p[k],y=p[k+1],z=p[k+2],q=sample(y,Math.asin(x/sample(y,Math.PI/2)[0]));check(Math.abs(z-q[2]-.0045)<1e-8,'face surface offset');}
  for(let k=0;k<i.length;k+=3){const a=i[k]*3,b=i[k+1]*3,c=i[k+2]*3;check((p[b]-p[a])*(p[c+1]-p[a+1])-(p[b+1]-p[a+1])*(p[c]-p[a])>0,'front-facing triangle');}
  output.push({refined,compact,triangles:i.length/3,minMouth,minEye});
 }
 return output;
}
const sample=(y,a)=>{const r=Math.sqrt(Math.max(0,1-((y-1.28)/.84)**2));return [r*Math.sin(a),y,.86*r*Math.cos(a)];};
assert.equal(MOJIRI_MARKER.slot,'face');
console.log(checkMarker(sample,assert.ok));
