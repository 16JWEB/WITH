import assert from 'node:assert/strict';
import {mojiriHairData,mojiriHairline,MOJIRI_HAIR} from '../world/mojiri-hair-admin.js';
function checkHair(data,check){
 const {positions:p,colors:c,indices:i,rows,cols}=data,n=p.length/3;
 check(n===1+(rows+1)*cols&&c.length===p.length,'vertex count');
 check(p.every(Number.isFinite)&&c.every(Number.isFinite),'finite');
 check(i.length===cols*(rows*2+1)*3&&i.every(x=>Number.isInteger(x)&&x>=0&&x<n),'indices');
 for(let j=0;j<i.length;j+=3){
  const a=i[j]*3,b=i[j+1]*3,d=i[j+2]*3;
  const u=[p[b]-p[a],p[b+1]-p[a+1],p[b+2]-p[a+2]],v=[p[d]-p[a],p[d+1]-p[a+1],p[d+2]-p[a+2]];
  check(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])>1e-9,'triangle area');
 }
 check(p[1]>2.30,'round raised crown');
 check(mojiriHairline(0)>1.69&&mojiriHairline(0)<1.75,'lower fringe');
 check(mojiriHairline(Math.PI/2)>.90&&mojiriHairline(Math.PI/2)<.98,'extended side length');
 check(mojiriHairline(Math.PI)>.97&&mojiriHairline(Math.PI)<1.04,'extended back length');
 return {vertices:n,triangles:i.length/3};
}
const sample=(y,a)=>{const r=Math.sqrt(Math.max(0,1-((y-1.28)/.84)**2));return [r*Math.sin(a),y,.86*r*Math.cos(a)];};
assert.equal(MOJIRI_HAIR.slot,'head');
for(const compact of [true,false])console.log(checkHair(mojiriHairData(sample,compact),assert.ok));
