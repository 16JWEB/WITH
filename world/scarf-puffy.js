// Admin-only single cloth double-wrap test.
export function scarfPuffyData(bodySurface,compact=false){
 const tau=Math.PI*2,metric=.65,rows=compact?320:448,section=compact?24:32,path=[],arc=[0],positions=[],indices=[],clothPath=[],clothAcross=[];
 const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);},mix=(a,b,t)=>a+(b-a)*t,sp=(x,p)=>Math.sign(x)*Math.pow(Math.abs(x),p);
 const angleAt=(y,x)=>Math.asin(Math.max(-.98,Math.min(.98,x/bodySurface(y,Math.PI/2)[0])));
 function bez(a,b,c,d,n){for(let i=path.length?1:0;i<=n;i++){const t=i/n,v=1-t;path.push(a.map((x,k)=>v*v*v*x+3*v*v*t*b[k]+3*v*t*t*c[k]+t*t*t*d[k]));}}
 // Single continuous strip: center-left hem, two turns, wide rising front cross, right hem.
 for(let i=0;i<=48;i++){const u=i/48,y=.245+.286*u;path.push([angleAt(y,.119+.006*smooth(u)),y]);}
 const firstEnd=path.length-1;
 bez(path.at(-1),[.25,.612],[.42,.695],[.72,.696],48);
 bez([.72,.696],[2.25,.694],[4.72,.694],[tau-.24,.694],160);
 const layerStart=path.length-1;
 bez([tau-.24,.694],[tau+.06,.675],[tau+.40,.605],[tau+.78,.604],48);
 bez([tau+.78,.604],[tau+2.20,.603],[tau+4.52,.597],[2*tau-.90,.574],144);
 const crossStart=path.length-1;
 bez([2*tau-.90,.574],[2*tau-.46,.568],[2*tau+.04,.659],[2*tau+.48,.690],72);
 const entry=angleAt(.535,.369)+2*tau;
 bez([2*tau+.48,.690],[2*tau+.60,.698],[entry-.018,.588],[entry,.535],48);
 const lastStart=path.length-1;
 for(let i=1;i<=48;i++){const u=i/48,y=.535-.255*u;path.push([angleAt(y,.369+.008*smooth(u))+2*tau,y]);}
 for(let i=1;i<path.length;i++)arc.push(arc[i-1]+Math.hypot((path[i][0]-path[i-1][0])*metric,path[i][1]-path[i-1][1]));
 const length=arc.at(-1),layerAt=arc[layerStart],crossAt=arc[crossStart],firstTail=arc[firstEnd],lastTail=length-arc[lastStart];
 let cursor=1;
 for(let i=0;i<=rows;i++){
  const s=i/rows*length;while(cursor<arc.length-1&&arc[cursor]<s)cursor++;
  const u=(s-arc[cursor-1])/(arc[cursor]-arc[cursor-1]),a=path[cursor-1],b=path[cursor],angle=mix(a[0],b[0],u),y=mix(a[1],b[1],u);
  const prev=path[Math.max(0,cursor-2)],next=path[Math.min(path.length-1,cursor+1)];
  const rx=bodySurface(y,Math.PI/2)[0],rz=bodySurface(y,0)[2],lm=Math.hypot(rx*Math.cos(angle),rz*Math.sin(angle)),tx=(next[0]-prev[0])*lm,ty=next[1]-prev[1],len=Math.hypot(tx,ty)||1;
  const end=Math.min(s,length-s),first=s<length/2,tail=1-smooth((end-(first?firstTail:lastTail)+.032)/.18);
  const layer=smooth((s-layerAt)/.26),cross=smooth((s-crossAt)/.26);
  // Two wraps are layered radially, not stacked vertically. Keep the inner one close.
  const half=mix(mix(.073,.083,layer)+.020*cross*(1-tail),first?.115:.108,tail)*(.84+.16*smooth(end/.026));
  const thick=mix(mix(.021,.026,layer),.022,tail)*(.82+.18*smooth(end/.023));
  // Same path, width and length; fuller cross section without moving the inner contact face.
  const puff=mix(mix(.009,.013,layer)+.005*cross,.011,tail)*(.70+.30*smooth(end/.025));
  const offset=(.043*layer+.018*cross)*(1-tail);
  for(let j=0;j<section;j++){
   const t=j/section*tau,w=half*sp(Math.sin(t),.66),q=sp(Math.cos(t),.66);
   const yy=y+w*tx/len*(1-tail),aa=angle-w*ty/len/Math.max(.30,lm);
   const p=bodySurface(yy,aa),br=Math.hypot(p[0],p[2]),centerP=bodySurface(y,aa),centerR=Math.hypot(centerP[0],centerP[2]);
   const localOffset=offset*(.12+.88*smooth((yy-.575)/.070));
   const inner=br+.0015+localOffset,outer=inner+2*thick+.008*Math.max(0,-w/half);
   const roundedEdge=1-.24*Math.pow(Math.abs(Math.sin(t)),8);
   const rad=inner+((outer-inner)+2*puff)*(1+q)*.5*roundedEdge;
   const wrap=[p[0]*rad/br,yy,p[2]*rad/br];
   const center=bodySurface(y,angle),xx=center[0]-(first?1:-1)*w;
   const zBody=bodySurface(y,angleAt(y,xx))[2],contour=zBody-center[2];
   const zMid=Math.max(zBody+.003+thick,center[2]+.007+thick+contour*.78);
   const hem=[xx,y,zMid+thick*q+puff*(1+q)];
   const out=wrap.map((v,k)=>mix(v,hem[k],tail));
   const rr=Math.hypot(out[0],out[2]),theta=Math.atan2(out[0]/bodySurface(out[1],Math.PI/2)[0],out[2]/bodySurface(out[1],0)[2]),surface=bodySurface(out[1],theta),clear=Math.hypot(surface[0],surface[2])+.0025;
   if(rr<clear){out[0]*=clear/rr;out[2]*=clear/rr;}
   positions.push(...out);clothPath.push(s/length);clothAcross.push(j/section);
  }
 }
 for(let i=0;i<rows;i++)for(let j=0;j<section;j++){const a=i*section+j,b=a+section,c=i*section+(j+1)%section,d=c+section;indices.push(a,b,c,b,d,c);}
 for(let j=1;j<section-1;j++){indices.push(0,j,j+1);const a=rows*section;indices.push(a,a+j+1,a+j);}
 let vol=0;for(let i=0;i<indices.length;i+=3){const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3,p=positions;vol+=(p[a]*(p[b+1]*p[c+2]-p[b+2]*p[c+1])+p[a+1]*(p[b+2]*p[c]-p[b]*p[c+2])+p[a+2]*(p[b]*p[c+1]-p[b+1]*p[c]))/6;}
 if(vol<0)for(let i=0;i<indices.length;i+=3)[indices[i+1],indices[i+2]]=[indices[i+2],indices[i+1]];
 return {positions,indices,clothPath,clothAcross,rows,section,turns:Math.abs(path.at(-1)[0]-path[0][0])/tau};
}
export function buildPuffyScarf(T,bodySurface,compact){
 const d=scarfPuffyData(bodySurface,compact),g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(d.positions,3));g.setAttribute('clothPath',new T.Float32BufferAttribute(d.clothPath,1));g.setAttribute('clothAcross',new T.Float32BufferAttribute(d.clothAcross,1));g.setIndex(d.indices);g.computeVertexNormals();g.computeBoundingSphere();
 const mesh=new T.Mesh(g,new T.MeshStandardMaterial({color:0xa9343b,roughness:.96,metalness:0}));mesh.name='Puffy reference — one connected cloth';mesh.castShadow=false;mesh.receiveShadow=false;
 const group=new T.Group();group.name='Avatar · puffy reference scarf test';group.add(mesh);return group;
}
