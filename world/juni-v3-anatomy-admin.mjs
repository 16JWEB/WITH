// JUNI V3 stage 1: original anatomical quad cage. No V1/V2 surface dependency.
// Units: metres; +Y up, +Z forward, T-pose for future 67-bone retargeting.
// Head and articulated hands deliberately deferred; neck/wrist end caps temporary.
export function buildJuniCage(){
 const p=[],f=[],add=(x,y,z)=>{p.push([x,y,z]);return p.length-1;},quad=(a,b,c,d)=>f.push([a,b,c,d]),N=24,TAU=Math.PI*2;
 const rows=[
 [.825,.170,.111,-.016],[.885,.169,.113,-.016],[.945,.160,.104,-.010],
 [1.015,.133,.087,-.001],[1.085,.122,.081,.003],[1.155,.131,.090,.005],
 [1.215,.148,.105,.010],[1.265,.164,.110,.012],[1.325,.173,.101,.005],
 [1.385,.177,.084,-.003],[1.480,.173,.061,-.007],[1.501,.111,.053,-.005],
 [1.512,.045,.041,-.004],[1.559,.042,.040,0]];
 const rings=rows.map(([y,rx,rz,zc],i)=>Array.from({length:N},(_,j)=>{
  const a=j*TAU/N,s=Math.sin(a),c=Math.cos(a);
  // Front rib plane, subtle paired pectoral contours, rear scapular plane.
  const clav=(i===10?-.005:i===9?-.004:0)*Math.abs(s);
  const front=Math.max(0,c),back=Math.max(0,-c);
  const pec=(i===7?.019:i===8?.013:0)*front*Math.exp(-((Math.abs(s)-.46)**2)/.075);
  const scap=(i===8||i===9?.009:0)*back*Math.exp(-((Math.abs(s)-.55)**2)/.10);
  const trap=(i===10?.008:i===11?.004:0)*(1-Math.abs(s));
  // Spread the posterior pelvic fullness over both junction rings instead of creating a separate bulb.
  const glute=(i===0?.010:i===1?.011:i===2?.004:0)*back*Math.exp(-((Math.abs(s)-.54)**2)/.16);
  return add(rx*s,y-clav+trap,zc+rz*c+pec-scap-glute);
 }));
 const hole=(i,j)=>i>=8&&i<10&&((j>=4&&j<8)||(j>=16&&j<20));
 for(let i=0;i<rings.length-1;i++)for(let j=0;j<N;j++)if(!hole(i,j))quad(rings[i][j],rings[i][(j+1)%N],rings[i+1][(j+1)%N],rings[i+1][j]);
 const cap=loop=>{const c=loop.reduce((a,k)=>a.map((v,d)=>v+p[k][d]/loop.length),[0,0,0]),m=add(...c);for(let j=0;j<loop.length;j++)f.push([loop[j],loop[(j+1)%loop.length],m]);};
 cap(rings.at(-1));
 function extend(loop,axis,sections){
  // Retain boundary order; phase-align each cross section with its opening.
  const d=axis===0?[1,2]:[0,2],center=loop.reduce((a,k)=>a.map((v,i)=>v+p[k][i]/loop.length),[0,0,0]);
  const angles=loop.map(k=>Math.atan2(p[k][d[1]]-center[d[1]],p[k][d[0]]-center[d[0]]));
  let winding=0;for(let j=0;j<angles.length;j++){let q=angles[(j+1)%angles.length]-angles[j];while(q>Math.PI)q-=TAU;while(q< -Math.PI)q+=TAU;winding+=q;}
  if(Math.abs(winding)<Math.PI)throw Error('Degenerate opening');
  const sign=Math.sign(winding),start=angles[0];let prev=loop,section=0;
  // Follow the actual angular spacing at the branch opening, then relax to an even ring.
  const unwrapped=[start];for(let j=1;j<angles.length;j++){let delta=angles[j]-angles[j-1];while(delta>Math.PI)delta-=TAU;while(delta< -Math.PI)delta+=TAU;unwrapped.push(unwrapped[j-1]+delta);}
  for(const [along,u,v,ru,rv] of sections){const blend=Math.min(1,(++section)/3);const next=loop.map((_,j)=>{const a=unwrapped[j]*(1-blend)+(start+sign*j*TAU/loop.length)*blend,q=[0,0,0];q[axis]=along;q[d[0]]=u+ru*Math.cos(a);q[d[1]]=v+rv*Math.sin(a);return add(...q);});
   for(let j=0;j<prev.length;j++)quad(prev[j],prev[(j+1)%prev.length],next[(j+1)%prev.length],next[j]);prev=next;
  }cap(prev);
 }
 // Build one opening and reflect its ordered boundary for the other shoulder.
 // Matching phase eliminates different left/right diagonal twists at the deltoid.
 const armBoundary=[];
 for(let j=4;j<=8;j++)armBoundary.push([8,j]);
 for(let i=9;i<=10;i++)armBoundary.push([i,8]);
 for(let j=7;j>=4;j--)armBoundary.push([10,j]);
 armBoundary.push([9,4]);
 for(const side of [1,-1]){
  const loop=armBoundary.map(([i,j])=>rings[i][side===1?j:(N-j)%N]);
  extend(loop,0,[[.199,1.436,-.006,.054,.064],[.225,1.433,-.006,.056,.060],[.260,1.433,-.005,.052,.055],[.305,1.433,-.004,.048,.048],[.385,1.433,-.002,.044,.042],[.478,1.435,0,.038,.038],[.519,1.435,.002,.043,.042],[.58,1.435,.001,.041,.041],[.66,1.435,0,.032,.034],[.738,1.435,0,.025,.026]].map(([x,...rest])=>[side*x,...rest]));
 }
 // Pelvis bifurcation: both upper-leg openings share one crotch seam.
 const bottom=rings[0],bridge=[bottom[0],add(0,.801,.038),add(0,.790,-.008),add(0,.801,-.054),bottom[12]];
 const right=[...bottom.slice(0,13),...bridge.slice(1,-1).reverse()];
 const left=[...Array.from({length:13},(_,j)=>bottom[(N-j)%N]),...bridge.slice(1,-1).reverse()];
 for(const [s,loop] of [[1,right],[-1,left]])extend(loop,1,[
 [.775,s*.092,-.013,.076,.093],[.710,s*.094,-.008,.069,.082],[.625,s*.097,-.001,.061,.071],[.535,s*.100,.004,.052,.055],
 [.465,s*.100,.009,.043,.046],[.423,s*.101,.002,.044,.046],[.345,s*.100,-.012,.052,.054],[.245,s*.098,-.013,.047,.047],
 [.145,s*.095,-.005,.034,.034],[.084,s*.095,0,.029,.029],[.052,s*.095,.042,.037,.077],[.022,s*.095,.050,.042,.100],[.006,s*.095,.050,.037,.094]]);
 // Orient faces consistently using shared-edge adjacency, then outward volume.
 const edges=new Map();for(let i=0;i<f.length;i++)for(let j=0;j<f[i].length;j++){const a=f[i][j],b=f[i][(j+1)%f[i].length],k=Math.min(a,b)+':'+Math.max(a,b);if(!edges.has(k))edges.set(k,[]);edges.get(k).push([i,a<b?1:-1]);}
 const adj=Array.from({length:f.length},()=>[]);for(const v of edges.values()){if(v.length!==2)throw Error('Open/nonmanifold cage');const [[i,a],[j,b]]=v;adj[i].push([j,-a*b]);adj[j].push([i,-a*b]);}
 const signs=new Array(f.length).fill(0);signs[0]=1;const q=[0];for(let k=0;k<q.length;k++)for(const [j,s] of adj[q[k]]){const v=signs[q[k]]*s;if(signs[j]&&signs[j]!==v)throw Error('Nonorientable');if(!signs[j]){signs[j]=v;q.push(j);}}if(q.length!==f.length)throw Error('Disconnected cage');
 for(let i=0;i<f.length;i++)if(signs[i]<0)f[i].reverse();
 let volume=0;for(const face of f){const a=p[face[0]];for(let j=1;j<face.length-1;j++){const b=p[face[j]],c=p[face[j+1]];volume+=a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0]);}}
 if(volume<0)for(const face of f)face.reverse();
 // Drop orphaned torso vertices inside the shoulder openings.
 const used=[...new Set(f.flat())],map=new Map(used.map((v,i)=>[v,i]));return {positions:used.map(i=>p[i]),faces:f.map(a=>a.map(v=>map.get(v)))};
}
export function subdivideJuni({positions:p,faces:f}){
 const avg=arr=>arr.reduce((a,b)=>a.map((v,i)=>v+b[i]/arr.length),[0,0,0]),fp=f.map(a=>avg(a.map(i=>p[i]))),edges=new Map(),vf=p.map(()=>[]),ve=p.map(()=>[]);
 for(let i=0;i<f.length;i++)for(let j=0;j<f[i].length;j++){const a=f[i][j],b=f[i][(j+1)%f[i].length],k=Math.min(a,b)+':'+Math.max(a,b);vf[a].push(i);if(!edges.has(k)){edges.set(k,{a,b,faces:[]});ve[a].push(k);ve[b].push(k);}edges.get(k).faces.push(i);}
 const out=p.map((v,i)=>{const n=vf[i].length,F=avg(vf[i].map(j=>fp[j])),R=avg(ve[i].map(k=>{const e=edges.get(k);return avg([p[e.a],p[e.b]])}));return v.map((x,d)=>(F[d]+2*R[d]+(n-3)*x)/n);});
 for(const e of edges.values()){if(e.faces.length!==2)throw Error('Subdivision boundary');e.i=out.length;out.push(avg([p[e.a],p[e.b],...e.faces.map(i=>fp[i])]));}
 const first=out.length;out.push(...fp);const faces=[];const key=(a,b)=>Math.min(a,b)+':'+Math.max(a,b);
 for(let i=0;i<f.length;i++)for(let j=0;j<f[i].length;j++){const a=f[i][j],b=f[i][(j+1)%f[i].length],c=f[i][(j+f[i].length-1)%f[i].length];faces.push([a,edges.get(key(a,b)).i,first+i,edges.get(key(c,a)).i]);}
 return {positions:out,faces};
}
export function createJuniV3Body(T,{level=2}={}){
 if(![0,1,2].includes(level))throw Error('Subdivision budget');let cage=buildJuniCage();for(let i=0;i<level;i++)cage=subdivideJuni(cage);
 const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
 // Local anatomical contour correction on the independent V3 cage, identical across LODs.
 // The upper transition receives a shallow lift; axillary and arm-center geometry is unchanged.
 for(const v of cage.positions){const [x,y,z]=v,a=Math.abs(x);if(a>.07&&a<.30&&y>1.435){const lift=.008*Math.exp(-(((a-.158)/.052)**2))*smooth((y-1.435)/.035)*(1-smooth((Math.abs(z+.008)-.025)/.060));v[1]+=lift;}}
 const triangles=[];for(const f of cage.faces)for(let j=1;j<f.length-1;j++)triangles.push(f[0],f[j],f[j+1]);
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(cage.positions.flat(),3));g.setIndex(triangles);g.computeVertexNormals();g.computeBoundingSphere();return g;
}
