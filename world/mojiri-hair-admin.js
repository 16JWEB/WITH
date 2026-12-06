// WITH Mojiri Look — stage 1, administrator-only hair. +Z front, original rig units.
export const MOJIRI_HAIR=Object.freeze({id:'mojiri-hair',slot:'head',name:'모지리 헤어',shortName:'모지리 머리',icon:'💇',description:'관리자 테스트 · 검은 바가지 머리, 둥근 볼륨과 자연스러운 머릿결. 기존 귀와 표정 유지.'});
const TAU=Math.PI*2;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
export function mojiriHairline(a){
 a=Math.atan2(Math.sin(a),Math.cos(a));
 const front=ease((Math.cos(a)-.08)/.68),back=ease((-Math.cos(a)-.05)/.85);
 return 1.43+.49*front-.055*back+.012*Math.sin(a*5+.7)+.009*Math.sin(a*13-.4)+.009*Math.sin(a+.3);
}
export function mojiriHairData(sample,compact=false){
 const rows=compact?30:44,cols=compact?96:144,positions=[],colors=[],indices=[];
 const push=(p,c)=>{positions.push(...p);colors.push(...c);};
 const point=(a,t)=>{
  const theta=t*Math.PI/2,s=Math.sin(theta),c=Math.cos(theta);
  const line=mojiriHairline(a),y=2.12-(2.12-line)*(1-c),p=sample(y,a);
  // Continuous sculpt with broad volume and curved vertical hair flow, not tubes.
  const flow=a+.13*Math.sin(a+.6)*s+.045*Math.sin(3*a-.4)*s*s;
  const wave=.022*Math.cos(24*flow+.65*Math.sin(5*flow))+.008*Math.cos(48*flow+.9);
  const end=ease((1-t)/.21),root=ease(t/.24);
  const relief=wave*root*(.22+.78*end);
  const volume=(.031+.151*end+.018*Math.sin(Math.PI*t))*s+relief;
  const lift=.102*c+.022*Math.sin(Math.PI*t)*Math.sin(a-.45);
  const gloss=.5+.5*Math.cos(24*flow+.65*Math.sin(5*flow));
  const tone=.78+.30*gloss+.09*Math.cos(5*flow-.7);
  return {p:[p[0]+volume*Math.sin(a),y+lift,p[2]+volume*Math.cos(a)],color:[.027*tone,.023*tone,.021*tone]};
 };
 push([0,2.222,0],[.027,.023,.021]);
 for(let i=1;i<=rows;i++)for(let j=0;j<cols;j++){const q=point(j*TAU/cols,i/rows);push(q.p,q.color);}
 for(let j=0;j<cols;j++)indices.push(0,1+j,1+(j+1)%cols);
 for(let i=0;i<rows-1;i++)for(let j=0;j<cols;j++){
  const a=1+i*cols+j,b=1+i*cols+(j+1)%cols,c=a+cols,d=b+cols;
  indices.push(a,c,b,b,c,d);
 }
 // Tucked hem follows real head surface.
 const last=1+(rows-1)*cols,inner=positions.length/3;
 for(let j=0;j<cols;j++){
  const a=j*TAU/cols,p=sample(mojiriHairline(a),a);
  push([p[0]-.018*Math.sin(a),p[1],p[2]-.018*Math.cos(a)],[.015,.013,.012]);
 }
 for(let j=0;j<cols;j++){const n=(j+1)%cols;indices.push(last+j,inner+j,last+n,last+n,inner+j,inner+n);}
 return {positions,colors,indices,rows,cols};
}
export function createMojiriHair(T,sample,compact=false){
 const data=mojiriHairData(sample,compact),g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(data.positions,3));
 g.setAttribute('color',new T.Float32BufferAttribute(data.colors,3));
 g.setIndex(data.indices);g.computeVertexNormals();g.computeBoundingSphere();
 const m=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.57,metalness:0,side:T.DoubleSide});
 const hair=new T.Mesh(g,m);hair.name='Mojiri · sculpted bowl cut';hair.castShadow=false;hair.receiveShadow=false;
 const root=new T.Group();root.name='Avatar · mojiri-hair';root.add(hair);return root;
}

// Stage 2: separate face-slot marker. No modification to painted facial expressions.
export const MOJIRI_MARKER=Object.freeze({id:'mojiri-marker',slot:'face',name:'모지리 마커 분장',shortName:'모지리 마커',icon:'⭕',description:'관리자 테스트 · 입과 떨어진 둥근 검은색 마커 분장. 원래 입모양과 표정 유지.'});
export function mojiriMarkerSpec(refined=false){
 return {centerY:refined?1.16:1.15,radius:refined?.235:.242,width:.034};
}
export function mojiriMarkerData(sample,compact=false,refined=false){
 const {centerY,radius,width}=mojiriMarkerSpec(refined),segments=compact?96:144,positions=[],indices=[];
 // Flat ink in front projection, lifted just enough to avoid depth fighting.
 // Original mouth and animated face textures are never replaced.
 for(let j=0;j<segments;j++){
  const a=j*Math.PI*2/segments;
  for(const side of [-1,1]){
   const r=radius+side*width/2+.002*Math.sin(3*a+.4)+.001*Math.cos(7*a);
   const x=r*Math.cos(a),y=centerY+r*Math.sin(a);
   const rx=sample(y,Math.PI/2)[0];
   if(!(rx>Math.abs(x)))throw Error('Mojiri marker outside face');
   const p=sample(y,Math.asin(x/rx));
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
