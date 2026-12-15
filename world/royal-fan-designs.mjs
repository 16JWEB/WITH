import {addRoyalFanCabochon} from './royal-fan-jewels.mjs?v=r4-shop1';
// Procedural, original polar lacquer artwork; the shared real fan supplies every moving panel.
const TAU=2*Math.PI,A=2.57610597594363/2;
const gold='#9f763d', warm='#d9b481';
// Crown the lighting normals across long gold faces, without changing shape or fit.
// The moving highlight travels over the visible wide face, not just the beveled edge.
function crownGold(material,key,base,tip,crown){
 material.onBeforeCompile=s=>{
  const vars='\nvarying float fanGoldCross;\nvarying vec3 fanGoldAcross;\nvarying vec3 fanGoldPlane;';
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>'+vars)
   .replace('#include <beginnormal_vertex>',`
    #include <beginnormal_vertex>
    float fanHalf=mix(${base},${tip},smoothstep(.055,.39,position.y));
    fanGoldCross=position.x/fanHalf;
    fanGoldAcross=normalize(normalMatrix*vec3(1.0,0.0,0.0));
    fanGoldPlane=normalize(normalMatrix*vec3(0.0,0.0,1.0));
   `);
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>'+vars)
   .replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    float fanCap=smoothstep(.53,.94,abs(dot(normal,normalize(fanGoldPlane))));
    float fanSlope=clamp(fanGoldCross,-1.0,1.0);
    normal=normalize(normal+normalize(fanGoldAcross)*(fanSlope*${crown}*fanCap));
   `);
 };
 material.customProgramCacheKey=()=>key;
 return material;
}
const cache=new WeakMap();
const metalReflections=new WeakMap();
function goldReflection(T){
 let map=metalReflections.get(T);if(map)return map;
 // A small shared linear HDR probe for gold only. Its softbox reflections work in
 // the shop and on equipped fans, even in rooms with no scene environment.
 const width=256,height=128,pixels=new Uint16Array(width*height*4);
 const panels=[
  [-.1,.44,.19,.42,3.55], [1.91,.34,.11,.32,2.85],
  [-2.18,.66,.17,.40,2.8], [.74,-.23,.29,.20,.93], [2.96,-.22,.28,.26,.84]
 ];
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const a=((x+.5)/width-.5)*TAU,b=((y+.5)/height-.5)*Math.PI;
  let light=0;
  for(const [lon,lat,u,v,power] of panels){
   const d=Math.atan2(Math.sin(a-lon),Math.cos(a-lon))/u,e=(b-lat)/v;
   light+=power*Math.exp(-.95*(d*d+e*e));
  }
  const fill=.13+.11*Math.max(0,Math.sin(b))+.07*Math.exp(-12*b*b);
  const i=(y*width+x)*4;
  pixels[i]=T.DataUtils.toHalfFloat(fill+light);
  pixels[i+1]=T.DataUtils.toHalfFloat(fill*.96+light*.98);
  pixels[i+2]=T.DataUtils.toHalfFloat(fill*.86+light*.92);
  pixels[i+3]=T.DataUtils.toHalfFloat(1);
 }
 map=new T.DataTexture(pixels,width,height,T.RGBAFormat,T.HalfFloatType);
 map.mapping=T.EquirectangularReflectionMapping;
 map.colorSpace=T.LinearSRGBColorSpace;map.minFilter=map.magFilter=T.LinearFilter;
 map.userData.sharedRoyalFanAtlas=true;map.needsUpdate=true;
 metalReflections.set(T,map);return map;
}
function drawDesign(T,jade,compact){
 let all=cache.get(T);if(!all){all=new Map();cache.set(T,all);}
 const id=(jade?'jade':'black')+(compact?'-small':'');if(all.has(id))return all.get(id);
 const nacreMasks=new WeakMap(), gpuMasks=new WeakMap();
 const atlas=(w,h,paint)=>{
  const o=document.createElement('canvas');o.width=w;o.height=h;
  const c=o.getContext('2d');c.lineCap='round';c.lineJoin='round';paint(c);
  const t=new T.CanvasTexture(o);t.colorSpace=T.SRGBColorSpace;t.anisotropy=compact?1:4;t.userData.sharedRoyalFanAtlas=true;return t;
 };
 function path(c,color,width,draw){c.beginPath();draw(c);c.strokeStyle=color;c.lineWidth=width;c.stroke();}
 function shell(c,x,y,r,rot=0,oval=1){
  if(jade){
   let m=nacreMasks.get(c.canvas);
   if(!m){const cv=document.createElement('canvas');cv.width=c.canvas.width;cv.height=c.canvas.height;m=cv.getContext('2d');m.fillStyle='#000';m.fillRect(0,0,cv.width,cv.height);nacreMasks.set(c.canvas,m);}
   m.save();m.setTransform(c.getTransform());m.translate(x,y);m.rotate(rot);m.scale(1,oval);
   m.beginPath();m.arc(0,0,r*.93,0,TAU);m.fillStyle='#d9d9d9';m.fill();m.restore();
  }
  c.save();c.translate(x,y);c.rotate(rot);c.scale(1,oval);c.beginPath();c.arc(0,0,r,0,TAU);
  const g=c.createLinearGradient(-r,-r,r,r);
  for(const [t,col] of [[0,'#8e7783'],[.15,'#b79e91'],[.35,'#a7bbc0'],[.53,'#b997aa'],[.71,'#d1be97'],[1,'#797d92']])g.addColorStop(t,col);
  c.fillStyle=g;c.fill();c.strokeStyle='#bea284';c.lineWidth=Math.max(.6,r*.061);c.stroke();
  c.clip();
  // Fine laminar bands and localized darker shell fracture lines.
  for(let i=0;i<6;i++){const y=r*(i*.30-.86);path(c,i%2?'#4d536335':'#eee5c938',Math.max(.27,r*.018),p=>{p.moveTo(-r,y);p.bezierCurveTo(-r*.25,y-r*.16,r*.21,y+r*.17,r,y+r*.04);});}
  path(c,'#ecdfc069',Math.max(.7,r*.023),p=>{p.moveTo(-r*.27,-r);p.lineTo(-r*.39,-r*.46);p.lineTo(r*.15,r*.07);p.lineTo(-r*.22,r);p.moveTo(r*.75,-r);p.lineTo(r*.38,-r*.29);p.lineTo(r*.73,r*.33);p.lineTo(r*.49,r);});
  c.restore();
 }
 function blossom(c,x,y,r,rot=0){
  c.save();c.translate(x,y);c.rotate(rot);
  for(let k=0;k<5;k++){
   c.save();c.rotate(TAU*k/5);
   if(jade)shell(c,0,-r*.55,r*.35,0,1.45);
   else{
    c.beginPath();c.ellipse(0,-r*.55,r*.34,r*.5,0,0,TAU);const relief=c.createRadialGradient(-r*.18,-r*.78,r*.03,0,-r*.4,r*.67);
    for(const [stop,col] of [[0,'#d5b279'],[.32,'#c39c5a'],[.7,'#99703a'],[1,'#794c21']])relief.addColorStop(stop,col);
    c.fillStyle=relief;c.fill();
    path(c,'#4c321d',Math.max(.5,r*.04),p=>{p.moveTo(0,-r*.27);p.lineTo(r*.05,-r*.79);});
   }for(let j=-1;j<=1;j++)path(c,j===0?'#e6be805b':'#6044239a',.48,p=>{p.moveTo(j*r*.055,-r*.23);p.quadraticCurveTo(j*r*.20,-r*.66,j*r*.15,-r*.89);});
   c.restore();
  }
  c.beginPath();c.arc(0,0,r*.19,0,TAU);c.fillStyle=jade?gold:warm;c.fill();
  for(let k=0;k<6;k++){const a=k*TAU/6;c.beginPath();c.arc(Math.sin(a)*r*.26,Math.cos(a)*r*.26,r*.055,0,TAU);c.fillStyle='#f8df9e';c.fill();}
  c.restore();
 }
 function leaf(c,x,y,a,l,w){
  c.save();c.translate(x,y);c.rotate(a);
  c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-w,-l*.28,-w,-l*.7,0,-l);c.bezierCurveTo(w,-l*.7,w,-l*.35,0,0);
  const lg=c.createLinearGradient(-w,0,w,0);lg.addColorStop(0,'#694620');lg.addColorStop(.43,'#b89057');lg.addColorStop(.55,'#d3ad68');lg.addColorStop(1,'#916335');c.fillStyle=lg;c.fill();path(c,'#4f351f',Math.max(.48,w*.075),p=>{p.moveTo(0,0);p.lineTo(0,-l*.92);});c.restore();
 }
 function branches(c,branches){for(const b of branches){const [x,y,ax,ay,bx,by,ex,ey,w]=b;path(c,gold,w,p=>{p.moveTo(x,y);p.bezierCurveTo(ax,ay,bx,by,ex,ey);});}}
 const paintMotif=c=>{
  if(jade){
   shell(c,230,-372,42,-.2);
   branches(c,[[-421,-138,-359,-180,-304,-255,-236,-276,7],[-295,-245,-215,-283,-181,-273,-119,-308,5.3],[-239,-275,-195,-293,-131,-379,-55,-426,3.7],[-129,-314,-80,-325,-27,-346,33,-342,3.6],[-98,-387,-93,-420,-114,-428,-123,-448,2.5],[-131,-318,-110,-306,-80,-291,-59,-291,2.4],[-187,-284,-161,-256,-152,-245,-121,-236,2.8],[-344,-205,-350,-231,-343,-249,-336,-268,2.3],[-66,-408,-13,-416,5,-419,41,-414,2.4]]);
   for(const [x,y,r] of [[-351,-209,34],[-330,-220,21],[-317,-243,24],[-278,-267,27],[-236,-280,10],[-188,-283,29],[-124,-317,13],[-114,-407,15],[-79,-404,11],[-56,-427,13],[-124,-449,9],[-59,-292,9],[-121,-235,10],[-336,-268,10],[-394,-164,11],[-372,-197,13],[-307,-230,9],[-4,-419,8],[41,-414,7]])blossom(c,x,y,r,x*.04);
   for(const [x,y,r,rot] of [[296,-319,9,1.7],[334,-268,10,1.05],[394,-224,12,1.5],[267,-209,11,-1.02],[320,-164,8,-1.4]])shell(c,x,y,r,rot,.55);
  }else{
   branches(c,[[-416,-130,-363,-154,-341,-287,-276,-318,4.7],[-357,-226,-328,-242,-298,-237,-284,-249,2.5],[-366,-198,-400,-210,-390,-251,-377,-280,2.4],[-337,-263,-341,-293,-331,-323,-318,-350,2.3]]);
   for(const [x,y,r] of [[-398,-152,12],[-376,-186,16],[-351,-228,14],[-332,-258,22],[-284,-250,11],[-276,-318,11],[-318,-351,13],[-377,-280,8],[-340,-294,10]])blossom(c,x,y,r,x*.012);
   // Orchid: long sword-shaped foliage and a sparse ascending stem.
   c.save();c.rotate(-.29);branches(c,[[0,-231,-14,-293,29,-346,16,-439,2.6]]);
   for(const [a,l,w] of [[-.9,159,10],[-.61,191,8],[-.28,188,8],[.05,143,7],[.31,158,6],[.64,142,8],[.92,111,7]])leaf(c,0,-235,a,l,w);
   for(const [x,y,r] of [[16,-439,11],[29,-405,9],[18,-371,9],[10,-344,7]])blossom(c,x,y,r,x*.13);
   c.restore();
   // Bamboo with joint breaks and tapering leaves.
   c.save();c.rotate(.28);
   for(const [x,tilt,top] of [[-16,-17,-451],[32,11,-416]]){
    for(let j=0;j<5;j++){const f=j/5,v=(j+1)/5-.011;branches(c,[[x+tilt*f,-215+(top+215)*f,x+tilt*f,-215+(top+215)*f,x+tilt*v,-215+(top+215)*v,x+tilt*v,-215+(top+215)*v,5-j*.54]]);}
    for(let j=1;j<=5;j++){const t=j/5,xx=x+tilt*t,yy=-215+(top+215)*t;for(let k=0;k<3;k++)leaf(c,xx,yy,(j%2?-1:1)*(.73+k*.38),38+18*k,5);}
   }c.restore();
   // Chrysanthemum heads and serrated leaf silhouettes at right.
   c.save();c.rotate(.91);
   for(const [x,y,r] of [[-11,-410,34],[34,-343,21],[-29,-322,18]]){
    branches(c,[[0,-214,-15,-290,x*.8,-316,x,y,3.3]]);
    for(const [ratio,n] of [[1,19],[.74,15],[.48,12]])for(let i=0;i<n;i++)leaf(c,x,y,i*TAU/n+ratio,r*ratio,r*.075);
    blossom(c,x,y,r*.28);
   }
   for(const [x,y,a] of [[0,-258,-1],[2,-283,1],[-1,-322,-1.1],[9,-312,.83]])for(let i=0;i<3;i++)leaf(c,x,y,a+(i-1)*.26,42-i*5,7);
   c.restore();
  }
 };
 const face=atlas(compact?768:1536,compact?768:1536,c=>{
  c.scale(c.canvas.width/1024,c.canvas.height/1024);
  c.fillStyle=jade?'#092026':'#100c0e';c.fillRect(0,0,1024,1024);c.translate(512,1024);c.scale(1,2);
  const at=(r,a)=>[Math.sin(a)*r,-Math.cos(a)*r];
  const arc=(r,a=-A,b=A)=>c.arc(0,0,r,a-Math.PI/2,b-Math.PI/2);
  c.beginPath();arc(516);c.lineTo(...at(132,A));c.arc(0,0,132,A-Math.PI/2,-A-Math.PI/2,true);c.closePath();c.clip();
  const grd=c.createRadialGradient(15,-250,18,12,-135,410);
  for(const [k,v] of (jade?[[0,'#0d2930'],[.45,'#0a232a'],[.78,'#071b22'],[1,'#0c272a']]:[[0,'#181113'],[.55,'#100c0e'],[.85,'#0b090c'],[1,'#131012']]))grd.addColorStop(k,v);
  c.fillStyle=grd;c.fillRect(-512,-512,1024,512);
  for(let g=0;g<108;g++){
   const a=(g/107*2-1)*A;const v=(g%6)/5,shade=v<.45?(jade?'#6baab507':'#d6a27508'):'#03061118';
   path(c,shade,g%6===3?2.75:1.55,p=>{p.moveTo(...at(136,a));p.lineTo(...at(509,a));});
  }
  for(let g=0;g<72;g++){const a=(g/71*2-1)*A;path(c,jade?'#a0bdc20b':'#eed29b0b',.45,p=>{p.moveTo(...at(137,a));p.quadraticCurveTo(...at(350,a+.011),...at(510,a));});}
  for(let g=0;g<690;g++){const a=((g*.61803398875)%1*2-1)*A,r=139+(g*.377964473%1)*366;const [x,y]=at(r,a);c.fillStyle=jade?'#c1dfd016':'#e9c69b16';c.fillRect(x,y,.7+(g%3)*.34,.62);}
  // Metallic binding painted on the same continuous silk UV, never a second strip or end lid.
  path(c,'#60442a',13,()=>arc(501));
  path(c,'#997245',8.8,()=>arc(503));
  path(c,'#d5ad73',2.2,()=>arc(506));
  path(c,'#503724',1.1,()=>arc(497.8));
  path(c,warm,1.8,()=>arc(490));
  for(let i=0,n=compact?18:22;i<n;i++){
   const a=-A+2*A*(i+.05)/n,b=a+2*A*.52/n;
   path(c,i%2?'#d8ac6f':'#bd925a',2.3,()=>arc(504,a,b));
   path(c,'#4f3422',.9,p=>{p.moveTo(...at(498,a));p.lineTo(...at(509,a));});
  }
  path(c,'#68492d',1.35,()=>arc(143));
  paintMotif(c);
 });
 // Transparent art only: leave the gold rails visible where there is no motif.
 const motif=atlas(compact?768:1536,compact?768:1536,c=>{
  c.scale(c.canvas.width/1024,c.canvas.height/1024);c.translate(512,1024);c.scale(1,2);
  paintMotif(c);
 });
 // Yarn follows the radius on the actual polar UV. This small non-color
 // direction map controls direct-light silk gloss, not the printed design.
 const yarn=atlas(96,96,c=>{
  const w=c.canvas.width,h=c.canvas.height,d=c.createImageData(w,h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const a=Math.atan2((x/(w-1)-.5)*2,1-y/(h-1)),i=(y*w+x)*4;
   d.data[i]=Math.round(127.5*(1+Math.sin(a)));
   d.data[i+1]=Math.round(127.5*(1+Math.cos(a)));
   d.data[i+2]=204;d.data[i+3]=255;
  }c.putImageData(d,0,0);
 });yarn.colorSpace=T.NoColorSpace;
 const guard=atlas(128,512,c=>{
  c.scale(1,1);
  const gr=c.createLinearGradient(0,0,128,0);gr.addColorStop(0,jade?'#0d2527':'#181415');gr.addColorStop(.48,jade?'#193831':'#30221c');gr.addColorStop(1,jade?'#102a2b':'#191516');
  c.beginPath();c.moveTo(32,506);c.bezierCurveTo(17,416,15,176,16,46);c.quadraticCurveTo(16,24,34,24);c.lineTo(94,24);c.quadraticCurveTo(112,24,112,46);c.bezierCurveTo(113,176,111,416,96,506);c.closePath();c.fillStyle=gr;c.fill();c.strokeStyle=gold;c.lineWidth=4;c.stroke();c.clip();
  const f=[[50,468,44,405,60,347,55,297,3.25],[55,297,54,243,70,174,77,90,2.45],[51,399,65,386,83,367,92,342,1.8],[55,326,43,298,36,263,32,245,1.9],[62,251,75,224,91,205,95,183,1.9],[70,183,65,153,53,135,44,109,1.65]];
  branches(c,f.map(a=>a.map((k,i)=>i===8?k+1.12:k))); 
  for(const v of f){const [x,y,ax,ay,bx,by,ex,ey,w]=v;
   path(c,'#d2a976',w*.53,p=>{p.moveTo(x-1,y);p.bezierCurveTo(ax-1,ay,bx-1,by,ex-1,ey);});
  }
  const buds=jade
   ? [[48,410,6],[55,378,10],[90,342,8],[45,301,7],[56,269,17],[35,246,11],[61,222,6],[82,204,12],[94,184,6],[68,165,11],[56,134,7],[45,109,5],[76,98,5]]
   : [[47,410,6],[57,365,13],[86,342,9],[45,299,7],[54,277,17],[36,250,12],[61,226,7],[83,206,13],[94,183,6],[66,166,9],[54,133,7],[45,110,5],[76,98,5]];
  for(const [x,y,r] of buds){
   if(r>=8){
    if(!jade){c.save();c.translate(x+.5,y+.85);c.globalAlpha=.23;c.beginPath();c.arc(0,0,r*.78,0,TAU);c.fillStyle='#1e1009';c.fill();c.restore();}
    blossom(c,x,y,r,y*.037);
   }
   else if(jade)shell(c,x,y,r*.72,y*.1,1.17);
   else leaf(c,x,y,y*.16,9+r,2.4+r*.13);
  }
  for(const [x,y,a,l,w] of [[47,414,-.6,20,3.1],[60,353,.81,19,2.8],[47,316,-.67,16,2.4],[61,231,1.13,17,2.5],[61,195,-.65,18,2.1],[67,148,.95,15,2],[81,294,.89,15,2],[39,265,-.58,14,2]]){
   leaf(c,x,y,a,l,w);
   path(c,'#ebc58783',.62,p=>{p.moveTo(x,y);p.quadraticCurveTo(x+Math.sin(a)*l*.45,y-Math.cos(a)*l*.4,x+Math.sin(a)*l*.86,y-Math.cos(a)*l*.82);});
  }
  for(const end of (jade?[464]:[52,464]))for(const mirror of [-1,1]){
   c.save();c.translate(64,end);c.scale(mirror,end>300?-1:1);
   path(c,'#704722',3.4,p=>{p.moveTo(0,29);p.bezierCurveTo(4,18,25,24,35,12);p.bezierCurveTo(48,-5,24,-15,18,-6);p.bezierCurveTo(10,8,28,14,30,4);p.quadraticCurveTo(30,0,25,0);});
   path(c,'#c9a371',1.45,p=>{p.moveTo(0,28);p.bezierCurveTo(4,17,25,23,35,11);p.bezierCurveTo(48,-7,24,-15,18,-7);p.bezierCurveTo(10,7,28,13,30,4);p.quadraticCurveTo(30,0,25,0);p.moveTo(30,19);p.quadraticCurveTo(41,23,44,14);});
   for(let j=0;j<3;j++){c.beginPath();c.arc(35+j*3.2,22-j*2.2,.69,0,TAU);c.fillStyle='#debd8a';c.fill();}
   c.restore();
  }
 });
 function paintOuter(c,mask){
  const ink=rgb=>{
   if(!mask)return rgb;
   const green=parseInt(rgb.slice(3,5),16);
   // Keep the dark recessed decoration; reflect on bright gold inlays.
   const v=Math.round(27+218*Math.min(1,Math.max(0,(green-72)/97)));
   return 'rgb('+v+','+v+','+v+')';
  };
  const g=c.createLinearGradient(0,0,96,0);
  for(const [a,b] of [[0,'#4b2e17'],[.16,'#a07645'],[.30,'#d6ae76'],[.53,jade?'#a77e4c':'#452d20'],[.75,jade?'#d7af79':'#201a19'],[1,'#6e482b']])g.addColorStop(a,ink(b));
  c.fillStyle=g;c.fillRect(0,0,96,512);
  for(const x of [17,79])path(c,ink('#e1b783'),1.4,p=>{p.moveTo(x,2);p.lineTo(x,510);});
  for(let j=0;j<8;j++){
   const y=31+j*61;
   for(const [color,w,offset] of [['#422916',3,2.4],['#ddb382',1.35,0]]){
    path(c,ink(color),w,p=>{p.moveTo(49,y-27+offset);p.bezierCurveTo(63,y-19,72,y+6,51,y+10);p.bezierCurveTo(32,y+10,34,y-9,49,y-6);p.quadraticCurveTo(57,y-5,56,y+1);p.moveTo(50,y+23+offset);p.bezierCurveTo(29,y+21,25,y+6,30,y-9);p.quadraticCurveTo(37,y-22,41,y-21);});
   }
   for(const [x,t] of [[64,16],[33,-15]]){c.beginPath();c.ellipse(x,y+t,1.8,4,t*.06,0,TAU);c.fillStyle=ink('#d0a773');c.fill();}
  }
 }
 const outer=atlas(96,512,c=>paintOuter(c,false));
 const goldInlayMask=atlas(96,512,c=>paintOuter(c,true));
 goldInlayMask.colorSpace=T.NoColorSpace;
 function ribRelief(size,bump=false){
  return atlas(size,320,c=>{
   const W=c.canvas.width;
   const g=c.createLinearGradient(0,0,W,0);
   const peaks=bump?[[0,'#454545'],[.12,'#808080'],[.22,'#a3a3a3'],[.49,'#999999'],[.73,'#aeaeae'],[.91,'#777777'],[1,'#414141']]:[[0,'#80542b'],[.11,'#c48d4e'],[.23,'#e6c48a'],[.39,'#a6713d'],[.58,'#cca064'],[.77,'#ebc78d'],[.87,'#b5824a'],[1,'#78502c']];
   for(const [t,v] of peaks)g.addColorStop(t,v);
   c.fillStyle=g;c.fillRect(0,0,W,320);c.scale(W/64,1);
   const dark=bump?'#666':'#765025',bright=bump?'#bcbcbc':'#f3d49d';
   for(const [x,col] of [[9,dark],[11,bright],[52,dark],[54,bright]])path(c,col,1.15,p=>{p.moveTo(x,0);p.lineTo(x,316);});
   for(let j=0;j<9;j++){
    const y=34+j*31;
    for(const [ink,dx,dy] of [[dark,0,.75],[bright,.64,-.27]]){
     path(c,ink,1.3,p=>{p.moveTo(32+dx,y-13+dy);p.bezierCurveTo(19+dx,y-5+dy,18+dx,y+4+dy,32+dx,y+10+dy);p.bezierCurveTo(46+dx,y+4+dy,45+dx,y-5+dy,32+dx,y-13+dy);});
     path(c,ink,.96,p=>{p.moveTo(32+dx,y+9+dy);p.bezierCurveTo(31+dx,y+4+dy,24+dx,y-1+dy,26+dx,y-5+dy);p.quadraticCurveTo(34+dx,y-1+dy,32+dx,y+9+dy);p.quadraticCurveTo(33+dx,y+1+dy,39+dx,y-5+dy);p.quadraticCurveTo(40+dx,y+0+dy,32+dx,y+8+dy);});
    }
   }
  });
 }
 const ribInlay=ribRelief(64),ribDepth=ribRelief(64,true);ribDepth.colorSpace=T.NoColorSpace;
 const badge=atlas(192,192,c=>{
  c.translate(96,96);
  const g=c.createRadialGradient(-18,-24,24,0,0,96);
  for(const [a,b] of [[0,'#9d6537'],[.46,'#ab773c'],[.69,'#c89658'],[.83,'#9b6736'],[.95,'#efc98a'],[1,'#8e5731']])g.addColorStop(a,b);
  c.fillStyle=g;c.fillRect(-100,-100,200,200);
  for(const [r,w,col] of [[66,2.5,'#a16935'],[69,1.7,'#f1c88e'],[86,3.8,'#8f592e'],[89,2.3,'#edc18a']])path(c,col,w,p=>p.arc(0,0,r,0,TAU));
  for(let j=0;j<24;j++){
   c.save();c.rotate(j*TAU/24);c.translate(0,-77);
   for(const [col,d] of [['#77461f',.7],['#f4ca91',-.5]])path(c,col,1.5,p=>{p.moveTo(-6,d);p.bezierCurveTo(-2,-5+d,1,5+d,6,d);p.moveTo(-3,4+d);p.quadraticCurveTo(2,-5+d,4,-4+d);});
   c.restore();
  }
 });
 function coatNacre(material,map){
  const m=nacreMasks.get(map.image);if(!jade||!m)return material;
  let mask=gpuMasks.get(map.image);if(!mask){mask=new T.CanvasTexture(m.canvas);gpuMasks.set(map.image,mask);}
  material.iridescence=.64;material.iridescenceMap=mask;material.iridescenceIOR=1.46;
  material.iridescenceThicknessRange=[225,420];
  material.onBeforeCompile=s=>{
   s.uniforms.royalShellMask={value:mask};
   s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D royalShellMask;').replace('#include <opaque_fragment>',`
    float coverage=texture2D(royalShellMask,vMapUv).r;
    float viewCos=max(dot(normal,normalize(vViewPosition)),0.0);
    float plate=0.70+0.30*sin(vMapUv.x*35.0+sin(vMapUv.y*54.0)*.35);
    float shift=2.0*viewCos+plate+vMapUv.y*0.8;
    vec3 shellHues=.5+.5*cos(vec3(0.9,2.7,4.5)+shift*3.3);
    float shellWeight=coverage*(.024+.050*pow(1.0-viewCos,1.65));
    outgoingLight=mix(outgoingLight,outgoingLight*vec3(.92,1.02,1.07) + shellHues*.21,shellWeight*8.0);
    #include <opaque_fragment>`);
  };
  material.customProgramCacheKey=()=> 'royal-mother-of-pearl-v1';
  return material;
 }
 // Warm foil alone catches the softbox. Black/teal ink and B's nacre
 // keep their own original light response, even on a shared atlas.
 function coatFoil(material,map){
  material.envMap=goldReflection(T);material.envMapIntensity=.95;
  const shell=nacreMasks.has(map.image),applyNacre=material.onBeforeCompile;
  material.onBeforeCompile=shader=>{
   applyNacre(shader);
   shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_maps>','')
    .replace('#include <opaque_fragment>',`
     #ifdef USE_ENVMAP
      vec3 ink=diffuseColor.rgb;
      float foil=smoothstep(.066,.22,ink.r)*smoothstep(.045,.17,ink.r-ink.b)*
         smoothstep(.025,.094,ink.g-ink.b)${shell?'*(1.0-smoothstep(.08,.55,coverage))':''};
      vec3 foilLight=getIBLRadiance(normalize(vViewPosition),normal,.27);
      vec3 foilTint=mix(vec3(1.0,.59,.18),normalize(max(ink,vec3(.009))),.42);
      outgoingLight=mix(outgoingLight,outgoingLight*.74+foilTint*foilLight*.73,foil*.76);
     #endif
     #include <opaque_fragment>`);
  };
  material.customProgramCacheKey=()=>shell?'royal-gold-foil-nacre-v1':'royal-gold-foil-v1';
  return material;
 }
 function materials(texture){
  const polishedGold={envMap:goldReflection(T),envMapIntensity:.94,metalness:.94};
  const trim=new T.MeshPhysicalMaterial({...polishedGold,color:jade?0xe5b96e:0xe2b363,roughness:.185});
  const ribGold=crownGold(new T.MeshPhysicalMaterial({...polishedGold,color:0xe8b861,envMapIntensity:1.15,roughness:.145}),'royal-crowned-gold-rib-v1',.00226,.00161,.91);
  const outerGold=crownGold(trim.clone(),'royal-crowned-gold-outer-v1',.0149,.0102,.57);
  const lacquer=new T.MeshPhysicalMaterial({color:jade?0x102c2b:0x181417,roughness:.29,clearcoat:.69,clearcoatRoughness:.31,emissive:jade?0x0a1d1e:0x100d0f,emissiveIntensity:.12});
  const paper=new T.MeshPhysicalMaterial({map:texture??face,emissive:0xffffff,emissiveMap:texture??face,emissiveIntensity:.13,side:T.DoubleSide,roughness:.45,anisotropy:.47,anisotropyMap:yarn,sheen:.27,sheenColor:jade?0x20505a:0x3b302b,sheenRoughness:.69,clearcoat:.16,clearcoatRoughness:.49});
  if(!texture)coatNacre(paper,face);
  let motifLayer=null;
  if(!texture){
   motifLayer=paper.clone();
   motifLayer.map=motifLayer.emissiveMap=motif;
   motifLayer.side=T.FrontSide;motifLayer.transparent=true;
   motifLayer.alphaTest=.045;motifLayer.depthWrite=false;
   coatFoil(coatNacre(motifLayer,motif),motif);
   coatFoil(paper,face);
  }
  const engraved=crownGold(new T.MeshPhysicalMaterial({...polishedGold,map:ribInlay,bumpMap:ribDepth,bumpScale:.00042,envMapIntensity:1.08,roughness:.23,metalness:.92}),'royal-crowned-engraving-v1',.0047,.0047,.54);
  const medallion=new T.MeshPhysicalMaterial({...polishedGold,map:badge,bumpMap:badge,bumpScale:.00055,roughness:.26,metalness:.89});
  const bright=new T.MeshPhysicalMaterial({...polishedGold,color:0xf1c479,roughness:.16,side:T.DoubleSide});
  const guardFace=crownGold(new T.MeshStandardMaterial({...polishedGold,map:outer,metalnessMap:goldInlayMask,roughness:.21,envMapIntensity:.91}),'royal-crowned-inlay-v1',.014,.0102,.51);
  return {gold:trim,ribGold,outerGold,lacquer,paper,motifLayer,engraved,bright,guardFace,medallion};
 }
 function decorate({folded,guardZ}){
  // Single atlas per design, two lightweight alpha-tested inlay plates on the real lacquer guard.
  const mat=coatFoil(coatNacre(new T.MeshPhysicalMaterial({map:guard,emissiveMap:guard,emissive:0xffffff,emissiveIntensity:.20,roughness:.33,clearcoat:.45,clearcoatRoughness:.33,alphaTest:.5,polygonOffset:true,polygonOffsetFactor:-1}),guard),guard);
  const geo=new T.PlaneGeometry(.055,.363);
  for(const side of [-1,1]){const plate=new T.Mesh(geo,mat);plate.position.set(0,.216,side*guardZ);if(side<0)plate.rotation.y=Math.PI;plate.name='Lacquer guard · floral inlay';folded.add(plate);}

 }
 const d={materials,decorate};all.set(id,d);return d;
}
const design=(jade)=>Object.freeze({
 continuousLeaf:true,
 addJewel(T,add,slot){addRoyalFanCabochon(T,{add,slot,jade,gemColor:jade?0x879b8c:0x570919,lightColor:jade?0xafcaba:0xab263e});},
 materials(T,compact,texture){return drawDesign(T,jade,compact).materials(texture);},
 decorate(context){drawDesign(context.T,jade,context.compact).decorate(context);}
});
export const ROYAL_FAN_DESIGNS=Object.freeze({black_lacquer:design(false),jade_nacre:design(true)});
