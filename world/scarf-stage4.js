// Stage 4 — single topologically connected closed textile. Admin comparison only.
export function scarfStage4Data(bodySurface,compact=false){
 const tau=Math.PI*2,metric=.65,path=[],arc=[0],section=compact?20:28,rows=compact?180:256;
 const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
 const sp=(x,p)=>Math.sign(x)*Math.pow(Math.abs(x),p);
 // A single unwrapped cloth path: right hem -> inner front -> back -> outer diagonal -> left hem.
 function bez(a,b,c,d,n){for(let i=path.length?1:0;i<=n;i++){const t=i/n,v=1-t;path.push(a.map((x,k)=>v*v*v*x+3*v*v*t*b[k]+3*v*t*t*c[k]+t*t*t*d[k]));}}
 bez([.79,.280],[.71,.365],[.63,.465],[.59,.530],36);
 bez([.59,.530],[.55,.595],[.40,.650],[.19,.650],36);
 bez([.19,.650],[-.23,.650],[-.75,.635],[-1.16,.640],48);
 bez([-1.16,.640],[-2.49,.656],[-3.95,.640],[-5.16,.691],128);
 const crossStart=path.length-1;
 bez([-5.16,.691],[-5.48,.704],[-5.72,.624],[-5.93,.579],48);
 bez([-5.93,.579],[-6.09,.545],[-6.10,.505],[-6.075,.453],36);
 bez([-6.075,.453],[-6.050,.401],[-6.030,.329],[-6.035,.263],36);
 for(let i=1;i<path.length;i++)arc.push(arc[i-1]+Math.hypot((path[i][0]-path[i-1][0])*metric,path[i][1]-path[i-1][1]));
 const length=arc[arc.length-1],crossAt=arc[crossStart],positions=[],indices=[],clothPath=[],clothAcross=[];
 let cursor=1;
 for(let i=0;i<=rows;i++){
  const s=i/rows*length;while(cursor<arc.length-1&&arc[cursor]<s)cursor++;
  const f=(s-arc[cursor-1])/(arc[cursor]-arc[cursor-1]),a=path[cursor-1],b=path[cursor];
  const angle=a[0]+(b[0]-a[0])*f,y=a[1]+(b[1]-a[1])*f;
  const prev=path[Math.max(0,cursor-2)],next=path[Math.min(path.length-1,cursor+1)];
  const rx=bodySurface(y,Math.PI/2)[0],rz=bodySurface(y,0)[2],localMetric=Math.hypot(rx*Math.cos(angle),rz*Math.sin(angle));
  const tx=(next[0]-prev[0])*localMetric,ty=next[1]-prev[1],len=Math.hypot(tx,ty)||1;
  const end=Math.min(s,length-s),tail=1-smooth((end-.27)/.21);
  const cap=.86+.14*smooth(end/.023),half=(.081+.030*tail)*cap,thick=(.027-.004*tail)*(.70+.30*smooth(end/.018));
  const overlap=.061*smooth((s-crossAt)/.24)*(1-.92*tail);
  for(let j=0;j<section;j++){
   const t=j/section*tau,w=half*sp(Math.sin(t),.52),q=sp(Math.cos(t),.58);
   const yy=y+w*tx/len,aa=angle-w*ty/len/Math.max(.30,localMetric);
   const p=bodySurface(yy,aa),br=Math.hypot(p[0],p[2]);
   // Constrain only hidden inner face; the visible wrap has its own smooth elliptical contour.
   const wrapRadius=Math.hypot(.702*Math.sin(aa),.644*Math.cos(aa));
   const inner=br+.004+overlap;
   const outer=Math.max(inner+2*thick,wrapRadius+.012+overlap);
   const fittedOuter=outer*(1-tail)+(inner+2*thick)*tail;
   const rad=inner+(fittedOuter-inner)*(1+q)*.5;
   positions.push(p[0]*rad/br,yy,p[2]*rad/br);clothPath.push(s/length);clothAcross.push(j/section);
  }
 }
 for(let i=0;i<rows;i++)for(let j=0;j<section;j++){
  const a=i*section+j,b=a+section,c=i*section+(j+1)%section,d=c+section;indices.push(a,b,c,b,d,c);
 }
 for(let j=1;j<section-1;j++){indices.push(0,j,j+1);const a=rows*section;indices.push(a,a+j+1,a+j);}
 let volume=0;for(let i=0;i<indices.length;i+=3){const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3,p=positions;volume+=(p[a]*(p[b+1]*p[c+2]-p[b+2]*p[c+1])+p[a+1]*(p[b+2]*p[c]-p[b]*p[c+2])+p[a+2]*(p[b]*p[c+1]-p[b+1]*p[c]))/6;}
 if(volume<0)for(let i=0;i<indices.length;i+=3)[indices[i+1],indices[i+2]]=[indices[i+2],indices[i+1]];
 return {positions,indices,clothPath,clothAcross,rows,section};
}
export function buildStage4(T,bodySurface,compact){
 const d=scarfStage4Data(bodySurface,compact),g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(d.positions,3));g.setAttribute('clothPath',new T.Float32BufferAttribute(d.clothPath,1));g.setAttribute('clothAcross',new T.Float32BufferAttribute(d.clothAcross,1));g.setIndex(d.indices);g.computeVertexNormals();g.computeBoundingSphere();
 const mesh=new T.Mesh(g,new T.MeshStandardMaterial({color:0xa9343b,roughness:.96,metalness:0}));mesh.name='Stage 4 — one continuous closed scarf surface';mesh.castShadow=false;mesh.receiveShadow=false;
 const group=new T.Group();group.name='Avatar · scarf integrated stage 4';group.add(mesh);return group;
}
