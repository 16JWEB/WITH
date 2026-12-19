// Academy apprentice; the original in-game model remains a loading/error fallback.
// quest/shop/dialog and world positioning remain in index.html.
// Merge opaque meshes sharing a material within each rigid/animated pivot.
// Bake local transforms and retain indexed geometry, original normals and winding.
// Never combine across moving pivots, or touch transparent sprites or the animated crystal.
function batchApprenticeMeshes(T,group,excluded=new Set(),retired=new Set()){
 let before=0,after=0;
 for(const child of [...group.children])if(child.isGroup){const stats=batchApprenticeMeshes(T,child,excluded,retired);before+=stats.before;after+=stats.after;}
 const buckets=new Map();
 for(const child of [...group.children]){
  if(!child.isMesh)continue;before++;after++;
  const m=child.material,g=child.geometry;
  if(excluded.has(child)||Array.isArray(m)||m.transparent||m.map||!g?.attributes.position||!g.attributes.normal||child.children.length||child.scale.x*child.scale.y*child.scale.z<=0)continue;
  if(!buckets.has(m))buckets.set(m,[]);buckets.get(m).push(child);
 }
 for(const [material,items] of buckets){
  if(items.length<2)continue;
  const total=items.reduce((n,o)=>n+o.geometry.attributes.position.count,0),count=items.reduce((n,o)=>n+(o.geometry.index?.count??o.geometry.attributes.position.count),0);
  const pos=new Float32Array(total*3),nor=new Float32Array(total*3),indices=total>65535?new Uint32Array(count):new Uint16Array(count);
  const p=new T.Vector3(),n=new T.Vector3(),normalMatrix=new T.Matrix3();let vertex=0,index=0;
  for(const o of items){
   o.updateMatrix();normalMatrix.getNormalMatrix(o.matrix);
   const g=o.geometry,pp=g.attributes.position,nn=g.attributes.normal;
   for(let i=0;i<pp.count;i++){p.fromBufferAttribute(pp,i).applyMatrix4(o.matrix).toArray(pos,(vertex+i)*3);n.fromBufferAttribute(nn,i).applyNormalMatrix(normalMatrix).toArray(nor,(vertex+i)*3);}
   if(g.index){for(let i=0;i<g.index.count;i++)indices[index++]=vertex+g.index.getX(i);}else{for(let i=0;i<pp.count;i++)indices[index++]=vertex+i;}
   vertex+=pp.count;
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nor,3));g.setIndex(new T.BufferAttribute(indices,1));g.computeBoundingBox();g.computeBoundingSphere();
  const mesh=new T.Mesh(g,material);mesh.name='Apprentice material batch';mesh.castShadow=false;group.add(mesh);for(const o of items){retired.add(o.geometry);group.remove(o);}after-=items.length-1;
 }
 return {before,after};
}
export function buildApprenticeVisual(T,{room,x,z,optimize=true,loadApprovedModel=false,dancePlayer=false,walkerPreview=false}){
 const root=new T.Group();root.name='Santa apprentice · replaceable human visual';root.position.set(x,0,z);root.rotation.y=-.55;room.root.add(root);
 const model=new T.Group();model.name='Apprentice visual pivot';root.add(model);
 const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.75,...extra});
 const skin=mat(0xf6d3d2,{roughness:.85}),hair=mat(0x83518e,{roughness:.54}),hairLight=mat(0xc58abf,{roughness:.48}),lav=mat(0xac91d8),purple=mat(0x6d509d),cream=mat(0xf4e9dc),black=mat(0x24213b,{roughness:.81}),cloth=mat(0x302b4b,{roughness:.88}),fold=mat(0x49405e,{roughness:.85}),gold=mat(0xe8c277,{metalness:.35}),eye=mat(0x311c3d),iris=mat(0xc32e61),lip=mat(0xaf627e),white=mat(0xfff5ef),glow=mat(0xc5a6ff,{emissive:0x9870e8,emissiveIntensity:1.1}),sigilMat=mat(0xbceaff,{emissive:0x79b5ff,emissiveIntensity:2.3}),pinkGlow=mat(0xffb6f1,{emissive:0xff56bc,emissiveIntensity:2.1});
 const hairShade=mat(0x674070,{roughness:.58}),hairShine=mat(0xdca0ce,{roughness:.55}),bootMat=mat(0x262136,{roughness:.43}),soleMat=mat(0x151321,{roughness:.85}),laceMat=mat(0x61516c,{roughness:.85}),blush=mat(0xf2bbc3);
 const sphere=new T.SphereGeometry(1,24,18),cube=new T.BoxGeometry(1,1,1);
 function mesh(parent,geo,m,x,y,z,sx=1,sy=1,sz=1){const o=new T.Mesh(geo,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=false;parent.add(o);return o;}
 const ball=(p,m,x,y,z,a,b,c)=>mesh(p,sphere,m,x,y,z,a,b,c);
 const box=(p,m,x,y,z,a,b,c)=>mesh(p,cube,m,x,y,z,a,b,c);
 function limb(p,m,a,b,r1,r2){const v=new T.Vector3(...b).sub(new T.Vector3(...a)),mid=new T.Vector3(...a).addScaledVector(v,.5);const o=mesh(p,new T.CylinderGeometry(r2,r1,v.length(),20),m,mid.x,mid.y,mid.z);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());return o;}
 // Closed elliptical lofts make continuous clothing silhouettes, rather than stacked primitive spheres.
 function loft(p,m,rows,n=32){const verts=[],idx=[];for(const [y,cx,cz,rx,rz] of rows)for(let i=0;i<n;i++){const a=2*Math.PI*i/n;verts.push(cx+rx*Math.cos(a),y,cz+rz*Math.sin(a));}
  for(let j=0;j<rows.length-1;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n,c=a+n,d=b+n;idx.push(a,c,b,b,c,d);}
  idx.push(...Array.from({length:n-2},(_,i)=>[0,i+1,i+2]).flat());const k=(rows.length-1)*n;idx.push(...Array.from({length:n-2},(_,i)=>[k,k+i+2,k+i+1]).flat());
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setIndex(idx);g.computeVertexNormals();return mesh(p,g,m,0,0,0);
 }
 function stroke(p,m,pts,r=.012){const curve=new T.CatmullRomCurve3(pts.map(a=>new T.Vector3(...a)));return mesh(p,new T.TubeGeometry(curve,Math.max(8,pts.length*5),r,6,false),m,0,0,0);}
 // Resample longitudinal profiles for rounded hair ribbons and face surfaces.
 function smoothRows(rows,steps=3){
  const out=[];
  for(let i=0;i<rows.length-1;i++){
   const a=rows[Math.max(0,i-1)],b=rows[i],c=rows[i+1],d=rows[Math.min(rows.length-1,i+2)];
   for(let j=0;j<steps;j++){const u=j/steps,u2=u*u,u3=u2*u;
    out.push(b.map((v,k)=>{if(k===0)return v+(c[k]-v)*u;const q=.5*((2*v)+(-a[k]+c[k])*u+(2*a[k]-5*v+4*c[k]-d[k])*u2+(-a[k]+3*v-3*c[k]+d[k])*u3);return k>=3?Math.max(.002,q):q;}));
   }
  }
  out.push(rows[rows.length-1]);return out;
 }
 function strand(p,m,pts,widths,depth=.55){const rows=pts.map((a,i)=>[a[1],a[0],a[2],widths[i],Math.max(.006,widths[i]*depth)]).sort((a,b)=>a[0]-b[0]);return loft(p,m,smoothRows(rows,3),12);}
 // Loose oversized black hoodie with shoulders, dropped hem, cuffs, subtle folds and a pocket.
 loft(model,cloth,[[1.22,0,0,.35,.16],[1.27,0,0,.385,.205],[1.40,0,.01,.35,.217],[1.64,0,.015,.325,.207],[1.84,0,0,.35,.19],[1.99,0,0,.30,.16],[2.07,0,0,.17,.125]]);
 loft(model,black,[[1.22,0,0,.35,.16],[1.25,0,0,.384,.203],[1.28,0,0,.38,.207]]);
 loft(model,cloth,[[1.29,0,.188,.19,.024],[1.35,0,.201,.23,.028],[1.43,0,.200,.205,.021],[1.48,0,.194,.14,.017]],24);
 for(const d of [-1,1]){stroke(model,black,[[d*.31,1.30,.13],[d*.265,1.47,.15],[d*.28,1.60,.14]],.009);stroke(model,fold,[[d*.15,1.30,.212],[d*.20,1.36,.225],[d*.205,1.43,.213]],.007);stroke(model,laceMat,[[d*.07,2.02,.151],[d*.085,1.93,.177],[d*.10,1.85,.198]],.009);stroke(model,fold,[[d*.29,1.78,.12],[d*.23,1.74,.16],[d*.19,1.71,.177]],.007);}
 // Chest magic seal: a luminous circle, star and arc marks.
 const chest=new T.Group();chest.position.set(0,1.66,.225);model.add(chest);
 mesh(chest,new T.TorusGeometry(.13,.009,8,40),sigilMat,0,0,0);
 const star=[];for(let i=0;i<=5;i++){const a=Math.PI/2+i*4*Math.PI/5;star.push([.13*Math.cos(a),.13*Math.sin(a),.004]);}stroke(chest,sigilMat,star,.009);
 for(let i=0;i<8;i++){const a=i*Math.PI/4;stroke(chest,sigilMat,[[.137*Math.cos(a),.137*Math.sin(a),0],[.17*Math.cos(a),.17*Math.sin(a),0]],.007);}
 // Human facial proportions, a softly tapered chin, shaped eyes and lashes.
 ball(model,skin,0,2.09,0,.105,.16,.10);mesh(model,new T.CylinderGeometry(.115,.115,.06,24),black,0,2.115,0);
 const head=new T.Group();head.position.set(0,2.42,.025);head.scale.set(.91,1.02,.94);model.add(head);
 const faceRows=smoothRows([[-.235,0,.055,.025,.039],[-.21,0,.052,.085,.103],[-.158,0,.037,.145,.155],[-.073,0,.014,.186,.197],[.035,0,0,.207,.211],[.14,0,-.008,.195,.189],[.22,0,-.02,.13,.13],[.25,0,-.02,.025,.03]],3);
 loft(head,skin,faceRows,48);
 function faceSurface(x,y){let k=0;while(k<faceRows.length-2&&faceRows[k+1][0]<y)k++;const a=faceRows[k],b=faceRows[k+1],f=T.MathUtils.clamp((y-a[0])/(b[0]-a[0]),0,1),v=a.map((n,i)=>T.MathUtils.lerp(n,b[i],f));return v[2]+v[4]*Math.sqrt(Math.max(0,1-((x-v[1])/v[3])**2));}
 function cheekTint(x,y){const verts=[x,y,faceSurface(x,y)+.003],indices=[];for(let i=0;i<24;i++){const a=2*Math.PI*i/24,px=x+.031*Math.cos(a),py=y+.010*Math.sin(a);verts.push(px,py,faceSurface(px,py)+.003);}for(let i=0;i<24;i++)indices.push(0,1+i,1+(i+1)%24);const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setIndex(indices);g.computeVertexNormals();mesh(head,g,blush,0,0,0);}
 ball(head,hairShade,0,.109,-.065,.225,.226,.205);
 for(const d of [-1,1]){
  const eyes=new T.Group();eyes.position.set(d*.09,-.006,.190);eyes.rotation.y=d*.18;eyes.rotation.z=d*.055;head.add(eyes);
  ball(eyes,eye,0,0,0,.075,.037,.023);ball(eyes,white,0,-.006,.012,.065,.027,.018);
  ball(eyes,iris,0,-.004,.027,.031,.028,.013);ball(eyes,eye,0,-.002,.038,.013,.020,.006);ball(eyes,white,-.012,.013,.043,.010,.010,.005);ball(eyes,white,.013,-.015,.041,.005,.005,.003);
  stroke(eyes,eye,[[-.065,.012,.008],[-.027,.031,.025],[.027,.031,.025],[.071,.012,.005]],.008);
  stroke(eyes,eye,[[d*.057,.014,.01],[d*.082,.027,.005]],.006);
  stroke(head,hair,[[d*.045,.075,.209],[d*.095,.09,.201],[d*.15,.067,.181]],.009);
  cheekTint(d*.127,-.082);
 }
 ball(head,skin,0,-.064,faceSurface(0,-.064)+.002,.015,.023,.012);
 const smile=[[-.040,-.130],[-.024,-.140],[0,-.144],[.024,-.140],[.040,-.130]].map(([x,y])=>[x,y,faceSurface(x,y)+.006]);stroke(head,lip,smile,.004);
 // Deep hood shell with open front, a pointed top and double cloth trim.
 const hood=new T.Group();head.add(hood);const hVerts=[],hIdx=[],hn=48,hr=22,opening=1.03;
 function hoodPoint(a,v){const sy=Math.sin(v)*Math.sin(a),cx=Math.cos(v)*Math.sin(a),peak=Math.max(0,sy)**7*.065,lower=Math.max(0,-Math.sin(v))*Math.sin(a);return [(.337+.048*lower)*cx,.005+.325*sy+peak-.085*lower,-.047+.35*Math.cos(a)+.035*Math.max(0,sy)-.19*lower*lower];}
 for(let j=0;j<=hr;j++){const a=opening+(Math.PI-opening)*j/hr;for(let i=0;i<=hn;i++){const v=2*Math.PI*i/hn;hVerts.push(...hoodPoint(a,v));}}
 for(let j=0;j<hr;j++)for(let i=0;i<hn;i++){const a=j*(hn+1)+i,b=a+1,c=a+hn+1;hIdx.push(a,b,c,b,c+1,c);}
 const hg=new T.BufferGeometry();hg.setAttribute('position',new T.Float32BufferAttribute(hVerts,3));hg.setIndex(hIdx);hg.computeVertexNormals();
 const hoodMat=mat(0x30283e,{side:T.DoubleSide,roughness:.86});mesh(hood,hg,hoodMat,0,0,0);
 const rim=[];for(let i=0;i<=40;i++){const v=-.48+(Math.PI+.96)*i/40;rim.push(hoodPoint(opening,v));}stroke(hood,fold,rim,.010);
 // Bangs and layered long mauve hair, in front of the hood and down to the hips.
 const bangs=[[-.164,-.005,.17],[-.107,.015,.198],[-.055,.04,.215],[.004,.027,.222],[.061,.041,.215],[.118,.01,.195],[.167,-.012,.167]];
 bangs.forEach(([x,y,z],i)=>{strand(head,i%3===0?hairLight:hair,[[x,y,z],[x*.96,.12,z+.012],[x*.64,.21,.17],[x*.42,.246,.10]],[.003,.033,.041,.025],.43);});
 const longHair=new T.Group();model.add(longHair);
 for(const d of [-1,1]){
  for(let i=0;i<9;i++){const a=.18+i*.025,b=.24+i*.035,c=.26+i*.040,z=-.22+i*.032,tip=.68+(i%3)*.13+i*.012;
   strand(longHair,i%4===1?hairLight:i%4===0?hairShade:hair,[[d*(c+.035*Math.sin(i+1)),tip,z+.07],[d*(c+.07),1.02,z],[d*c,1.36,z-.045],[d*b,1.76,z-.025],[d*a,2.14,-.09+i*.017],[d*(.13+i*.013),2.43,-.09+i*.013]],[.003,.027,.042,.047,.045,.029],.48);
  }
  for(let i=0;i<3;i++){const a=.145+i*.042;strand(longHair,i===1?hairLight:hair,[[d*(.25+i*.038),1.47+i*.12,.196],[d*(.30+i*.016),1.75,.212],[d*(.25+i*.02),2.06,.178],[d*a,2.37,.12]],[.003,.031,.045,.032],.42);}
 }
 // Relaxed baggy joggers, ankle cuffs and black lace-up boots.
 const arms=[],legs=[];
 for(const d of [-1,1]){
  const leg=new T.Group();leg.position.set(d*.19,0,0);model.add(leg);legs.push(leg);
  loft(leg,black,[[.34,d*.025,0,.088,.095],[.40,d*.035,0,.137,.124],[.49,d*.05,.012,.173,.15],[.56,d*.035,-.012,.147,.137],[.68,d*.04,.015,.166,.155],[.80,d*.035,0,.17,.163],[1.00,0,0,.173,.174],[1.23,-d*.015,0,.165,.17],[1.33,-d*.018,0,.155,.16]]);
  for(let i=0;i<4;i++)stroke(leg,i%2?fold:cloth,[[d*.115,.42+i*.13,.105],[d*.018,.46+i*.13,.15],[-d*.10,.49+i*.13,.108]],.008);
  loft(leg,fold,[[.30,d*.025,0,.098,.115],[.35,d*.025,0,.11,.12],[.40,d*.025,0,.12,.13]]);
  limb(leg,skin,[d*.025,.26,0],[d*.025,.36,0],.081,.08);
  loft(leg,bootMat,[[.055,d*.025,.055,.117,.205],[.11,d*.025,.05,.12,.20],[.20,d*.025,.015,.102,.125],[.33,d*.025,0,.096,.096]]);
  loft(leg,soleMat,[[.015,d*.025,.055,.122,.211],[.05,d*.025,.055,.128,.215],[.075,d*.025,.055,.12,.203]]);box(leg,soleMat,d*.025,.029,-.057,.20,.055,.15);
  for(let i=0;i<5;i++){const y=.145+i*.032,z=.157-i*.013;for(const q of [-1,1])ball(leg,gold,d*.025+q*.04,y,z,.009,.009,.006);stroke(leg,laceMat,[[d*.025-.04,y,z],[d*.025+.04,y+.018,z-.003]],.005);stroke(leg,laceMat,[[d*.025+.04,y,z],[d*.025-.04,y+.018,z-.003]],.005);}
  // Sleeve is bent at the elbow, with layered cuffs and an open hand.
  const arm=new T.Group();arm.position.set(d*.30,1.94,0);model.add(arm);arms.push(arm);
  limb(arm,cloth,[0,0,0],[d*.19,-.34,.035],.14,.155);ball(arm,cloth,d*.19,-.34,.035,.15,.15,.15);
  limb(arm,cloth,[d*.19,-.34,.035],[d*.27,-.10,.19],.15,.11);
  limb(arm,fold,[d*.245,-.17,.15],[d*.27,-.10,.19],.12,.11);
  const hand=new T.Group();hand.position.set(d*.29,-.035,.22);hand.rotation.z=-d*.48;hand.rotation.x=-.38;arm.add(hand);
  ball(hand,skin,0,0,0,.062,.076,.031);
  for(let i=0;i<4;i++){const fx=(i-1.5)*.028,spread=(i-1.5)*.014,len=[.067,.091,.086,.063][i];const a=[fx,.045,0],b=[fx+spread*.55,.045+len*.58,.009],c=[fx+spread,.045+len,.029];limb(hand,skin,a,b,.013,.011);ball(hand,skin,...b,.011,.011,.011);limb(hand,skin,b,c,.011,.008);ball(hand,skin,...c,.008,.009,.008);}
  limb(hand,skin,[-d*.043,-.012,.008],[-d*.083,.032,.025],.020,.014);limb(hand,skin,[-d*.083,.032,.025],[-d*.09,.062,.045],.014,.010);
 }
 const fallbackSoleY=Math.min(...legs.map(leg=>new T.Box3().setFromObject(leg,true).min.y));
 model.position.y=-fallbackSoleY;
 // Hand magic, held slightly above the palms; no actual gameplay or collision changes.
 const haloSize=48,haloPixels=new Uint8Array(haloSize*haloSize*4);for(let y=0;y<haloSize;y++)for(let x=0;x<haloSize;x++){const r=Math.hypot((x+.5-haloSize/2)/(haloSize/2),(y+.5-haloSize/2)/(haloSize/2)),i=(y*haloSize+x)*4;haloPixels[i]=255;haloPixels[i+1]=112;haloPixels[i+2]=218;haloPixels[i+3]=Math.round(170*Math.max(0,1-r)**2);}const haloTexture=new T.DataTexture(haloPixels,haloSize,haloSize);haloTexture.needsUpdate=true;
 const haloMat=new T.SpriteMaterial({map:haloTexture,transparent:true,depthWrite:false,blending:T.AdditiveBlending});const coreMat=new T.MeshBasicMaterial({color:0xffe2f6});
 const handOrbs=arms.map((arm,i)=>{const d=i?1:-1,g=new T.Group();g.position.set(d*.29,.23,.23);arm.add(g);ball(g,coreMat,0,0,0,.036,.036,.036);const halo=new T.Sprite(haloMat);halo.scale.set(.46,.46,1);g.add(halo);const a=mesh(g,new T.TorusGeometry(.106,.005,6,32),pinkGlow,0,0,0);a.rotation.x=.25;const ring=mesh(g,new T.TorusGeometry(.075,.004,6,24),pinkGlow,0,0,0);ring.rotation.y=.8;for(let k=0;k<4;k++){const q=k*Math.PI/2;ball(g,pinkGlow,.14*Math.cos(q),.14*Math.sin(q),0,.009,.009,.009);}return g;});
 // Compact study nook on the enlarged academy only. Front is unobstructed.
 let crystal=null,space=null;
 if(room.academyInterior){
  space=new T.Group();space.position.set(x,0,z);room.root.add(space);
  const rugRadius=3.8,rugThickness=.025,rugCenterY=.015;
  mesh(space,new T.CylinderGeometry(rugRadius,rugRadius,rugThickness,48),mat(0xcbb3e8),0,rugCenterY,0);
  const rugTop=rugCenterY+rugThickness/2;
  (room.walkableSurfaces??=[]).push({x,z,r:rugRadius,y:rugTop});
  root.position.y=rugTop;
  const ring=mesh(space,new T.TorusGeometry(3.6,.025,8,48),gold,0,.035,0);ring.rotation.x=-Math.PI/2;
  const inner=mesh(space,new T.TorusGeometry(1.25,.018,8,32),glow,0,.038,0);inner.rotation.x=-Math.PI/2;
  // Bookshelf and potion stand behind the NPC, outside the approach path.
  box(space,purple,0,1.40,-3.8,4.2,2.8,.65);
  for(let y=.4;y<2.7;y+=.8){box(space,gold,0,y,-3.36,4.1,.07,.42);for(let j=0;j<7;j++){const h=.35+(j%3)*.12;box(space,[lav,cream,purple][j%3],-1.65+j*.53,y+h/2+.05,-3.32,.32,h,.28);}}
  box(space,purple,2.5,.65,-1.8,1.25,1.3,1.0);box(space,cream,2.5,1.35,-1.8,1.45,.14,1.15);
  crystal=mesh(space,new T.OctahedronGeometry(.24),glow,2.5,1.85,-1.8);
  for(const d of [-1,1]){ball(space,d<0?lav:gold,2.5+d*.45,1.56,-1.75,.11,.17,.11);box(space,gold,2.5+d*.45,1.72,-1.75,.11,.06,.11);}
  box(space,purple,-2.5,.75,-1.5,.16,1.5,.16);box(space,gold,-2.5,1.47,-1.5,.9,.10,.65);
  for(const d of [-1,1]){const page=box(space,cream,-2.5+d*.22,1.56,-1.5,.43,.045,.56);page.rotation.z=d*-.15;}
  for(let i=0;i<5;i++)room.obstacles.push({x:x-1.8+i*.9,z:z-3.8,r:.52,h:2.8});
  room.obstacles.push({x:x+2.5,z:z-1.8,r:.72,h:1.5},{x:x-2.5,z:z-1.5,r:.5,h:1.6});
 }
 let approved=null;
 async function loadApproved(){
  const {GLTFLoader}=await import("three/addons/loaders/GLTFLoader.js");
  async function parseAsset(useWalker,walkerVersion=5){
   const url=new URL(useWalker?`./assets/academy-apprentice-pixal-walker-v${walkerVersion}.${walkerVersion===5?"wpk":"glb"}.gz`:"./assets/academy-apprentice-cotton-v1.glb.gz",import.meta.url);
   const response=await fetch(url);
   if(!response.ok)throw new Error("Approved apprentice HTTP "+response.status);
   let bytes=await response.arrayBuffer();
   const signature=new Uint8Array(bytes,0,2);
   if(signature[0]===31&&signature[1]===139){
    bytes=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
   }
   if(useWalker&&walkerVersion===5){const {unpackApprenticeWalker}=await import("./apprentice-walker-unpack.mjs?v=1");bytes=unpackApprenticeWalker(bytes);}
   if(dancePlayer&&!useWalker){
    const {patchApprenticeBootJoints}=await import('./apprentice-boot-skin-patch.mjs?v=1');
    patchApprenticeBootJoints(bytes);
   }
   return new GLTFLoader().parseAsync(bytes,new URL(".",url).href);
  }
  let gltf;
  if(walkerPreview){for(const version of [5,4,3,2,1]){try{gltf=await parseAsset(true,version);break;}catch(error){console.warn("Pixal walker version "+version+" unavailable",error);}}}
  if(!gltf)gltf=await parseAsset(false);
  const scene=gltf.scene;
  // Offline calibration in the approved GLB's anatomical frame: palm normal is
  // triangulated from wrist, middle and the index-to-little knuckle line.
  // Shoulder aim is retained; the twist is shared by the forearm and wrist.
  const posedArms={
   L:[[-.003445242,.002985877,.394088660,.919061121],[.658686440,-.628750599,-.086339197,.404166304],[.457344761,.000996842,.037752219,.888487223]],
   R:[[-.003444838,-.002985527,-.394089412,.919060800],[.658684666,.628752119,.086340712,.404166506],[.457344737,-.000995821,-.037750980,.888487289]]
  };
  const hands=["L","R"].map(side=>{
   const bone=name=>scene.getObjectByName("J_Bip_"+side+"_"+name);
   const joints=["UpperArm","LowerArm","Hand"].map(bone);
   const contact=["Thumb3","Index2","Middle2"].map(bone);
   if([...joints,...contact].some(b=>!b))throw new Error("Approved apprentice hand bones missing");
   joints.forEach((joint,i)=>joint.quaternion.fromArray(posedArms[side][i]).normalize());
   return {contact};
  });
  scene.name='Approved apprentice dance rig';scene.rotation.y=Math.PI;scene.updateMatrixWorld(true);
  const b=new T.Box3().setFromObject(scene,true),height=b.max.y-b.min.y;
  if(!Number.isFinite(height)||height<.8||height>2.6)throw new Error("Approved apprentice bounds invalid");
  scene.scale.setScalar(2.66/height);scene.position.y=-b.min.y*scene.scale.y;scene.userData.apprenticeGroundY=scene.position.y;
  scene.traverse(o=>{if(o.isMesh){o.castShadow=false;if(o.isSkinnedMesh)o.frustumCulled=false;}});
  root.add(scene);root.updateMatrixWorld(true);
  const visualOrbs=handOrbs.map((orb,i)=>{const v=orb.clone();root.add(v);return v;});
  model.visible=false;approved={scene,hands,visualOrbs,groundY:scene.position.y};
  root.userData.apprenticeAppearance="approved";
 }
 function update(t,{dancing=false}={}){const beat=t*2.6;head.rotation.y=.045*Math.sin(t*.8);longHair.rotation.z=.012*Math.sin(beat);arms[0].rotation.z=-.13+.06*Math.sin(beat);arms[1].rotation.z=.13-.06*Math.sin(beat);arms[0].rotation.x=.08*Math.sin(beat);arms[1].rotation.x=-.08*Math.sin(beat);handOrbs.forEach((o,i)=>{o.position.y=.23+.035*Math.sin(beat+i);o.rotation.y=t*.8+i;const pulse=.92+.10*Math.sin(t*3+i);o.scale.setScalar(pulse);});if(approved){root.userData.apprenticeDancing=dancing;const {scene,hands,visualOrbs,groundY}=approved;for(const o of visualOrbs)o.visible=!dancing;scene.position.y=groundY;scene.updateWorldMatrix(true,false);if(!dancing)visualOrbs.forEach((o,i)=>{const {contact}=hands[i];const p=new T.Vector3(),joint=new T.Vector3();for(const bone of contact)p.add(bone.getWorldPosition(joint));p.multiplyScalar(1/contact.length);root.worldToLocal(p);o.position.copy(p);o.position.y+=.145+.02*Math.sin(beat+i);o.rotation.y=t*.8+i;o.scale.copy(handOrbs[i].scale);});}if(crystal){crystal.rotation.y=t*.8;crystal.position.y=1.85+.09*Math.sin(t*1.8);}}
 const retired=new Set();const countMeshes=g=>{let n=0;g?.traverse(o=>{if(o.isMesh)n++;});return n;};const unbatched=g=>{const n=countMeshes(g);return {before:n,after:n};};const modelBatch=optimize?batchApprenticeMeshes(T,model,new Set(),retired):unbatched(model),spaceBatch=optimize&&space?batchApprenticeMeshes(T,space,new Set([crystal]),retired):unbatched(space);
 model.traverse(o=>{if(o.isMesh)retired.delete(o.geometry);});space?.traverse(o=>{if(o.isMesh)retired.delete(o.geometry);});for(const g of retired)g.dispose();
 root.userData.visualBatch={before:modelBatch.before+spaceBatch.before,after:modelBatch.after+spaceBatch.after};
 // Dispose only superseded geometry, preserving any shared primitive still referenced by the model.
 const ready=loadApprovedModel?loadApproved().then(()=>true).catch(e=>{root.userData.apprenticeAppearance="fallback";console.warn("Approved Academy apprentice unavailable",e);return false;}):Promise.resolve(false);
 return {root,update,ready,get danceRig(){return approved?.scene??null;}};
}
