// Stage 4 · walkable arched bridge and curved lakeside trails. Admin preview only.
export function bridgeSpec(L){return {west:-88,east:-11,z:L.bridgeZ,half:1.87,peak:3.3,rail:1.98};}
export function bridgeHeight(x,z,B){
 if(x<=B.west||x>=B.east||Math.abs(z-B.z)>B.half+.13)return 0;
 const t=(x-B.west)/(B.east-B.west),arch=Math.sin(Math.PI*t)**2,r=Math.min(1,Math.min(x-B.west,B.east-x)/1.4);return B.peak*arch+.12*r*r*(3-2*r)*(1-arch);
}
export function lakeWalkPaths(){
 const sets=[[[-11,78],[-9,87],[-18,94],[-36,98],[-55,99],[-75,97],[-88,92],[-94,85],[-88,78]],[[-11,78],[-2.8,69],[-2.4,55],[-6,43],[-19,32],[-39,24],[-60,23],[-79,24]]];
 return sets.map(anchors=>{const out=[];for(let i=0;i<anchors.length-1;i++){const a=anchors[Math.max(0,i-1)],b=anchors[i],c=anchors[i+1],d=anchors[Math.min(anchors.length-1,i+2)],n=Math.ceil(Math.hypot(c[0]-b[0],c[1]-b[1])/.35);for(let j=0;j<n;j++){const t=j/n,v=k=>.5*((2*b[k])+(-a[k]+c[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(-a[k]+3*b[k]-3*c[k]+d[k])*t*t*t);out.push({x:v(0),z:v(1)});}}const end=anchors.at(-1);out.push({x:end[0],z:end[1]});return out;});
}
const lakePathCache=new WeakMap();
export function lakePathDistance(x,z,paths){
 if(x<-100||x>6||z<17||z>105)return Infinity;
 let groups=lakePathCache.get(paths);
 if(!groups){groups=[];for(const p of paths)for(let k=1;k<p.length;k+=16){const group={minX:Infinity,maxX:-Infinity,minZ:Infinity,maxZ:-Infinity,segments:[]};for(let i=k;i<Math.min(k+16,p.length);i++){const a=p[i-1],b=p[i],dx=b.x-a.x,dz=b.z-a.z;group.minX=Math.min(group.minX,a.x,b.x);group.maxX=Math.max(group.maxX,a.x,b.x);group.minZ=Math.min(group.minZ,a.z,b.z);group.maxZ=Math.max(group.maxZ,a.z,b.z);group.segments.push({x:a.x,z:a.z,dx,dz,inv:1/(dx*dx+dz*dz||1)});}groups.push(group);}lakePathCache.set(paths,groups);}
 let best=Infinity;for(const g of groups){const bx=Math.max(0,g.minX-x,x-g.maxX),bz=Math.max(0,g.minZ-z,z-g.maxZ);if(bx*bx+bz*bz>=best)continue;for(const a of g.segments){const px=x-a.x,pz=z-a.z,t=Math.max(0,Math.min(1,(px*a.dx+pz*a.dz)*a.inv));best=Math.min(best,(px-a.dx*t)**2+(pz-a.dz*t)**2);}}return Math.sqrt(best);
}
export function bridgeObstacles(B){
 const out=[];for(const s of [-1,1])for(let x=B.west+1.8;x<=B.east-1.8;x+=.5){const z=B.z+s*B.rail,y=bridgeHeight(x,B.z,B);out.push({x,z,r:.22,h:1.34,continuousRail:true,cameraSpheres:[{x,y:y+.48,z,r:.26},{x,y:y+1.1,z,r:.29}]});}return out;
}
export function buildLakeBridge(T,{spec:L,compact=false}){
 const B=bridgeSpec(L),paths=lakeWalkPaths(),root=new T.Group(),dummy=new T.Object3D();root.name='Arched timber bridge and lakeside promenade';
 const std=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.84,...extra});
 let seed=9271;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 function texture(deck){const c=document.createElement('canvas');c.width=compact?256:512;c.height=compact?128:256;const g=c.getContext('2d'),w=c.width,h=c.height;
  g.fillStyle=deck?'#bc925e':'#976c45';g.fillRect(0,0,w,h);
  for(let i=0;i<180;i++){const y=rand()*h,x=rand()*w;g.strokeStyle=i%3?'rgba(78,43,19,.13)':'rgba(255,232,178,.20)';g.lineWidth=.5+rand();g.beginPath();g.moveTo(x-w*.3,y);g.bezierCurveTo(x,y+4,x+w*.3,y-3,x+w*.7,y+2);g.stroke();}
  if(deck){for(let j=0;j<4;j++){const y=j*h/4;g.fillStyle='rgba(74,40,18,.42)';g.fillRect(0,y,w,Math.max(1,h*.009));g.fillStyle='rgba(255,232,179,.23)';g.fillRect(0,y+h*.009,w,Math.max(1,h*.008));}}
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=compact?2:4;return tex;}
 const grain=texture(false),deckTex=texture(true),wood=std(0xe3c5a0,{map:grain}),dark=std(0xc19c76,{map:grain}),deckMat=std(0xe1bc8d,{map:deckTex,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,...(!compact?{bumpMap:deckTex,bumpScale:.025}:{})}),stone=std(0xa6a294),iron=std(0x50463d,{metalness:.4}),pathMat=std(0xe6d4ac,{polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}),edge=std(0xc3ad85,{polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 const box=new T.BoxGeometry(1,1,1);
 function batch(m,rows){if(!rows.length)return;const b=new T.InstancedMesh(box,m,rows.length);b.castShadow=true;b.receiveShadow=true;rows.forEach(([x,y,z,sx,sy,sz,rz=0],i)=>{dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.rotation.set(0,0,rz);dummy.updateMatrix();b.setMatrixAt(i,dummy.matrix);});b.instanceMatrix.needsUpdate=true;b.computeBoundingSphere();root.add(b);}
 function indexed(pos,idx,uv,m,name){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));if(uv)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();const o=new T.Mesh(g,m);o.name=name;o.receiveShadow=true;root.add(o);return o;}
 const len=B.east-B.west,n=Math.ceil(len/.25),pos=[],uv=[],idx=[];
 for(let i=0;i<=n;i++){const x=B.west+len*i/n,y=bridgeHeight(x,B.z,B);for(const side of [-1,1]){pos.push(x,y,B.z+side*B.half);uv.push(side===-1?0:1,(x-B.west)/2.4);}if(i){const a=(i-1)*2,b=a+2;idx.push(a,a+1,b,a+1,b+1,b);}}
 const surface=indexed(pos,idx,uv,deckMat,'Walkable arched bridge deck');surface.castShadow=true;
 // Close the deck into a solid timber slab while keeping the exact original walkable surface.
 const shell=[],shellIdx=[],shellUV=[];for(let i=0;i<=n;i++){const x=B.west+len*i/n,y=bridgeHeight(x,B.z,B);for(const [dy,z] of [[0,-B.half],[-.16,-B.half],[-.16,B.half],[0,B.half]]){shell.push(x,y+dy,B.z+z);shellUV.push(x/2.4,(z+B.half)/(B.half*2)+dy);}if(i){for(let j=0;j<3;j++){const a=(i-1)*4+j,b=a+4;shellIdx.push(a,b,a+1,a+1,b,b+1);}}}shellIdx.push(0,1,2,0,2,3,n*4,n*4+2,n*4+1,n*4,n*4+3,n*4+2);const slab=indexed(shell,shellIdx,shellUV,dark,'Solid timber deck sides and underside');slab.castShadow=true;
 const beams=[],rails=[],posts=[],caps=[],supports=[],bolts=[];
 for(let i=0;i<Math.ceil(len/.85);i++){const x=B.west+len*i/Math.ceil(len/.85),x2=B.west+len*(i+1)/Math.ceil(len/.85),a=bridgeHeight(x,B.z,B),b=bridgeHeight(x2,B.z,B),mx=(x+x2)/2,dy=b-a,ang=Math.atan2(dy,x2-x),sl=Math.hypot(dy,x2-x);
  for(const s of [-1,1]){beams.push([mx,(a+b)/2-.19,B.z+s*1.64,sl+.035,.32,.26,ang]);if(mx>B.west+1.8&&mx<B.east-1.8)for(const h of [.46,1.14])rails.push([mx,(a+b)/2+h,B.z+s*B.rail,sl+.055,.14,.16,ang]);}
 }
 for(let x=B.west+2;x<B.east-1.6;x+=2.6){const y=bridgeHeight(x,B.z,B);for(const s of [-1,1]){posts.push([x,y+.64,B.z+s*B.rail,.19,1.28,.19]);caps.push([x,y+1.29,B.z+s*B.rail,.27,.12,.27]);bolts.push([x,y+.98,B.z+s*(B.rail-.10),.055,.055,.055]);}}
 for(let x=B.west+7;x<B.east-5;x+=10.5){const y=bridgeHeight(x,B.z,B),base=-3.6,h=y-base-.18;for(const s of [-1,1])supports.push([x,base+h/2,B.z+s*1.32,.45,h,.45]);supports.push([x,y-.40,B.z,.42,.30,3.45]);}
 // Identical opaque geometry/material/shadow flags; preserve every original transform.
 batch(dark,[...beams,...posts,...supports]);batch(wood,[...rails,...caps]);batch(iron,bolts);
 for(const p of paths)for(const [width,y,m] of [[3.6,.026,edge],[3.15,.036,pathMat]]){const v=[],ind=[],cross=1;for(let i=0;i<p.length;i++){const a=p[Math.max(0,i-1)],b=p[Math.min(p.length-1,i+1)],dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)||1;for(let j=0;j<=cross;j++){const q=(j/cross-.5)*width;v.push(p[i].x-dz/l*q,y,p[i].z+dx/l*q);}if(i)for(let j=0;j<cross;j++){const a=(i-1)*(cross+1)+j,b=a+cross+1;ind.push(a,a+1,b,a+1,b+1,b);}}indexed(v,ind,null,m,'Curved lakeside promenade');}
 return {root,surface,paths,spec:B,obstacles:bridgeObstacles(B),heightAt:(x,z)=>bridgeHeight(x,z,B),clearGrass:(x,z)=>Math.abs(z-B.z)<2.3&&x>=B.west&&x<=B.east||lakePathDistance(x,z,paths)<2.05};
}
