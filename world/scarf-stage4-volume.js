// Stage 4B: volume and continuity, administrator comparison only.
export function scarfStage4VolumeData(bodySurface,compact=false){
 const tau=Math.PI*2,metric=.65,path=[],arc=[0],rows=compact?216:300,section=compact?24:32;
 const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
 const sp=(x,p)=>Math.sign(x)*Math.pow(Math.abs(x),p);
 const mix=(a,b,t)=>a+(b-a)*t;
 const asin=(y,x)=>Math.asin(Math.max(-.98,Math.min(.98,x/bodySurface(y,Math.PI/2)[0])));
 function bez(a,b,c,d,n){for(let i=path.length?1:0;i<=n;i++){const t=i/n,v=1-t;path.push(a.map((x,k)=>v*v*v*x+3*v*v*t*b[k]+3*v*t*t*c[k]+t*t*t*d[k]));}}
 // Preserve the stage-3 hem center positions and its almost vertical fall.
 for(let i=0;i<=60;i++){const u=i/60,y=.280+.265*u,x=.377-.008*smooth(u);path.push([asin(y,x),y]);}
 const startTurn=path.length-1;
 bez(path.at(-1),[.60,.606],[.42,.648],[.17,.650],48);
 bez([.17,.650],[-.25,.651],[-.75,.635],[-1.16,.640],48);
 bez([-1.16,.640],[-2.49,.647],[-3.95,.638],[-5.16,.685],144);
 const crossStart=path.length-1;
 bez([-5.16,.685],[-5.49,.704],[-5.82,.648],[-6.01,.590],56);
 const tailEntry=asin(.520,.125)-tau;
 bez([-6.01,.590],[-6.14,.55],[tailEntry-.015,.54],[tailEntry,.520],32);
 const endTurn=path.length-1;
 for(let i=1;i<=60;i++){const u=i/60,y=.520-.275*u,x=.125-.006*smooth(u);path.push([asin(y,x)-tau,y]);}
 for(let i=1;i<path.length;i++)arc.push(arc[i-1]+Math.hypot((path[i][0]-path[i-1][0])*metric,path[i][1]-path[i-1][1]));
 const length=arc.at(-1),crossAt=arc[crossStart],positions=[],indices=[],clothPath=[],clothAcross=[];
 const firstTail=arc[startTurn],lastTail=length-arc[endTurn];let cursor=1;
 for(let i=0;i<=rows;i++){
  const s=i/rows*length;while(cursor<arc.length-1&&arc[cursor]<s)cursor++;
  const f=(s-arc[cursor-1])/(arc[cursor]-arc[cursor-1]),a=path[cursor-1],b=path[cursor];
  const angle=mix(a[0],b[0],f),y=mix(a[1],b[1],f);
  const prev=path[Math.max(0,cursor-2)],next=path[Math.min(path.length-1,cursor+1)];
  const rx=bodySurface(y,Math.PI/2)[0],rz=bodySurface(y,0)[2],localMetric=Math.hypot(rx*Math.cos(angle),rz*Math.sin(angle));
  const tx=(next[0]-prev[0])*localMetric,ty=next[1]-prev[1],len=Math.hypot(tx,ty)||1;
  const end=Math.min(s,length-s),isFirst=s<length/2,tailLen=isFirst?firstTail:lastTail;
  const tail=1-smooth((end-tailLen+.045)/.20),cap=.86+.14*smooth(end/.030);
  const half=mix(.084,isFirst?.108:.115,tail)*cap;
  const thick=mix(.028,.022,tail)*(.73+.27*smooth(end/.018));
  const cross=smooth((s-crossAt)/.23)*(1-tail);
  const overlap=.064*cross;
  for(let j=0;j<section;j++){
   const t=j/section*tau,w=half*sp(Math.sin(t),.48),q=sp(Math.cos(t),.55);
   // Width direction smoothly rotates from a horizontal hem into the circumferential wrap.
   const yy=y+w*tx/len*(1-tail);
   const aa=angle-w*ty/len/Math.max(.3,localMetric);
   const p=bodySurface(yy,aa),br=Math.hypot(p[0],p[2]);
   const wrapOuter=Math.hypot((.707+.009*Math.max(-1,Math.min(1,(yy-.632)/.085)))*Math.sin(aa),.651*Math.cos(aa));
   const inner=br+.004+overlap;
   const outer=Math.max(inner+2*thick,wrapOuter+.014+overlap);
   const rad=inner+(outer-inner)*(1+q)*.5;
   const wrap=[p[0]*rad/br,yy,p[2]*rad/br];
   // Reproduce stage-3's broad front-facing, gently curved cross section, not a radial cord.
   const center=bodySurface(y,angle),xx=center[0]-Math.sign(ty||1)*w;
   const zBody=bodySurface(y,asin(y,xx))[2],contour=zBody-center[2];
   const zMid=Math.max(zBody+.004+thick,center[2]+.014+thick+contour*.68);
   const hem=[xx,y,zMid+thick*q];
   const out=wrap.map((v,k)=>mix(v,hem[k],tail));
   // Numerical contact guard during the blend. Do not alter the visible front plane unless necessary.
   const rr=Math.hypot(out[0],out[2]),theta=Math.atan2(out[0]/bodySurface(out[1],Math.PI/2)[0],out[2]/bodySurface(out[1],0)[2]),surface=bodySurface(out[1],theta),clear=Math.hypot(surface[0],surface[2])+.003;
   if(rr<clear){out[0]*=clear/rr;out[2]*=clear/rr;}
   positions.push(...out);clothPath.push(s/length);clothAcross.push(j/section);
  }
 }
 for(let i=0;i<rows;i++)for(let j=0;j<section;j++){const a=i*section+j,b=a+section,c=i*section+(j+1)%section,d=c+section;indices.push(a,b,c,b,d,c);}
 for(let j=1;j<section-1;j++){indices.push(0,j,j+1);const a=rows*section;indices.push(a,a+j+1,a+j);}
 let volume=0;for(let i=0;i<indices.length;i+=3){const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3,p=positions;volume+=(p[a]*(p[b+1]*p[c+2]-p[b+2]*p[c+1])+p[a+1]*(p[b+2]*p[c]-p[b]*p[c+2])+p[a+2]*(p[b]*p[c+1]-p[b+1]*p[c]))/6;}
 if(volume<0)for(let i=0;i<indices.length;i+=3)[indices[i+1],indices[i+2]]=[indices[i+2],indices[i+1]];
 return {positions,indices,clothPath,clothAcross,rows,section};
}
export function buildStage4Volume(T,bodySurface,compact){
 const d=scarfStage4VolumeData(bodySurface,compact),g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(d.positions,3));g.setAttribute('clothPath',new T.Float32BufferAttribute(d.clothPath,1));g.setAttribute('clothAcross',new T.Float32BufferAttribute(d.clothAcross,1));g.setIndex(d.indices);g.computeVertexNormals();g.computeBoundingSphere();
 const mesh=new T.Mesh(g,new T.MeshStandardMaterial({color:0xa9343b,roughness:.96,metalness:0}));mesh.name='Stage 4B — volumetric continuous scarf';mesh.castShadow=false;mesh.receiveShadow=false;
 const group=new T.Group();group.name='Avatar · scarf volume and continuity test';group.add(mesh);return group;
}
