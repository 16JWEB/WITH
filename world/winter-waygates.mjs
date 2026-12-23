// Shared winter waypoint definitions and render rig. Coordinates are north=-Z.
// The circle is the destination, with the standing arch slightly behind it.
export const WAYGATES=Object.freeze([
 {id:'canal',label:'\uBE48\uC9D1\uD130',x:-42,z:-41,style:4,heading:Math.PI/2},
 {id:'game',label:'\uAC8C\uC784\uD558\uC6B0\uC2A4',x:60,z:-62,style:3,heading:0},
 {id:'plaza',label:'\uC911\uC559\uAD11\uC7A5',x:-25,z:29,style:3,heading:0},
 {id:'fashion',label:'\uC704\uB4DC\uD328\uC158',x:59,z:79,style:1,heading:Math.PI},
 {id:'rink',label:'\uC544\uC774\uC2A4\uB9C1\uD06C',x:-9,z:102,style:3,heading:0}
].map(Object.freeze));
export function waygate(id){return WAYGATES.find(p=>p.id===id)||null;}
const local=(p,x,z)=>({x:p.x+x*Math.cos(p.heading)+z*Math.sin(p.heading),z:p.z-x*Math.sin(p.heading)+z*Math.cos(p.heading)});
export function resolveWaygates(obstacles,limit=108,heightAt=()=>0){
 const sites=[];
 for(const base of WAYGATES){
  const clear=(x,z,r)=>Math.abs(x)+r<limit-.5&&Math.abs(z)+r<limit-.5&&obstacles.every(o=>Math.hypot(x-o.x,z-o.z)>=r+(o.r||0)+.12);
  let picked=null;
  for(let d=0;d<=12&&!picked;d+=.75)for(let j=0;j<(d?24:1)&&!picked;j++){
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
  }else{ring(161,2);ring(128,1);c.lineWidth=2;polygon(159,8,Math.PI/8);if(style===4){for(let i=0;i<3;i++){c.save();c.rotate(i*Math.PI/3);c.beginPath();c.ellipse(0,0,152,63,0,0,Math.PI*2);c.stroke();c.restore();}polygon(65,4);}else{for(let i=0;i<16;i++){const a=i*Math.PI/8,r=i%2?24:i%4?72:133;const x=Math.cos(a)*r,y=Math.sin(a)*r;i?c.lineTo(x,y):c.moveTo(x,y);}c.closePath();c.stroke();for(let i=0;i<8;i++){c.save();c.rotate(i*Math.PI/4);c.beginPath();c.arc(0,-148,5,0,2*Math.PI);c.fill();c.restore();}}}
  const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;return tex;
 }
 const textureCache=new Map();
 function sigil(p,style,color){const group=new T.Group();group.position.y=.045;p.add(group);const layers=[];
  for(const inner of [false,true]){const k=style+':'+inner;let tex=textureCache.get(k);if(!tex){tex=sigilTexture(style,inner);textureCache.set(k,tex);}const mat=new T.MeshBasicMaterial({map:tex,color,transparent:true,opacity:.96,depthWrite:false,blending:T.NormalBlending,side:T.DoubleSide,toneMapped:false});const layer=new T.Mesh(new T.PlaneGeometry(4.65,4.65),mat);layer.rotation.x=-Math.PI/2;layer.position.y=inner?.008:0;group.add(layer);const core=new T.Mesh(new T.PlaneGeometry(4.65,4.65),new T.MeshBasicMaterial({map:tex,color,transparent:true,opacity:.34,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,toneMapped:false}));core.position.z=.006;layer.add(core);layers.push(layer);}
  const disc=new T.Mesh(new T.CircleGeometry(2.38,64),new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false,uniforms:{t:{value:0},c:{value:new T.Color(color)}},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 v;uniform float t;uniform vec3 c;void main(){float r=length(v*2.-1.);float g=exp(-pow((r-.91)*12.,2.))*.12+exp(-r*r*5.)*.07;gl_FragColor=vec4(c,g*(.86+.14*sin(t*2.)));}'}));disc.rotation.x=-Math.PI/2;disc.position.y=-.009;group.add(disc);return {layers,disc};
 }
 function vortex(p,style,rx,ry,cy){const colors=style===3?[0xffbd7c,0xc086ff]:style===4?[0x7dfff6,0x747aff]:[0xc0b8ff,0x67bfff];const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false,uniforms:{t:{value:0},a:{value:new T.Color(colors[0])},b:{value:new T.Color(colors[1])}},vertexShader:'varying vec2 uvv;void main(){uvv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec2 uvv;uniform float t;uniform vec3 a,b;float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}void main(){vec2 p=uvv*2.-1.;float r=length(p),ang=atan(p.y,p.x);float mask=1.-smoothstep(.91,1.,r);float w=sin(p.x*7.+p.y*9.+t*.7)+.5*sin(p.y*15.-t*.55);float ribbon=exp(-pow((sin(ang*3.+r*8.-t*1.4+w*.35))*.7,2.)*3.)*smoothstep(.03,.45,r);float fil=pow(.5+.5*sin(ang*7.+r*23.+t*1.6+w),10.);float rim=exp(-pow((r-.92)*35.,2.));vec2 q=p*30.+vec2(t*.23,-t*.13);vec2 cell=floor(q);float sparkle=step(.976,hash(cell))*exp(-dot(fract(q)-.5,fract(q)-.5)*35.)*(.65+.35*sin(t*2.+hash(cell)*30.));vec3 c=mix(a,b,.5+.5*sin(w+p.y*2.));float alpha=mask*(.10+.27*ribbon+.13*fil+.6*sparkle)+rim*.38;gl_FragColor=vec4(c,clamp(alpha,0.,.72));}`});
  const backdrop=mesh(p,new T.CircleGeometry(1,96),new T.MeshBasicMaterial({color:style===4?0x123b63:style===3?0x59294e:0x24265e,transparent:true,opacity:.30,depthWrite:false,side:T.DoubleSide}),0,cy,-.065,rx,ry,1);backdrop.renderOrder=1;const m=mesh(p,new T.CircleGeometry(1,96),mat,0,cy,-.04,rx,ry,1);m.renderOrder=2;return m;
 }
 for(const s of sites){
  const gate=new T.Group();gate.name='Waygate '+s.id;gate.position.set(s.x,s.y,s.z);gate.rotation.y=s.heading;root.add(gate);
  const arch=new T.Group();arch.position.z=-2.75;gate.add(arch);
  const color=s.style===3?0xffbc65:s.style===4?0x5ff7ff:0xffd984,shine=emissive(color,1.5),glow=light(color),white=light(0xfff4d0);
  const magic=sigil(gate,s.style,color);let motion=[];
  if(s.style===3){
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
  // A sparse second layer of animated starlight, without point-light shadow cost.
  const n=compact?24:52,positions=new Float32Array(n*3),geo=new T.BufferGeometry(),attr=new T.BufferAttribute(positions,3);geo.setAttribute('position',attr);
  const pts=new T.Points(geo,new T.PointsMaterial({color,size:.075,transparent:true,opacity:.76,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));arch.add(pts);
  const seeds=Array.from({length:n},(_,i)=>[(i*.6180339)%1,(i*.41421356)%1,(i*.7321)%1]);
  for(const sign of [-1,1]){const q=local(s,sign*2.02,-2.75);obstacles.push({...q,r:.62,h:4.8,noVault:true,waygate:true});}
  records.push({s,gate,arch,magic,motion,attr,seeds,pts});
 }
 function update(t,pos){
  for(const q of records){q.gate.visible=!pos||Math.hypot(q.s.x-pos.x,q.s.z-pos.z)<78;if(!q.gate.visible)continue;
   q.magic.layers[0].rotation.z=t*.14;q.magic.layers[1].rotation.z=-t*.22;q.magic.disc.material.uniforms.t.value=t;
   for(const m of q.motion)m.material.uniforms.t.value=t;
   for(let j=0;j<q.seeds.length;j++){const [u,v,w]=q.seeds[j],a=t*(.48+w*.25)+u*6.283,rad=.3+v*1.32;const y=.32+((w+t*.12)%1)*4.3;q.attr.setXYZ(j,Math.sin(a)*rad,y,Math.cos(a)*.22+.15);}
   q.attr.needsUpdate=true;
  }
 }
 return {root,obstacles,update,sites};
}
