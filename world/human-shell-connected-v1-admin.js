// Continuous body surface for the existing HUMAN SHELL V1. Admin only.
// Implicit smooth-union profiles sampled by indexed surface nets. The main
// surface is one connected closed mesh, not overlapping joint spheres.
import {createSkinnedShell} from './human-shell-skin-v1-admin.js?v=1';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
const mix=(a,b,t)=>a+(b-a)*t;
function smin(a,b,k){const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25;}
function profile(rows,t,u,v){
 const lo=rows[0][0],hi=rows.at(-1)[0],q=clamp(t,lo,hi);let i=1;while(i<rows.length-1&&q>rows[i][0])i++;const a=rows[i-1],b=rows[i],f=(q-a[0])/(b[0]-a[0]),rx=mix(a[1],b[1],f),rz=mix(a[2],b[2],f),ox=mix(a[3]||0,b[3]||0,f),oz=mix(a[4]||0,b[4]||0,f);
 return Math.max((Math.hypot((u-ox)/rx,(v-oz)/rz)-1)*Math.min(rx,rz),lo-t,t-hi);
}
const trunk=[[.775,.080,.064,0,-.006],[.81,.135,.095,0,-.010],[.86,.164,.109,0,-.015],[.925,.161,.105,0,-.006],[.985,.141,.094],[1.055,.120,.085],[1.12,.119,.085],[1.19,.134,.096,0,.006],[1.25,.154,.108,0,.012],[1.32,.166,.100,0,.006],[1.38,.183,.083],[1.425,.184,.066],[1.46,.110,.056],[1.492,.051,.046]];
const neck=[[1.415,.090,.062],[1.46,.063,.052],[1.50,.046,.044],[1.55,.045,.044],[1.59,.049,.047],[1.615,.047,.045]];
const head=[[1.535,.028,.039,0,.023],[1.553,.047,.057,0,.017],[1.585,.068,.073,0,.008],[1.624,.080,.082],[1.665,.085,.085],[1.705,.074,.079],[1.732,.052,.058],[1.743,.008,.010]];
const arm=[[.135,.066,.072,-.018,0],[.19,.070,.071,-.002,0],[.24,.064,.063,-.003,0],[.30,.061,.058,-.002,0],[.37,.052,.050],[.44,.042,.044],[.49,.039,.040],[.53,.043,.044],[.59,.043,.044],[.65,.035,.036],[.70,.028,.029],[.745,.023,.025],[.775,.019,.034],[.805,.020,.040],[.825,.017,.036],[.837,.010,.025]];
const leg=[[.015,.029,.033],[.055,.030,.032],[.12,.034,.036],[.21,.047,.050],[.30,.056,.060],[.38,.053,.057],[.445,.045,.050],[.47,.047,.050],[.52,.053,.055],[.59,.065,.066],[.68,.078,.081],[.76,.085,.091],[.835,.087,.097],[.90,.079,.091],[.945,.054,.064]];
const foot=[[ -.008,.012,.025,0,.07],[.005,.043,.105,0,.063],[.028,.046,.112,0,.063],[.052,.042,.092,0,.052],[.085,.031,.047,0,.014],[.105,.024,.030]];
function field(x,y,z){let f=profile(trunk,y,x,z);f=smin(f,profile(neck,y,x,z),.052);f=smin(f,profile(head,y,x,z),.023);for(const d of [-1,1]){f=smin(f,profile(arm,d*x,y-1.435,z),.042);f=smin(f,profile(leg,y,x-d*.095,z),.038);f=smin(f,profile(foot,y,x-d*.095,z),.021);}return f;}
function surface(T){
 const h=.0125,ox=-.875,oy=-.05,oz=-.225,nx=141,ny=147,nz=37,idx=(i,j,k)=>(k*ny+j)*nx+i,values=new Float32Array(nx*ny*nz);
 for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)values[idx(i,j,k)]=field(ox+i*h,oy+j*h,oz+k*h);
 // Resolve rare checkerboard faces before extracting the dual mesh.
 // Flip only the closest-to-isosurface sample; this removes ambiguous
 // four-face dual edges without introducing separate geometry patches.
 let repairs=0;
 for(let pass=0;pass<8;pass++){let changed=0;function resolve(a,b,c,d){const u=values[a]<0,v=values[b]<0;if(u===v||u!==(values[c]<0)||v!==(values[d]<0))return;const m=[a,b,c,d].reduce((x,y)=>Math.abs(values[x])<=Math.abs(values[y])?x:y);values[m]=values[m]<0?Math.max(1e-6,-values[m]):Math.min(-1e-6,-values[m]);changed++;}
 for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){const a=idx(i,j,k),b=idx(i+1,j,k),c=idx(i,j+1,k),d=idx(i,j,k+1);resolve(a,b,idx(i+1,j+1,k),c);resolve(a,b,idx(i+1,j,k+1),d);resolve(a,c,idx(i,j+1,k+1),d);}repairs+=changed;if(!changed)break;}
 const cells=new Int32Array(nx*ny*nz).fill(-1),p=[],tri=[],corner=[[0,0,0],[1,0,0],[0,1,0],[1,1,0],[0,0,1],[1,0,1],[0,1,1],[1,1,1]],edges=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];
 for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){const a=corner.map(([x,y,z])=>values[idx(i+x,j+y,k+z)]);if(a.every(v=>v>=0)||a.every(v=>v<0))continue;let x=0,y=0,z=0,n=0;for(const [u,v] of edges){if((a[u]<0)===(a[v]<0))continue;const t=a[u]/(a[u]-a[v]),A=corner[u],B=corner[v];x+=mix(A[0],B[0],t);y+=mix(A[1],B[1],t);z+=mix(A[2],B[2],t);n++;}cells[idx(i,j,k)]=p.length/3;p.push(ox+(i+x/n)*h,oy+(j+y/n)*h,oz+(k+z/n)*h);}
 function quad(a,b,c,d,positive){if([a,b,c,d].some(v=>v<0))throw Error('Open surface grid');if(positive)tri.push(a,b,c,a,c,d);else tri.push(a,c,b,a,d,c);}
 for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){const a=idx(i,j,k),v=values[a]<0,c=cells[a];if(c<0)continue;
 if(v!==(values[idx(i+1,j,k)]<0))quad(c,cells[idx(i,j-1,k)],cells[idx(i,j-1,k-1)],cells[idx(i,j,k-1)],v);
 if(v!==(values[idx(i,j+1,k)]<0))quad(c,cells[idx(i,j,k-1)],cells[idx(i-1,j,k-1)],cells[idx(i-1,j,k)],v);
 if(v!==(values[idx(i,j,k+1)]<0))quad(c,cells[idx(i-1,j,k)],cells[idx(i-1,j-1,k)],cells[idx(i,j-1,k)],v);}
 const neighbors=Array.from({length:p.length/3},()=>new Set());for(let i=0;i<tri.length;i+=3){const a=tri[i],b=tri[i+1],c=tri[i+2];for(const [u,v] of [[a,b],[b,c],[c,a]]){neighbors[u].add(v);neighbors[v].add(u);}}
 // Light smoothing; each vertex remains shared at the joints.
 for(let pass=0;pass<2;pass++){const out=p.slice();for(let i=0;i<neighbors.length;i++){const ns=neighbors[i];if(!ns.size)continue;for(let d=0;d<3;d++){let sum=0;for(const j of ns)sum+=p[3*j+d];out[3*i+d]=mix(p[3*i+d],sum/ns.size,.25);}}for(let i=0;i<p.length;i++)p[i]=out[i];}
 // Sculpt shallow cheek planes and eye sockets on the shared head surface.
 // Keep topology and bone locations unchanged; no new disconnected body pieces.
 for(let i=0;i<p.length;i+=3){const x=p[i],y=p[i+1],z=p[i+2];if(y<1.555||y>1.71||z<.024)continue;const a=Math.abs(x),front=smooth((z-.024)/.035),cheek=Math.exp(-(((a-.048)/.022)**2)-((y-1.612)/.028)**2),socket=Math.exp(-(((a-.032)/.019)**2)-((y-1.645)/.015)**2),chin=Math.exp(-((x/.034)**2)-((y-1.558)/.016)**2);p[i+2]+=front*(.004*cheek-.004*socket+.003*chin);}
 // Juni's loose cargo silhouette and sleeve folds: deform only existing
 // shared vertices, retain the original indices, and recalculate normals.
 // Fade to zero before crotch, wrist, and ankle transitions.
 for(let i=0;i<p.length;i+=3){
  const x=p[i],y=p[i+1],z=p[i+2],side=x<0?-1:1,a=Math.abs(x);
  if(y>.11&&y<.77){
   const dx=x-side*.095,r=Math.hypot(dx,z),outer=smooth((a-.11)/.05);
   const envelope=smooth((y-.11)/.12)*(1-smooth((y-.64)/.13));
   const pocket=smooth((y-.52)/.035)*(1-smooth((y-.69)/.035))*outer;
   const folds=.0017*Math.sin(y*76+Math.atan2(z,dx)*2)*envelope;
   const delta=.006*envelope+.005*pocket+folds;
   if(r>.015){p[i]+=dx/r*delta;p[i+2]+=z/r*delta;}
  }
  if(a>.38&&a<.65&&y>1.34&&y<1.53){
   const dy=y-1.435,r=Math.hypot(dy,z);
   const e=smooth((a-.38)/.045)*(1-smooth((a-.60)/.05));
   const d=e*(.006+.002*Math.cos(a*115));
   if(r>.014){p[i+1]+=dy/r*d;p[i+2]+=z/r*d;}
  }
  // Broader sneaker sidewalls, with floor height and ankle untouched.
  if(y>.008&&y<.064){
   const dx=x-side*.095,e=smooth((y-.008)/.015)*(1-smooth((y-.044)/.020));
   p[i]+=dx*.10*e;p[i+2]+=(z-.045)*.025*e;
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(tri);g.computeVertexNormals();return g;
}
export function topology(g,count=g.attributes.position.count,triangles=g.index.count/3){const edge=new Map(),parent=Array.from({length:count},(_,i)=>i),find=x=>{while(parent[x]!==x){parent[x]=parent[parent[x]];x=parent[x];}return x;};let used=new Set();for(let i=0;i<triangles*3;i+=3){const a=g.index.getX(i),b=g.index.getX(i+1),c=g.index.getX(i+2);for(const [u,v] of [[a,b],[b,c],[c,a]]){const x=Math.min(u,v),y=Math.max(u,v),id=x+':'+y;edge.set(id,(edge.get(id)||0)+1);parent[find(x)]=find(y);used.add(x);used.add(y);}}return {components:new Set([...used].map(find)).size,boundary:[...edge.values()].filter(n=>n===1).length,nonManifold:[...edge.values()].filter(n=>n>2).length,vertices:count,triangles};}
export function createConnectedShell(T){
 const old=createSkinnedShell(T),V=()=>new T.Vector3();
 function character(){const r=old.character(),src=r.mesh,g=surface(T),p=g.attributes.position,N=g.attributes.normal,sk=r.rig.skeleton,ids=new Map(sk.bones.map((b,i)=>[b.name,i])),P=[],norm=[],C=[],I=[],W=[],indices=Array.from(g.index.array),regions={},bodyCount=p.count,bodyTriangles=indices.length/3;
 const unit=n=>({[n]:1}),blend=(a,b,t)=>{t=clamp(t,0,1);const out={};for(const [k,v] of Object.entries(a))out[k]=(out[k]||0)+v*(1-t);for(const [k,v] of Object.entries(b))out[k]=(out[k]||0)+v*t;return out;};
 function curve(v,keys){if(v<=keys[0][0])return keys[0][1];for(let i=1;i<keys.length;i++)if(v<=keys[i][0])return blend(keys[i-1][1],keys[i][1],smooth((v-keys[i-1][0])/(keys[i][0]-keys[i-1][0])));return keys.at(-1)[1];}
 const torso=y=>curve(y,[[.89,unit('pelvis')],[1.04,unit('spine')],[1.15,unit('spine2')],[1.27,unit('chest')],[1.39,unit('upperChest')],[1.46,blend(unit('upperChest'),unit('neck'),.25)],[1.53,unit('neck')],[1.60,unit('head')]]);
 function armW(x,s){return curve(x,[[.105,unit('upperChest')],[.17,blend(unit('clavicle'+s),unit('scapula'+s),.4)],[.25,unit('upperArm'+s)],[.33,blend(unit('upperArm'+s),unit('upperArmTwist'+s),.25)],[.425,unit('upperArm'+s)],[.49,blend(unit('upperArm'+s),unit('forearm'+s),.5)],[.55,unit('forearm'+s)],[.61,blend(unit('forearm'+s),unit('forearmTwist'+s),.25)],[.69,unit('forearm'+s)],[.75,blend(unit('forearm'+s),unit('hand'+s),.5)],[.80,unit('hand'+s)]]);}
 function legW(y,z,s){return curve(y,[[.00,blend(unit('foot'+s),unit('toe'+s),smooth((z-.085)/.09))],[.055,unit('foot'+s)],[.12,unit('shin'+s)],[.27,blend(unit('shin'+s),unit('shinTwist'+s),.25)],[.40,unit('shin'+s)],[.47,blend(unit('thigh'+s),unit('shin'+s),.5)],[.54,unit('thigh'+s)],[.63,blend(unit('thigh'+s),unit('thighTwist'+s),.20)],[.71,unit('thigh'+s)],[.78,unit('thigh'+s)],[.90,blend(unit('pelvis'),unit('thigh'+s),.35)],[.97,unit('pelvis')]]);}
 const skin=new T.Color(0xd1a58c),shirt=new T.Color(0x18191f),pants=new T.Color(0x282a31),shoe=new T.Color(0xe0e1e2),sole=new T.Color(0xb3b8bd),jacket=new T.Color(0xb8b9c4),seam=new T.Color(0x484a54),warm=new T.Color(0xc58b78),color=new T.Color();
 const shoes={L:[],R:[]};
 for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),abs=Math.abs(x),s=x<0?'L':'R';P.push(x,y,z);norm.push(N.getX(i),N.getY(i),N.getZ(i));
  let w=torso(y);
  if(y<.99){const a=legW(y,z,'L'),b=legW(y,z,'R'),width=.008+.075*smooth((y-.60)/.21),side=smooth((x+width)/(2*width));w=blend(w,blend(a,b,side),smooth((.99-y)/.18));const center=(1-smooth(abs/.105))*smooth((y-.65)/.12)*(1-smooth((y-.90)/.09));w=blend(w,unit('pelvis'),.70*center);}
  if(y>1.26)w=blend(w,armW(abs,s),smooth((abs-.10)/.14)*smooth((y-1.26)/.12));
  if(abs>.24&&y>1.26)w=blend(w,armW(abs,s),smooth((abs-.24)/.05));
  const armSkin=smooth((abs-.154)/.031)*smooth((y-1.29)/.055),neckSkin=smooth((y-(1.375+.047*smooth((abs-.035)/.10)))/.018);
  // Concept 2: black crop top, high-waist cargo trousers, pale rolled sleeves and sneakers.
  // Vertex palette only in pass 1: no additional textures, cloth bones or draw calls.
  const crop=smooth((y-1.075)/.015),waist=smooth((y-.985)/.014),midriff=waist*(1-crop),strap=smooth((abs-.068)/.025)*(1-smooth((abs-.115)/.025))*smooth((y-1.35)/.03)*(1-smooth((y-1.455)/.025));
  color.copy(pants).lerp(shirt,waist).lerp(skin,Math.max(armSkin,neckSkin,midriff)*(1-strap));
  const sleeve=smooth((abs-.38)/.035)*(1-smooth((abs-.64)/.035))*smooth((y-1.34)/.035);color.lerp(jacket,sleeve);
  const pocketBand=smooth((y-.52)/.025)*(1-smooth((y-.70)/.025))*smooth((abs-.145)/.018);const pocketFlap=Math.exp(-(((y-.675)/.014)**2))*pocketBand;color.lerp(seam,.36*pocketBand+.23*pocketFlap);
  const choker=smooth((y-1.495)/.005)*(1-smooth((y-1.514)/.005))*(1-smooth((abs-.055)/.015));color.lerp(shirt,choker);
  if(y<.10)color.lerp(shoe,1-smooth((y-.067)/.028));if(y<.025){color.lerp(sole,1-smooth((y-.012)/.012));shoes[s].push(i);}if(y>1.56&&y<1.66&&z>.045){const blush=Math.exp(-(((abs-.049)/.022)**2)-((y-1.61)/.022)**2);color.lerp(warm,.18*blush*smooth((z-.045)/.025));}C.push(color.r,color.g,color.b);
  const a=Object.entries(w).filter(([,v])=>v>1e-8).sort((a,b)=>b[1]-a[1]).slice(0,4),sum=a.reduce((n,[,v])=>n+v,0);while(a.length<4)a.push(['pelvis',0]);I.push(...a.map(([n])=>ids.get(n)));W.push(...a.map(([,v])=>v/sum));
 }
 const bodyTopology=topology(g);g.dispose();
 // Facial details, hair and original individually articulated fingers
 // remain small accessories. The torso, head, arms, palms, legs and feet
 // are a single manifold. No shoulder caps or separate limb tubes remain.
 const original=src.geometry;
 for(const [name,rg] of Object.entries(r.regions)){if(!/^(nose|mouth|ear|eyeWhite|iris|pupil|brow|hair|bun|templeHair|thumb|index|middle|ring|pinky)/.test(name))continue;
  const start=P.length/3;regions[name]={start,count:rg.count};for(let i=rg.start;i<rg.start+rg.count;i++){for(const [attr,out] of [['position',P],['normal',norm],['color',C],['skinIndex',I],['skinWeight',W]]){const a=original.attributes[attr];for(let j=0;j<a.itemSize;j++)out.push(a.getComponent(i,j));}}
  for(let i=0;i<original.index.count;i+=3){const a=original.index.getX(i),b=original.index.getX(i+1),c=original.index.getX(i+2);if(a>=rg.start&&a<rg.start+rg.count&&b>=rg.start&&b<rg.start+rg.count&&c>=rg.start&&c<rg.start+rg.count)indices.push(start+a-rg.start,start+b-rg.start,start+c-rg.start);}
 }
 const geo=new T.BufferGeometry();for(const [k,a,z] of [['position',P,3],['normal',norm,3],['color',C,3],['skinWeight',W,4]])geo.setAttribute(k,new T.Float32BufferAttribute(a,z));geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(I,4));geo.setIndex(indices);geo.computeBoundingSphere();const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.86,metalness:0});const mesh=new T.SkinnedMesh(geo,mat);mesh.name='HUMAN SHELL continuous';mesh.frustumCulled=false;src.visible=false;r.shell.add(mesh);r.group.updateMatrixWorld(true);mesh.bind(sk);mesh.normalizeSkinWeights();return {...r,mesh,regions,shoes,bodyCount,bodyTriangles,bodyTopology,dispose(){geo.dispose();mat.dispose();r.dispose();}};
 }
 function verify(){const r=character();try{const p=r.mesh.geometry.attributes.position,w=r.mesh.geometry.attributes.skinWeight,ix=r.mesh.geometry.attributes.skinIndex,t=r.bodyTopology; if(t.components!==1||t.boundary!==0||t.nonManifold!==0)throw Error('Nonclosed connected body '+JSON.stringify(t));let err=0;const used=new Set();for(let i=0;i<p.count;i++){let sum=0;for(let j=0;j<4;j++){const a=w.getComponent(i,j),b=ix.getComponent(i,j);if(!Number.isFinite(a)||a<0||b<0||b>=67)throw Error('Invalid skin');sum+=a;if(a>0)used.add(b);}err=Math.max(err,Math.abs(sum-1));}if(err>1e-6||used.size<60||!r.shoes.L.length||!r.shoes.R.length)throw Error('Incomplete skin/sole');if(r.mesh.geometry.index.count/3>45000)throw Error('Geometry budget');return {...t,totalVertices:p.count,totalTriangles:r.mesh.geometry.index.count/3,weightedBones:used.size,maxWeightError:err,soleVertices:r.shoes.L.length+r.shoes.R.length};}finally{r.dispose();}}
 return {character,verify};
}
