// WITH Mojiri Look — stage 1, administrator-only hair. +Z front, original rig units.
export const MOJIRI_HAIR=Object.freeze({id:'mojiri-hair',slot:'head',name:'모지리 헤어',shortName:'모지리 머리',icon:'💇',description:'관리자 테스트 · 검은 바가지 머리, 둥근 볼륨과 자연스러운 머릿결. 기존 귀와 표정 유지.'});
const TAU=Math.PI*2;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
export function mojiriHairline(a){
 a=Math.atan2(Math.sin(a),Math.cos(a));
 const c=Math.cos(a),front=ease((c-.22)/.48),side=ease((c-.12)/.55);
 const previous=1.19+.535*front+.045*ease((-c-.2)/.8)+.007*Math.sin(7*a+.5)+.005*Math.sin(19*a-.8)-(.235+.025*Math.abs(Math.sin(a)))*(1-side);
 // Approved shorter bob: leave a visible strip of lower cheek and jaw; retain temple transition.
 const extend=ease((.75-c)/.28);
 const hem=.95+.035*ease((-c-.1)/.85)+.006*Math.sin(7*a+.5)+.003*Math.sin(19*a-.8);
 return previous+(hem-previous)*extend;
}
export function mojiriHairData(sample,compact=false){
 const rows=compact?36:50,cols=compact?112:160,positions=[],colors=[],indices=[];
 const push=(p,c)=>{positions.push(...p);colors.push(...c);};
 const point=(a,t)=>{
  const theta=t*Math.PI/2,s=Math.sin(theta),c=Math.cos(theta);
  const y=2.12-(2.12-mojiriHairline(a))*(1-c),p=sample(y,a);
  const flow=a+.052*Math.sin(a+.6)*s+.026*Math.sin(3*a-.4)*s*s;
  const root=ease(t/.23),wave=root*(.0045*Math.cos(27*flow+.8*Math.sin(4*flow))+.0018*Math.cos(53*flow+.9));
  const front=ease((Math.cos(a)-.25)/.55);
  // The lower side panel hangs over the narrowing cheek instead of hugging the neck.
  const drape=ease((.75-Math.cos(a))/.28),ledge=sample(Math.max(y,.86),a);
  const blend=.84*drape*ease((.9-y)/.15);
  const bx=p[0]+(ledge[0]-p[0])*blend,bz=p[2]+(ledge[2]-p[2])*blend;
  const swell=(.15+.085*Math.sin(Math.PI*t)+.045*(1-front))*s;
  const curl=(.075+.035*(1-front))*ease((t-.83)/.17)*s;
  const volume=swell-curl+wave;
  const lift=.215*c+.008*Math.sin(Math.PI*t)*Math.sin(a-.45);
  const tone=.88+root*(.13*Math.cos(27*flow+.8*Math.sin(4*flow))+.075*Math.cos(53*flow)+.035*Math.sin(9*flow));
  return {p:[bx+volume*Math.sin(a),y+lift,bz+volume*Math.cos(a)],color:[.009*tone,.0085*tone,.009*tone]};
 };
 push([0,2.335,0],[.009,.0085,.009]);
 for(let i=1;i<=rows;i++)for(let j=0;j<cols;j++){const q=point(j*TAU/cols,i/rows);push(q.p,q.color);}
 for(let j=0;j<cols;j++)indices.push(0,1+j,1+(j+1)%cols);
 for(let i=0;i<rows-1;i++)for(let j=0;j<cols;j++){
  const a=1+i*cols+j,b=1+i*cols+(j+1)%cols,c=a+cols,d=b+cols;
  indices.push(a,c,b,b,c,d);
 }
 const last=1+(rows-1)*cols,inner=positions.length/3;
 for(let j=0;j<cols;j++){
  const a=j*TAU/cols,p=sample(mojiriHairline(a)+.035,a);
  push([p[0]-.018*Math.sin(a),p[1],p[2]-.018*Math.cos(a)],[.005,.0048,.005]);
 }
 for(let j=0;j<cols;j++){const n=(j+1)%cols;indices.push(last+j,inner+j,last+n,last+n,inner+j,inner+n);}
 return {positions,colors,indices,rows,cols};
}
export function createMojiriHair(T,sample,compact=false){
 const data=mojiriHairData(sample,compact),g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(data.positions,3));
 g.setAttribute('color',new T.Float32BufferAttribute(data.colors,3));
 g.setIndex(data.indices);g.computeVertexNormals();g.computeBoundingSphere();
 const m=new T.MeshPhysicalMaterial({color:0xffffff,vertexColors:true,roughness:.84,metalness:0,specularIntensity:.28,side:T.DoubleSide});
 const hair=new T.Mesh(g,m);hair.name='Mojiri · sculpted bowl cut';hair.castShadow=false;hair.receiveShadow=false;
 const root=new T.Group();root.name='Avatar · mojiri-hair';root.add(hair);return root;
}

// Stage 2: separate face-slot marker. No modification to painted facial expressions.
export const MOJIRI_MARKER=Object.freeze({id:'mojiri-marker',slot:'face2',name:'모지리 마커 분장',shortName:'모지리 마커',icon:'⭕',description:'관리자 테스트 · 입과 떨어진 둥근 검은색 마커 분장. 원래 입모양과 표정 유지.'});
export function mojiriMarkerSpec(refined=false){
 return {centerY:refined?1.195:1.18,rx:refined?.21:.218,ry:.18,width:.024,power:2.5};
}
export function mojiriMarkerData(sample,compact=false,refined=false){
 const {centerY,rx,ry,width,power}=mojiriMarkerSpec(refined),segments=compact?96:144,positions=[],indices=[];
 // Rounded oval-square ink outline, centered on the existing smile instead of the chin.
 const signed=v=>Math.sign(v)*Math.abs(v)**(2/power);
 for(let j=0;j<segments;j++){
  const a=j*Math.PI*2/segments;
  for(const side of [-1,1]){
   const w=side*width/2+.0015*Math.sin(3*a+.4)+.0007*Math.cos(7*a);
   const x=(rx+w)*signed(Math.cos(a)),y=centerY+(ry+w)*signed(Math.sin(a));
   const r=sample(y,Math.PI/2)[0];
   if(!(r>Math.abs(x)))throw Error('Mojiri marker outside face');
   const p=sample(y,Math.asin(x/r));
   positions.push(p[0],p[1],p[2]+.0045);
  }
 }
 for(let j=0;j<segments;j++){
  const a=j*2,b=a+1,c=((j+1)%segments)*2,d=c+1;
  indices.push(a,b,c,b,d,c);
 }
 return {positions,indices,segments};
}
export function createMojiriMarker(T,sample,compact=false,refined=false){
 const data=mojiriMarkerData(sample,compact,refined),g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(data.positions,3));g.setIndex(data.indices);g.computeVertexNormals();g.computeBoundingSphere();
 const material=new T.MeshStandardMaterial({color:0x211b1b,roughness:1,metalness:0,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 const mesh=new T.Mesh(g,material);mesh.name='Mojiri · flat circular face ink';mesh.castShadow=false;mesh.receiveShadow=false;
 const root=new T.Group();root.name='Avatar · mojiri-marker';root.add(mesh);return root;
}
