// Shared winter waypoint definitions and render rig. Coordinates are north=-Z.
// The circle is the destination, with the standing arch slightly behind it.
export const WAYGATES=Object.freeze([
 {id:'canal',label:'\uBE48\uC9D1\uD130',x:-42,z:-41,style:4,heading:Math.PI/2},
 {id:'game',label:'\uAC8C\uC784\uD558\uC6B0\uC2A4',x:60,z:-62,style:3,heading:0},
 {id:'plaza',label:'\uC911\uC559\uAD11\uC7A5',x:-25,z:29,style:3,heading:0},
 {id:'fashion',label:'\uC704\uB4DC\uD328\uC158',x:59,z:79,style:1,heading:Math.PI},
 {id:'rink',label:'\uC544\uC774\uC2A4\uB9C1\uD06C',x:-9,z:102,style:3,heading:0}
].map(Object.freeze));
export const GARDEN_WAYGATES=Object.freeze([
 {id:'windmill',label:'\uD48D\uCC28 \uC5B8\uB355',x:-66,z:-65,style:12,heading:0},
 {id:'garden',label:'\uC911\uC559\uC815\uC6D0',x:-30,z:-13,style:11,heading:Math.PI/2},
 {id:'lake',label:'\uD638\uC218\uC640 \uD3ED\uD3EC',x:-12,z:93,style:14,heading:Math.PI/2},
 {id:'meadow-fashion',label:'\uC704\uB4DC\uD328\uC158',x:50,z:72,style:15,heading:Math.PI/2},
 {id:'meadow-game',label:'\uAC8C\uC784\uD558\uC6B0\uC2A4',x:48,z:-56,style:13,heading:0}
].map(Object.freeze));
export function waygatesForMap(map){return map==='meadow'?GARDEN_WAYGATES:map==='christmas'?WAYGATES:[];}
export function waygate(id,map='christmas'){return waygatesForMap(map).find(p=>p.id===id)||null;}
const local=(p,x,z)=>({x:p.x+x*Math.cos(p.heading)+z*Math.sin(p.heading),z:p.z-x*Math.sin(p.heading)+z*Math.cos(p.heading)});
export function resolveWaygates(obstacles,limit=108,heightAt=()=>0,map='christmas',boundary=null){
 const sites=[];
 for(const base of waygatesForMap(map)){
  const clear=(x,z,r)=>Math.abs(x)+r<limit-.5&&Math.abs(z)+r<limit-.5&&obstacles.every(o=>Math.hypot(x-o.x,z-o.z)>=r+(o.r||0)+.12)&&(!boundary||boundary.clear({x,z},{x,z},r));
  let picked=null;
  for(let d=0;d<=(map==='meadow'?18:12)&&!picked;d+=.75)for(let j=0;j<(d?24:1)&&!picked;j++){
   const a=j*Math.PI/12,p={...base,x:base.x+Math.cos(a)*d,z:base.z+Math.sin(a)*d};
   const arch=local(p,0,-2.75),left=local(p,-2.02,-2.75),right=local(p,2.02,-2.75);
   if(!clear(p.x,p.z,2.1)||!clear(arch.x,arch.z,1.25)||!clear(left.x,left.z,.7)||!clear(right.x,right.z,.7))continue;
   const h=heightAt(p.x,p.z);if([arch,left,right].some(q=>Math.abs(heightAt(q.x,q.z)-h)>.17))continue;
   picked={...p,y:h,arrival:{x:p.x,z:p.z,heading:p.heading}};
  }
  if(picked)sites.push(picked);
 }
 return sites;
}
// Only clear decorative tuft/tulip instances within the portal footprint; retain paths, terrain,
 // planted ribbons beyond the gate, and all collision-bearing trees and props.
export function clearWaygatePlants(T,scene,sites){
 const spots=sites.flatMap(p=>[{x:p.x,z:p.z,r:2.55},{...local(p,0,-2.65),r:2.55}]);
 const plants=[];scene.traverse(o=>{if(/wind-swept grass|Dutch tulip garden/.test(o.name))plants.push(o);});
 const m=new T.Matrix4(),v=new T.Vector3(),sphere=new T.Sphere();let cleared=0;
 scene.updateMatrixWorld(true);
 for(const group of plants)group.traverse(o=>{
  if(!o.isInstancedMesh)return;
  if(!o.boundingSphere)o.computeBoundingSphere();sphere.copy(o.boundingSphere).applyMatrix4(o.matrixWorld);
  if(!spots.some(p=>Math.hypot(sphere.center.x-p.x,sphere.center.z-p.z)<sphere.radius+p.r))return;
  let dirty=false;for(let i=0;i<o.count;i++){o.getMatrixAt(i,m);v.setFromMatrixPosition(m).applyMatrix4(o.matrixWorld);
   if(!spots.some(p=>Math.hypot(v.x-p.x,v.z-p.z)<p.r))continue;
   m.scale(new T.Vector3(0,0,0));o.setMatrixAt(i,m);dirty=true;cleared++;
  }if(dirty)o.instanceMatrix.needsUpdate=true;
 });return cleared;
}
export function buildWinterWaygates(T,sites,{compact=false}={}){
 const root=new T.Group();root.name='Winter waygates';
 const records=[],obstacles=[];
 const material=(color,metalness=0,roughness=.7)=>new T.MeshStandardMaterial({color,metalness,roughness});
 const emissive=(color,power=.9)=>new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:power,roughness:.4});
 const light=(c,opacity=1)=>new T.MeshBasicMaterial({color:c,transparent:opacity<1,opacity,toneMapped:false,side:T.DoubleSide});
 const gold=material(0xf5bb53,.38,.30),darkGold=material(0xb47b35,.34,.36),wood=material(0x61321f,.02,.72),woodLight=material(0xa65b32,.02,.66),roof=material(0xa2282c,.06,.62),deepRed=material(0x921e28,.1,.63),snow=material(0xeaf6ff,.02,.82),stone=material(0x556475,.08,.68),stoneDark=material(0x344251,.12,.7),leaf=material(0x1e7047,.05,.78),leaf2=material(0x2c9c60,.05,.7);
 gold.emissive.setHex(0x9f5c0b);gold.emissiveIntensity=.24;darkGold.emissive.setHex(0x6e3807);darkGold.emissiveIntensity=.12;
 const sphere=new T.SphereGeometry(1,compact?8:12,compact?6:10),box=new T.BoxGeometry(1,1,1),oct=new T.OctahedronGeometry(1,0),cone=new T.ConeGeometry(1,1,10);
 function mesh(parent,geo,mat,x,y,z,sx=1,sy=1,sz=1){const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);parent.add(m);return m;}
 const block=(p,m,x,y,z,w,h,d)=>mesh(p,box,m,x,y,z,w,h,d);
 const ball=(p,m,x,y,z,w,h=w,d=w)=>mesh(p,sphere,m,x,y,z,w,h,d);
 function path(p,points,r,mat){const c=new T.CatmullRomCurve3(points.map(q=>new T.Vector3(...q)));return mesh(p,new T.TubeGeometry(c,Math.max(12,points.length*5),r,compact?5:8,false),mat,0,0,0);}
 function bar(p,a,b,w,d,mat){const v=new T.Vector3(...b).sub(new T.Vector3(...a));const m=block(p,mat,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,w,v.length(),d);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());return m;}
 function star(p,x,y,z,r,mat,thin=.09){const shape=new T.Shape();for(let i=0;i<16;i++){const a=Math.PI/2+i*Math.PI/8,rad=i%2===0?(i%4===0?r:r*.58):r*.24;const xx=Math.cos(a)*rad,yy=Math.sin(a)*rad;i?shape.lineTo(xx,yy):shape.moveTo(xx,yy);}shape.closePath();return mesh(p,new T.ExtrudeGeometry(shape,{depth:thin,bevelEnabled:true,bevelSize:.018,bevelThickness:.015,bevelSegments:1,steps:1}),mat,x,y,z);}
 function archCurve(rx,ry,cy,z=0,start=0,end=Math.PI){return Array.from({length:25},(_,i)=>{const a=start+(end-start)*i/24;return [rx*Math.cos(a),cy+ry*Math.sin(a),z];});}
 function sigilTexture(style,inner){
  const cv=document.createElement('canvas');cv.width=cv.height=512;const c=cv.getContext('2d');c.translate(256,256);c.strokeStyle='#fff';c.fillStyle='#fff';c.lineCap='round';c.lineJoin='round';
  function ring(r,w){c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.lineWidth=w;c.stroke();}
  function line(a,b){c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke();}
  function polygon(r,n,shift=0){c.beginPath();for(let i=0;i<n;i++){const a=i*Math.PI*2/n+shift;const x=Math.cos(a)*r,y=Math.sin(a)*r;i?c.lineTo(x,y):c.moveTo(x,y);}c.closePath();c.stroke();}
  if(!inner){ring(236,5);ring(218,2);ring(185,3);ring(174,1);c.lineWidth=2.4;
   for(let i=0;i<32;i++){c.save();c.rotate(i*Math.PI/16);line([-5,-204],[0,-211]);line([0,-211],[5,-204]);line([0,-211],[0,-192]);if(i%2===0)line([-4,-196],[4,-201]);c.restore();}
   for(let i=0;i<8;i++){c.save();c.rotate(i*Math.PI/4);c.translate(0,-219);polygon(i%2?4:10,4);c.restore();}
  }else{ring(161,2);ring(128,1);c.lineWidth=2;polygon(159,8,Math.PI/8);if(style===4){for(let i=0;i<3;i++){c.save();c.rotate(i*Math.PI/3);c.beginPath();c.ellipse(0,0,152,63,0,0,Math.PI*2);c.stroke();c.restore();}polygon(65,4);}else if([11,13,14,15].includes(style)){c.save();
   if(style===14){for(let k=0;k<3;k++){c.rotate(Math.PI*2/3);c.beginPath();c.moveTo(-100,0);c.bezierCurveTo(-35,-95,80,-85,94,-25);c.bezierCurveTo(48,-48,-10,35,-50,65);c.stroke();}}
   else if(style===13){for(let k=0;k<3;k++){c.rotate(Math.PI*2/3);c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-65,-60,0,-125);c.quadraticCurveTo(65,-60,0,0);c.stroke();line([0,0],[0,-125]);}}
   else{for(let k=0;k<(style===15?8:5);k++){c.rotate(Math.PI*2/(style===15?8:5));c.beginPath();c.ellipse(0,-52,26,60,0,0,Math.PI*2);c.stroke();}ring(22,3);}
   c.restore();
  }else{for(let i=0;i<16;i++){const a=i*Math.PI/8,r=i%2?24:i%4?72:133;const x=Math.cos(a)*r,y=Math.sin(a)*r;i?c.lineTo(x,y):c.moveTo(x,y);}c.closePath();c.stroke();for(let i=0;i<8;i++){c.save();c.rotate(i*Math.PI/4);c.beginPath();c.arc(0,-148,5,0,2*Math.PI);c.fill();c.restore();}}}
  const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;return tex;
 }
 const textureCache=new Map();
 function sigil(p,style,color){const group=new T.Group();group.position.y=style>=11?.11:.045;p.add(group);const layers=[];
  for(const inner of [false,true]){const k=style+':'+inner;let tex=textureCache.get(k);if(!tex){tex=sigilTexture(style,inner);textureCache.set(k,tex);}const mat=new T.MeshBasicMaterial({map:tex,color,transparent:true,opacity:.96,depthWrite:false,blending:T.NormalBlending,side:T.DoubleSide,toneMapped:false});const layer=new T.Mesh(new T.PlaneGeometry(4.65,4.65),mat);layer.rotation.x=-Math.PI/2;layer.position.y=inner?.008:0;group.add(layer);const core=new T.Mesh(new T.PlaneGeometry(4.65,4.65),new T.MeshBasicMaterial({map:tex,color,transparent:true,opacity:.34,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,toneMapped:false}));core.position.z=.006;layer.add(core);layers.push(layer);}
  const disc=new T.Mesh(new T.CircleGeometry(2.38,64),new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false,uniforms:{t:{value:0},c:{value:new T.Color(color)}},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 v;uniform float t;uniform vec3 c;void main(){float r=length(v*2.-1.);float g=exp(-pow((r-.91)*12.,2.))*.12+exp(-r*r*5.)*.07;gl_FragColor=vec4(c,g*(.86+.14*sin(t*2.)));}'}));disc.rotation.x=-Math.PI/2;disc.position.y=-.009;group.add(disc);return {layers,disc};
 }
 function vortex(p,style,rx,ry,cy){const colors=({11:[0xffe7a5,0xb6f0b3],12:[0xf9da93,0xa6f5b0],13:[0x6bffdb,0x4dad91],14:[0x8df5ff,0x527def],15:[0xffa7df,0xb6a0ff]})[style]??(style===3?[0xffbd7c,0xc086ff]:style===4?[0x7dfff6,0x747aff]:[0xc0b8ff,0x67bfff]);const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false,uniforms:{t:{value:0},a:{value:new T.Color(colors[0])},b:{value:new T.Color(colors[1])}},vertexShader:'varying vec2 uvv;void main(){uvv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec2 uvv;uniform float t;uniform vec3 a,b;float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}void main(){vec2 p=uvv*2.-1.;float r=length(p),ang=atan(p.y,p.x);float mask=1.-smoothstep(.91,1.,r);float w=sin(p.x*7.+p.y*9.+t*.7)+.5*sin(p.y*15.-t*.55);float ribbon=exp(-pow((sin(ang*3.+r*8.-t*1.4+w*.35))*.7,2.)*3.)*smoothstep(.03,.45,r);float fil=pow(.5+.5*sin(ang*7.+r*23.+t*1.6+w),10.);float rim=exp(-pow((r-.92)*35.,2.));vec2 q=p*30.+vec2(t*.23,-t*.13);vec2 cell=floor(q);float sparkle=step(.976,hash(cell))*exp(-dot(fract(q)-.5,fract(q)-.5)*35.)*(.65+.35*sin(t*2.+hash(cell)*30.));vec3 c=mix(a,b,.5+.5*sin(w+p.y*2.));float alpha=mask*(.10+.27*ribbon+.13*fil+.6*sparkle)+rim*.38;gl_FragColor=vec4(c,clamp(alpha,0.,.72));}`});
  const backdrop=mesh(p,new T.CircleGeometry(1,96),new T.MeshBasicMaterial({color:({11:0x54793c,12:0x53663a,13:0x216a59,14:0x225c95,15:0x713b80})[style]??(style===4?0x123b63:style===3?0x59294e:0x24265e),transparent:true,opacity:.30,depthWrite:false,side:T.DoubleSide}),0,cy,-.065,rx,ry,1);backdrop.renderOrder=1;const m=mesh(p,new T.CircleGeometry(1,96),mat,0,cy,-.04,rx,ry,1);m.renderOrder=2;return m;
 }
 for(const s of sites){
  const gate=new T.Group();gate.name='Waygate '+s.id;gate.position.set(s.x,s.y,s.z);gate.rotation.y=s.heading;root.add(gate);
  const arch=new T.Group();arch.position.z=-2.75;gate.add(arch);
  const color=({11:0xffdf9d,12:0xf7d280,13:0x79ffcf,14:0x68d9ff,15:0xffb9ed})[s.style]??(s.style===3?0xffbc65:s.style===4?0x5ff7ff:0xffd984),shine=emissive(color,1.5),glow=light(color),white=light(0xfff4d0);
  const magic=sigil(gate,s.style,color);let motion=[],ornaments=[];
  if(s.style>=11){
   const ivory=material(0xf4e2bf,.10,.43),jade=material(0x427d5c,.22,.40),aqua=material(0x50b8dd,.18,.28),pink=material(0xf5a0c4,.02,.58),deepPink=material(0xd75b99,.05,.51),petalWhite=material(0xfff5e2,.03,.52),vine=material(0x3b7834,.01,.86),lightVine=material(0x87b64b,.01,.78),pearl=material(0xffeadd,.3,.24),stoneLight=material(0x8b9990,.1,.71);
   function bloom(parent,x,y,z,r,rose=false,pinkish=false){const g=new T.Group();g.position.set(x,y,z);parent.add(g);const count=rose?10:5;for(let k=0;k<count;k++){const a=k*Math.PI*2/count;const q=ball(g,rose?(k%2?pink:deepPink):pinkish?pink:petalWhite,Math.sin(a)*r*.55,Math.cos(a)*r*.55,0,r*.34,r*.64,r*.16);q.rotation.z=-a;}if(rose){for(let k=0;k<6;k++){const a=k*Math.PI/3;const q=ball(g,k%2?deepPink:pink,Math.sin(a)*r*.25,Math.cos(a)*r*.25,r*.13,r*.21,r*.34,r*.12);q.rotation.z=-a;}}ball(g,gold,0,0,r*.16,r*.22,r*.22,r*.15);return g;}
   function leaves(parent,pts,flowerStyle){path(parent,pts,.035,vine);for(let k=0;k<pts.length;k++){const [x,y,z]=pts[k],sign=k%2?1:-1;const l=ball(parent,k%3?leaf2:lightVine,x+sign*.14,y+.09,z+.035,.095,.23,.045);l.rotation.z=-sign*.7;if(k%3===0)bloom(parent,x-sign*.10,y+.02,z+.10,.14+(k%4)*.035,flowerStyle===15,flowerStyle===11);}}
   function archFrame(mat,trim){for(const sign of [-1,1]){const x=sign*2.02;block(arch,mat,x,.20,0,.93,.40,.87);block(arch,trim,x,.43,0,.78,.11,.82);path(arch,[[x,.43,0],[sign*1.86,1.12,0],[sign*1.92,2.55,0]],.24,mat);path(arch,[[x-sign*.16,.43,.21],[sign*1.68,1.12,.22],[sign*1.73,2.55,.22]],.045,trim);}
    path(arch,archCurve(1.92,2.06,2.55,0),.24,mat);path(arch,archCurve(1.74,1.87,2.55,.23),.05,trim);path(arch,archCurve(2.12,2.24,2.55,-.04),.035,trim);
   }
   if(s.style===11||s.style===15){
    const rose=s.style===15;archFrame(rose?ivory:pearl,gold);
    for(const sign of [-1,1]){
     leaves(arch,Array.from({length:17},(_,i)=>{let y=.45+i*.235;return [sign*(1.95+.13*Math.sin(i*.9)),y,.29+.07*Math.cos(i)];}),s.style);
     leaves(arch,archCurve(2.03,2.16,2.55,.28,sign===1?0:Math.PI/2,sign===1?Math.PI/2:Math.PI),s.style);
     for(let i=0;i<5;i++)bloom(arch,sign*(1.85+.15*Math.sin(i)),.7+i*.13,.42,.17+i%2*.07,rose,true);
    }
    if(rose){mesh(arch,oct,emissive(0xf5a4e7,1),0,4.86,.35,.30,.51,.24);for(const sign of [-1,1])path(arch,[[0,4.72,.20],[sign*.64,4.5,.24],[sign*1.47,3.7,.32],[sign*1.80,2.85,.29]],.055,gold);}
    else{for(let k=0;k<5;k++){let a=k*Math.PI*2/5;const m=ball(arch,ivory,Math.sin(a)*.34,4.83+Math.cos(a)*.34,.28,.24,.60,.11);m.rotation.z=-a;}bloom(arch,0,4.83,.48,.25,false,true);}
    motion.push(vortex(arch,s.style,1.75,2.26,2.40));
   }else if(s.style===12){
    archFrame(woodLight,gold);
    for(const sign of [-1,1]){leaves(arch,Array.from({length:15},(_,i)=>[sign*(2.0+.09*Math.sin(i)),.4+i*.25,.31]),12);leaves(arch,archCurve(2.02,2.14,2.55,.32,sign===1?0:Math.PI/2,sign===1?Math.PI/2:Math.PI),12);
     const lx=sign*1.53;block(arch,darkGold,lx,3.62,.45,.40,.08,.40);block(arch,emissive(0xffd685,.9),lx,3.33,.45,.27,.42,.27);for(const a of [-1,1])for(const b of [-1,1])block(arch,wood,lx+a*.17,3.33,.45+b*.17,.04,.5,.04);mesh(arch,cone,gold,lx,3.80,.45,.29,.29,.29);block(arch,ivory,lx,2.72,.48,.32,.54,.045);star(arch,lx,2.70,.54,.12,gold,.02);
    }
    // Tangible windmill sails rotate on their local axle.
    const mill=new T.Group();mill.position.set(.62,4.95,.50);arch.add(mill);ball(mill,gold,0,0,.08,.22,.22,.14);
    for(let k=0;k<4;k++){const blade=new T.Group();blade.rotation.z=k*Math.PI/2;mill.add(blade);bar(blade,[0,0,0],[0,1.12,0],.07,.10,darkGold);const sail=block(blade,ivory,.15,.72,.035,.38,.77,.035);for(let j=0;j<4;j++)block(blade,gold,.15,.42+j*.2,.067,.39,.026,.02);for(const d of [-1,1])block(blade,darkGold,.15+d*.19,.72,.07,.026,.80,.03);}
    ornaments.push({o:mill,speed:-.48});star(arch,-.57,4.48,.43,.34,gold,.09);motion.push(vortex(arch,s.style,1.75,2.25,2.40));
   }else if(s.style===13){
    for(const sign of [-1,1]){const x=sign*2.02;mesh(arch,oct,stoneLight,x,.36,0,.71,.55,.6);
     const sh=new T.Shape();sh.moveTo(-.49,0);sh.quadraticCurveTo(-.78,1.9,-.25,3.7);sh.quadraticCurveTo(.11,4.63,.73,5.08);sh.quadraticCurveTo(.37,3.75,.53,2.1);sh.quadraticCurveTo(.56,.9,.46,0);sh.closePath();const m=mesh(arch,new T.ExtrudeGeometry(sh,{depth:.58,bevelEnabled:true,bevelSegments:2,bevelThickness:.11,bevelSize:.14}),jade,x,.40,-.28);m.scale.x=-sign;
     const cx=x,cy=2.85;const outline=archCurve(.46,.88,cy,.48,0,Math.PI);path(arch,[[cx,cy-1,.48],[cx-sign*.42,cy-.37,.48],[cx-sign*.45,cy+.19,.48],[cx,cy+.93,.48],[cx+sign*.42,cy+.28,.48],[cx+sign*.37,cy-.33,.48],[cx,cy-1,.48]],.045,shine);path(arch,[[cx,cy-1,.49],[cx,cy+.93,.49]],.032,gold);
     for(let j=0;j<3;j++){const y=cy-.45+j*.38;path(arch,[[cx,y,.5],[cx-sign*.30,y+.22,.5]],.027,shine);path(arch,[[cx,y,.5],[cx+sign*.30,y+.22,.5]],.027,shine);}
     leaves(arch,Array.from({length:17},(_,i)=>[cx+sign*(.16+.20*Math.sin(i*.63)),.45+i*.27,.48]),13);for(let k=0;k<5;k++)bloom(arch,x+sign*(.08+k*.10),.40+k*.12,.55,.19,false,false);
    }motion.push(vortex(arch,s.style,1.7,2.3,2.4));
   }else if(s.style===14){
    archFrame(aqua,pearl);for(const sign of [-1,1]){const x=sign*2.05;for(let k=0;k<3;k++){const rock=mesh(arch,oct,stoneLight,x+sign*k*.15,.24+k*.30,.30,.52-k*.065,.37,.42);rock.rotation.y=k*.55;path(arch,[[x+sign*.20,k*.30+.63,.53],[x+sign*.23,k*.30+.39,.57],[x+sign*.30,k*.30+.11,.63]],.07,emissive(0x6fdcfa,1.2));}bloom(arch,x+sign*.20,.6,.69,.26,false,true);
     path(arch,[[sign*1.96,.8,.36],[sign*1.81,2.55,.36],[sign*1.30,3.97,.36],[sign*.55,4.59,.36]],.042,shine);}
    for(let k=0;k<7;k++){const a=(k-3)*.20;const shell=ball(arch,pearl,Math.sin(a)*.64,4.79+Math.cos(a)*.29,.27,.20,.52,.11);shell.rotation.z=-a;}ball(arch,pearl,0,4.83,.55,.29);ball(arch,shine,0,4.85,.74,.12);motion.push(vortex(arch,s.style,1.75,2.26,2.40));
   }
  }else if(s.style===3){
   // Timber festival gate: two layered pillars, deep red gabled canopy, gold trim, snow, decorations.
   for(const sign of [-1,1]){const x=sign*2.02;block(arch,wood,x,.22,0,1.05,.44,1.1);block(arch,darkGold,x,.48,0,.87,.14,.89);block(arch,woodLight,x,2.08,0,.62,3.3,.66);block(arch,wood,x,2.1,.035,.41,3.15,.7);block(arch,gold,x,3.5,0,.75,.12,.76);block(arch,deepRed,x,2.08,.42,.42,1.65,.028);block(arch,gold,x,1.3,.445,.46,.07,.03);star(arch,x,2.18,.452,.19,gold,.018);
    for(const y of [1.45,2.8,3.34])block(arch,darkGold,x,y,0,.68,.075,.73);
    const lantern=new T.Group();lantern.position.set(x-sign*.45,3.55,.53);arch.add(lantern);block(lantern,darkGold,0,.14,0,.46,.12,.46);block(lantern,shine,0,-.13,0,.32,.46,.32);for(const a of [-1,1])for(const b of [-1,1])block(lantern,darkGold,a*.2,-.13,b*.2,.045,.54,.045);mesh(lantern,cone,darkGold,0,.32,0,.35,.27,.35);block(lantern,gold,0,-.43,0,.46,.12,.46);
   }
   for(const sign of [-1,1]){const a=[sign*2.58,3.76,0],b=[0,5.35,0];bar(arch,a,b,.35,1.02,roof);bar(arch,[sign*2.58,3.96,.015],[0,5.55,.015],.25,1.14,snow);bar(arch,[sign*2.56,3.74,.57],[0,5.33,.57],.10,.08,gold);bar(arch,[sign*2.12,3.17,.35],[0,4.67,.35],.23,.23,woodLight);
    for(let k=0;k<10;k++){const f=k/10;const x=sign*(2.5*(1-f)),y=3.99+1.51*f;const cap=ball(arch,snow,x,y,.47,.24,.10,.17);cap.rotation.z=-sign*.52;}
    for(let i=0;i<10;i++){const f=i/10,x=sign*(2.27*(1-f)),y=3.4+1.43*f;ball(arch,shine,x,y,.56,.072);ball(arch,gold,x,y+.09,.56,.06,.04,.06);}
   }
   const w=new T.Group();w.position.set(0,4.83,.68);arch.add(w);for(let j=0;j<20;j++){const a=j*Math.PI/10;ball(w,j%2?leaf:leaf2,Math.cos(a)*.41,Math.sin(a)*.41,0,.22,.19,.12);if(j%3===0)ball(w,roof,Math.cos(a)*.45,Math.sin(a)*.45,.14,.075);}
   const bowL=ball(w,roof,-.20,.44,.22,.19,.10,.07),bowR=ball(w,roof,.20,.44,.22,.19,.10,.07);bowL.rotation.z=.45;bowR.rotation.z=-.45;ball(w,gold,0,.44,.26,.09);mesh(w,cone,gold,0,-.04,.14,.19,.32,.19);ball(w,gold,0,-.22,.15,.07);
   motion.push(vortex(arch,s.style,1.72,2.32,2.42));
  }else if(s.style===4){
   // Faceted aurora monolith pair with luminous geometric inlays.
   for(const sign of [-1,1]){const x=sign*2.05;block(arch,stoneDark,x,.3,0,1.25,.6,1.12);const shape=new T.Shape();shape.moveTo(-.51,0);shape.lineTo(.51,0);shape.lineTo(.51,3.7);shape.lineTo(-.11,5.12);shape.lineTo(-.51,4.77);shape.closePath();const m=mesh(arch,new T.ExtrudeGeometry(shape,{depth:.64,bevelEnabled:true,bevelSegments:1,bevelThickness:.11,bevelSize:.08}),stone,x,.46,-.34);m.scale.x=sign;ball(arch,snow,x-sign*.09,5.53,0,.49,.20,.43);ball(arch,snow,x-sign*.36,5.10,.01,.30,.15,.40);block(arch,stoneDark,x,1.1,.04,.94,.18,.88);
    path(arch,[[x,.68,.43],[x,2.1,.43],[x-sign*.22,2.55,.43],[x,2.92,.43],[x+sign*.22,2.55,.43],[x,2.1,.43],[x,3.4,.43]],.032,shine);path(arch,[[x,3.72,.43],[x-sign*.17,4.02,.43],[x,4.32,.43],[x+sign*.17,4.02,.43],[x,3.72,.43]],.03,shine);mesh(arch,oct,stoneDark,x+sign*.46,.32,.42,.34,.50,.31);ball(arch,snow,x+sign*.46,.68,.42,.35,.13,.3);
   }
   path(arch,archCurve(1.74,1.74,2.55,.035),.09,shine);path(arch,archCurve(1.92,1.92,2.55,.02),.045,light(0x7ce9ff,.85));for(const sign of [-1,1]){path(arch,[[sign*1.74,1.15,.04],[sign*1.74,2.55,.04]],.06,shine);path(arch,[[sign*1.89,1.12,.02],[sign*1.89,2.55,.02]],.027,glow);}motion.push(vortex(arch,s.style,1.78,2.22,2.34));
  }else{
   // Open golden celestial frame, supporting tapered roots, sculpted stars.
   for(const sign of [-1,1]){const x=sign*2.02;mesh(arch,cone,darkGold,x,.52,0,.61,1.04,.52);ball(arch,snow,x,.16,.13,.62,.15,.54);path(arch,[[x,.21,.03],[sign*1.85,1.2,.02],[sign*2.00,2.65,.01],[sign*1.56,3.88,0]],.19,gold);path(arch,[[x-sign*.23,.2,.24],[sign*1.68,1.2,.22],[sign*1.78,2.65,.21],[sign*1.32,3.88,.19]],.055,shine);}
   path(arch,archCurve(1.98,2.02,2.53,0),.18,gold);path(arch,archCurve(1.83,1.88,2.53,.19),.055,shine);path(arch,archCurve(2.15,2.16,2.53,-.08,.12,Math.PI-.12),.065,darkGold);
   const crown=star(arch,0,4.75,.24,.74,gold,.14);star(arch,0,4.77,.40,.52,shine,.035);star(arch,0,4.77,-.12,.52,shine,.035);for(const sign of [-1,1]){path(arch,[[sign*2.33,.45,.20],[sign*2.10,1.26,.34],[sign*1.56,2.45,.50],[sign*.92,3.72,.44],[sign*.29,4.48,.22]],.045,gold);path(arch,[[sign*2.23,.45,.26],[sign*2.00,1.26,.40],[sign*1.46,2.45,.56],[sign*.83,3.72,.50],[sign*.20,4.48,.28]],.016,shine);}for(const [x,y,r] of [[-1.72,3.9,.27],[1.88,3.15,.34],[-1.91,1.6,.21],[1.45,1.1,.21]])star(arch,x,y,.28,r,shine,.05);
   motion.push(vortex(arch,s.style,1.83,2.24,2.36));
  }
  // Batch repeated stationary petals/leaves, rocks, bases and trim by shared geometry/material.
  // Spinning windmill sails and shader-bearing disks remain independent.
  if(s.style>=11){
   arch.updateMatrixWorld(true);const inv=arch.matrixWorld.clone().invert(),groups=new Map(),moving=new Set(ornaments.map(q=>q.o));
   arch.traverse(o=>{if(!o.isMesh||![sphere,box,oct,cone].includes(o.geometry))return;for(let node=o;node&&node!==arch;node=node.parent)if(moving.has(node))return;const key=o.geometry.uuid+':'+o.material.uuid;let g=groups.get(key);if(!g)groups.set(key,g=[]);g.push(o);});
   for(const g of groups.values()){if(g.length<3)continue;const batch=new T.InstancedMesh(g[0].geometry,g[0].material,g.length),m=new T.Matrix4();g.forEach((o,i)=>{batch.setMatrixAt(i,m.multiplyMatrices(inv,o.matrixWorld));o.removeFromParent();});batch.instanceMatrix.needsUpdate=true;batch.computeBoundingSphere();arch.add(batch);}
  }
  // A sparse second layer of animated starlight, without point-light shadow cost.
  const n=compact?24:52,positions=new Float32Array(n*3),geo=new T.BufferGeometry(),attr=new T.BufferAttribute(positions,3);geo.setAttribute('position',attr);
  const pts=new T.Points(geo,new T.PointsMaterial({color,size:.075,transparent:true,opacity:.76,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));arch.add(pts);
  const seeds=Array.from({length:n},(_,i)=>[(i*.6180339)%1,(i*.41421356)%1,(i*.7321)%1]);
  for(const sign of [-1,1]){const q=local(s,sign*2.02,-2.75);obstacles.push({...q,r:.62,h:4.8,noVault:true,waygate:true});}
  records.push({s,gate,arch,magic,motion,ornaments,attr,seeds,pts});
 }
 function update(t,pos){
  for(const q of records){q.gate.visible=!pos||Math.hypot(q.s.x-pos.x,q.s.z-pos.z)<78;if(!q.gate.visible)continue;
   q.magic.layers[0].rotation.z=t*.14;q.magic.layers[1].rotation.z=-t*.22;q.magic.disc.material.uniforms.t.value=t;
   for(const m of q.motion)m.material.uniforms.t.value=t;for(const {o,speed} of q.ornaments)o.rotation.z=t*speed;
   for(let j=0;j<q.seeds.length;j++){const [u,v,w]=q.seeds[j],a=t*(.48+w*.25)+u*6.283,rad=.3+v*1.32;const y=.32+((w+t*.12)%1)*4.3;q.attr.setXYZ(j,Math.sin(a)*rad,y,Math.cos(a)*.22+.15);}
   q.attr.needsUpdate=true;
  }
 }
 return {root,obstacles,update,sites};
}
