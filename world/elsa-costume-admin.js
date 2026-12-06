// Administrator-only Elsa-inspired outfit. Local rig units, +Z front.
// Four independent items; no body, ear, face, or save-schema changes.
export const ELSA_ITEMS=Object.freeze([
 {id:'elsa-hair',slot:'head',name:'엘사 헤어',shortName:'엘사 헤어',icon:'❄️',description:'백금색 옆가르마와 땋은 머리, 눈꽃 핀. 기존 귀 유지.'},
 {id:'elsa-dress',slot:'costume',name:'엘사 드레스',shortName:'엘사 드레스',icon:'👗',description:'은은한 얼음빛 새틴과 은빛 눈꽃 자수, 긴소매와 닫힌 속치마.'},
 {id:'elsa-cape',slot:'back',name:'엘사 눈꽃 망토',shortName:'눈꽃 망토',icon:'❄️',description:'반투명 하늘색 눈꽃 망토. 이동에 따라 뒤로 흩날림.'},
 {id:'elsa-shoes',slot:'feet',name:'엘사 얼음 구두',shortName:'얼음 구두',icon:'🥿',description:'은빛 테두리와 얼음빛 광택의 낮은 굽 구두. 발의 뼈대와 함께 움직임.'}
].map(Object.freeze));
const TAU=Math.PI*2,clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t;
function surface(T,rows,cols,point){
 const pos=[],uv=[],idx=[];
 for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){const v=i/rows,u=j/cols;pos.push(...point(u,v));uv.push(u,1-v);}
 for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){const a=i*(cols+1)+j,b=a+cols+1;idx.push(a,b,a+1,a+1,b,b+1);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();return g;
}
function add(T,root,g,m){const o=new T.Mesh(g,m);o.castShadow=false;o.receiveShadow=false;root.add(o);return o;}
function snowflake(ctx,x,y,r){ctx.beginPath();for(let i=0;i<6;i++){const a=i*TAU/6,dx=Math.cos(a),dy=Math.sin(a);ctx.moveTo(x,y);ctx.lineTo(x+dx*r,y+dy*r);for(const k of [-1,1]){const b=a+k*.65;ctx.moveTo(x+dx*r*.64,y+dy*r*.64);ctx.lineTo(x+dx*r*.64-Math.cos(b)*r*.27,y+dy*r*.64-Math.sin(b)*r*.27);}}ctx.stroke();}
function clothTexture(T,cape){
 const c=document.createElement('canvas');c.width=256;c.height=256;const ctx=c.getContext('2d');if(!ctx)return null;
 const g=ctx.createLinearGradient(0,0,0,256);g.addColorStop(0,cape?'#b9edff':'#42c3df');g.addColorStop(1,cape?'#73cfe9':'#128eaf');ctx.fillStyle=g;ctx.fillRect(0,0,256,256);
 let seed=779;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 for(let i=0;i<(cape?150:650);i++){const x=rand()*256,y=rand()*256,r=.6+rand()*1.7;ctx.fillStyle='rgba(245,255,255,'+(.15+rand()*.64)+')';ctx.fillRect(x,y,r,r*(cape?1:1.65));}
 if(cape){ctx.strokeStyle='rgba(240,255,255,.9)';ctx.lineWidth=1.6;for(const [x,y,r] of [[44,42,19],[170,68,26],[100,136,32],[225,186,23],[34,210,20],[170,235,14]])snowflake(ctx,x,y,r);}
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return tex;
}
function strand(T,root,points,r0,r1,mat,compact){
 const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),steps=compact?16:28,cols=compact?7:10,frames=curve.computeFrenetFrames(steps,false);
 const g=surface(T,steps,cols,(u,v)=>{const i=Math.round(v*steps),p=curve.getPointAt(v),a=u*TAU,r=lerp(r0,r1,v)*( .90+.10*Math.cos(a*3));return p.addScaledVector(frames.normals[i],Math.cos(a)*r).addScaledVector(frames.binormals[i],Math.sin(a)*r).toArray();});
 return add(T,root,g,mat);
}
function elsaHairline(a){
 const front=Math.max(0,Math.cos(a));
 return 1.52+.43*Math.pow(front,1.4)+.045*Math.sin(a)*front;
}
function elsaHairBasePoint(sample,a,t){
 const theta=t*Math.PI/2,s=Math.sin(theta),c=Math.cos(theta);
 const y=2.12-(2.12-elsaHairline(a))*(1-c);
 const p=sample(y,a),x=p[0],z=p[2];
 // Broad continuous crown; asymmetric lift is base volume, not separate locks.
 const sweep=.035*s*Math.sin(a+.45);
 const earRelief=.045*Math.exp(-((Math.abs(x)-.32)**2/.033+(z+.035)**2/.045));
 const edge=clamp((1-t)/.36,0,1),blend=edge*edge*(3-2*edge);
 const thickness=-.009+blend*(.205+.038*s+sweep-earRelief);
 return [x+thickness*s*Math.sin(a),y+.196*c*blend,z+thickness*s*Math.cos(a)];
}
function elsaBangEase(t){t=clamp(t,0,1);return t*t*(3-2*t);}
function elsaBangPoint(sample,a,t){
 // A continuous crown sculpt: four broad sweeping lobes with blended roots and tips.
 a=Math.atan2(Math.sin(a),Math.cos(a));
 const p=elsaHairBasePoint(sample,a,t),front=elsaBangEase((Math.cos(a)-.03)/.36);
 if(front===0||t===0)return p;
 const flow=elsaBangEase((t-.18)/.82),envelope=elsaBangEase((t-.21)/.30)*elsaBangEase((1-t)/.32);
 const lobe=(start,end,width,height)=>{
  const center=lerp(start,end,flow),w=width*(.82+.18*Math.sin(Math.PI*t)),q=Math.abs(a-center)/w;
  return q>=1?0:height*Math.pow(Math.cos(q*Math.PI/2),2);
 };
 const main=lobe(-.58,1.16,.66,.205),upper=lobe(-.94,.56,.57,.154),under=lobe(-1.18,-.13,.56,.112),counter=lobe(-.76,-1.22,.52,.106);
 const relief=front*envelope*Math.hypot(main,upper,under,counter);
 // Keep height monotonic from crown to hairline; add volume radially, not by folding the surface.
 const drop=front*t*t*(.056*Math.exp(-(((a-.48)/.70)**2))+.035*Math.exp(-(((a+1.03)/.40)**2)));
 const y=2.12-(2.12-elsaHairline(a))*(1-Math.cos(t*Math.PI/2)),from=sample(y,a),to=sample(y-drop,a),radial=relief*(.80+.20*t);
 return [p[0]+to[0]-from[0]+radial*Math.sin(a),p[1]-drop,p[2]+to[2]-from[2]+radial*Math.cos(a)];
}
function elsaSideBackPoint(sample,a,t){
 // Retain all stage 2 front vertices; fade into a sculpted rear crown.
 a=Math.atan2(Math.sin(a),Math.cos(a));
 const p=elsaBangPoint(sample,a,t),mask=elsaBangEase((Math.abs(a)-1.55)/.44);
 if(mask===0||t===0)return p;
 const flow=elsaBangEase((t-.18)/.82),envelope=elsaBangEase((t-.18)/.32)*elsaBangEase((1-t)/.30);
 // Five broad, rounded sweeps follow the crown toward the right-hand braid root.
 const lobe=(start,end,width,height)=>{
  const c=lerp(start,end,flow),d=Math.atan2(Math.sin(a-c),Math.cos(a-c)),q=Math.abs(d)/width;
  return q>=1?0:height*Math.cos(q*Math.PI/2)**2;
 };
 const lobes=Math.hypot(lobe(1.62,2.10,.65,.145),lobe(2.24,2.32,.62,.185),lobe(2.98,2.63,.68,.19),lobe(3.72,3.02,.66,.16),lobe(4.48,3.87,.70,.14));
 const root=Math.exp(-(((Math.atan2(Math.sin(a-2.12),Math.cos(a-2.12)))/.45)**2));
 const rear=elsaBangEase((-Math.cos(a)-.05)/.65);
 const drop=mask*t*t*(.055+.075*rear+.032*root);
 const y=2.12-(2.12-elsaHairline(a))*(1-Math.cos(t*Math.PI/2)),from=sample(y,a),to=sample(y-drop,a);
 // Keep the extra volume away from the moving ear bases, especially high on the crown.
 const earClear=elsaBangEase((Math.hypot(Math.abs(p[0])-.32,p[2]+.035)-.15)/.32);
 const radial=mask*envelope*(.055+lobes+.045*root)*earClear;
 return [p[0]+to[0]-from[0]+radial*Math.sin(a),p[1]-drop,p[2]+to[2]-from[2]+radial*Math.cos(a)];
}
function elsaNapePoint(sample,a,t){
 // Cover the full occiput down to the head/torso transition, never the back of the torso.
 // Only the rear half changes; retain the front, temples, ear roots and existing braid.
 a=Math.atan2(Math.sin(a),Math.cos(a));const p=elsaSideBackPoint(sample,a,t);
 const rear=elsaBangEase((Math.abs(a)-1.55)/.96),down=elsaBangEase((t-.36)/.64);
 if(rear===0||down===0)return p;
 const drop=.49*rear*down,y=p[1]-drop,from=sample(p[1],a),to=sample(y,a);
 // Fitted rounded nape with a soft taper into the original head surface.
 const fullness=.045*rear*Math.sin(Math.PI*down);
 return [p[0]+to[0]-from[0]+fullness*Math.sin(a),y,p[2]+to[2]-from[2]+fullness*Math.cos(a)];
}
function elsaProfileHairline(a){
 const x=Math.abs(Math.atan2(Math.sin(a),Math.cos(a))),knots=[[.62,1.91],[.86,1.73],[1.12,1.40],[1.38,1.15],[1.65,.99],[2.06,.92],[Math.PI,.90]];
 let i=0;while(i<knots.length-2&&x>knots[i+1][0])i++;
 return lerp(knots[i][1],knots[i+1][1],elsaBangEase((x-knots[i][0])/(knots[i+1][0]-knots[i][0])));
}
function elsaProfileHairPoint(sample,a,t){
 a=Math.atan2(Math.sin(a),Math.cos(a));
 const original=elsaNapePoint(sample,a,t),mask=elsaBangEase((Math.abs(a)-.62)/.62);
 if(mask===0||t===0)return original;
 const c=Math.cos(t*Math.PI/2),s=Math.sin(t*Math.PI/2),y=2.12-(2.12-elsaProfileHairline(a))*(1-c),p=sample(y,a);
 // A close-fitting scalp under the separate swept locks. Reduce the old cap's rear overhang.
 const rim=elsaBangEase((1-t)/.13),lift=(.044+.055*Math.sin(Math.PI*t))*s*rim-.009*(1-rim);
 const fitted=[p[0]+lift*Math.sin(a),y+.196*c*(1-elsaBangEase((t-.15)/.43)),p[2]+lift*Math.cos(a)];
 return original.map((x,k)=>lerp(x,fitted[k],mask));
}

function elsaGatherScalp(sample,a,t){
 a=Math.atan2(Math.sin(a),Math.cos(a));
 const front=elsaBangEase((Math.abs(a)-.60)/.64),line=lerp(elsaHairline(a)-.035,elsaProfileHairline(a),front);
 const c=Math.cos(t*Math.PI/2),s=Math.sin(t*Math.PI/2),y=2.12-(2.12-line)*(1-c),p=sample(y,a);
 const rim=elsaBangEase((1-t)/.14),d=(.036+.057*Math.sin(Math.PI*t))*s*rim-.008*(1-rim);
 return [p[0]+d*Math.sin(a),y+.112*c*c*c,p[2]+d*Math.cos(a)];
}
// Independent front sections and converging rear sections in scalp coordinates.
// [start azimuth,end azimuth,start depth,end depth,half width,raised volume]
const ELSA_FRONT_LOCKS=[
 [-.48,1.04,.22,.91,.61,.235],
 [-.80,.48,.18,.87,.49,.205],
 [-.94,-1.32,.34,.89,.42,.147],
 [.16,1.50,.38,.94,.48,.145],
 [-.43,-1.45,.48,.97,.39,.115]
];
const ELSA_GATHER_LOCKS=[
 [1.02,2.42,.40,.91,.48,.132],
 [1.36,2.42,.58,.91,.43,.139],
 [1.72,2.42,.76,.91,.36,.114],
 [2.36,2.42,.27,.91,.50,.136],
 [3.10,2.42,.35,.91,.51,.140],
 [3.82,2.42,.44,.91,.54,.134],
 [4.48,2.42,.57,.91,.47,.129],
 [4.95,2.42,.73,.91,.40,.115]
];
function elsaGatherSection(def,v){
 const [a0,a1,t0,t1,width,height]=def,f=elsaBangEase(v),bell=Math.max(0,Math.sin(Math.PI*v));
 return {a:lerp(a0,a1,.24*v+.76*f),t:lerp(t0,t1,v),w:width*bell**.68,h:height*bell**.75};
}
function elsaGatherRelief(sample,a,t,def,v,q){
 const {h}=elsaGatherSection(def,v),p=elsaGatherScalp(sample,a,t);
 const ear=elsaBangEase((Math.hypot(Math.abs(p[0])-.32,p[2]+.035)-.14)/.28);
 const arch=Math.pow(Math.max(0,1-q*q),.72);
 return -.013+(h*ear+.013)*arch*Math.sin(Math.PI*v)**.18;
}
function elsaGatherLockPoint(sample,def,v,q){
 const {a:center,t,w}=elsaGatherSection(def,v),a=center+w*q,p=elsaGatherScalp(sample,a,t),d=elsaGatherRelief(sample,a,t,def,v,q);
 const up=.48*Math.cos(t*Math.PI/2),rad=Math.sqrt(1-up*up);
 return [p[0]+d*rad*Math.sin(a),p[1]+d*up,p[2]+d*rad*Math.cos(a)];
}
function elsaGatherLockGeometry(T,sample,compact,defs){
 const rows=compact?18:26,cols=compact?10:14,pos=[],uv=[],color=[],idx=[];
 function append(p,u,v,q){const i=pos.length/3;pos.push(...p);uv.push(u,v);const tone=.88+.12*Math.pow(Math.max(0,1-q*q),.75);color.push(tone,tone,tone);return i;}
 for(const def of defs){
  const first=append(elsaGatherLockPoint(sample,def,0,0),.5,0,0),start=pos.length/3;
  for(let i=1;i<rows;i++)for(let j=0;j<=cols;j++){const v=i/rows,q=2*j/cols-1;append(elsaGatherLockPoint(sample,def,v,q),j/cols,v,q);}
  const last=append(elsaGatherLockPoint(sample,def,1,0),.5,1,0),stride=cols+1;
  for(let j=0;j<cols;j++)idx.push(first,start+j,start+j+1);
  for(let i=0;i<rows-2;i++)for(let j=0;j<cols;j++){const a=start+i*stride+j,b=a+stride;idx.push(a,b,a+1,a+1,b,b+1);}
  const end=start+(rows-2)*stride;for(let j=0;j<cols;j++)idx.push(end+j,last,end+j+1);
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(color,3));g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();return g;
}
function elsaProfileHairOuterPoint(sample,a,t){
 const p=elsaGatherScalp(sample,a,t);let lift=0;
 for(const def of [...ELSA_FRONT_LOCKS,...ELSA_GATHER_LOCKS]){
  const v=(t-def[2])/(def[3]-def[2]);if(v<=0||v>=1)continue;
  const {a:center,w}=elsaGatherSection(def,v),delta=Math.atan2(Math.sin(a-center),Math.cos(a-center)),q=delta/Math.max(.0001,w);
  if(Math.abs(q)<1)lift=Math.max(lift,elsaGatherRelief(sample,a,t,def,v,q));
 }
 const up=.48*Math.cos(t*Math.PI/2),rad=Math.sqrt(1-up*up);
 return [p[0]+lift*rad*Math.sin(a),p[1]+lift*up,p[2]+lift*rad*Math.cos(a)];
}
function elsaHairBaseGeometry(T,sample,compact,point=elsaHairBasePoint){
 const rows=compact?24:36,cols=compact?64:96,pos=point(sample,0,0),idx=[];
 // One pole and shared seam vertices for uninterrupted normals, no stacked strips.
 for(let i=1;i<=rows;i++)for(let j=0;j<cols;j++)pos.push(...point(sample,j*TAU/cols,i/rows));
 for(let j=0;j<cols;j++)idx.push(0,1+j,1+(j+1)%cols);
 for(let i=0;i<rows-1;i++)for(let j=0;j<cols;j++){
  const a=1+i*cols+j,b=1+i*cols+(j+1)%cols,c=a+cols,d=b+cols;
  idx.push(a,c,b,b,c,d);
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();return g;
}
function elsaBraidLane(id,t){
 // Eight alternating over/under crossings from just below the gathered root to the tie.
 const swaps=8,s=clamp((t-.045)/.885,0,1)*swaps,k=Math.min(swaps-1,Math.floor(s)),f=s-k,lanes=[0,1,2];
 for(let i=0;i<k;i++){const a=i%2===0?0:2;[lanes[a],lanes[1]]=[lanes[1],lanes[a]];}
 const outer=k%2===0?0:2,at=lanes.indexOf(id),moving=at===outer||at===1,to=at===outer?1:at===1?outer:at;
 const e=elsaBangEase(f),cross=moving?Math.sin(Math.PI*f)**2:0;
 return [lerp(at-1,to-1,e),cross*(at===outer?1:at===1?-1:0),cross];
}

function elsaBraidRoute(t){
 const y=1.10-.68*(.70*t+.30*t*t),a=2.42-1.94*(1.25*t-.25*t*t);
 const root=elsaBangEase(t/.15),tip=elsaBangEase((t-.90)/.10);
 const scale=(1-.35*elsaBangEase((t-.38)/.62))*(1-.72*tip);
 return {y,a,scale,root,tip};
}
function elsaBraidRadius(t,id){
 const {scale}=elsaBraidRoute(t),lane=elsaBraidLane(id,t);
 const cap=Math.sqrt(Math.max(0,1-(1-clamp(t/.055,0,1))**2))*Math.sqrt(Math.max(0,1-(1-clamp((1-t)/.04,0,1))**2));
 return .097*scale*cap*(.97+.045*Math.max(0,lane[1]));
}
function elsaBraidPolar(sample,t){
 const p0=sample(1.10,2.42),p1=sample(.42,.48),a0=Math.atan2(p0[0],p0[2]),a1=Math.atan2(p1[0],p1[2]);
 return lerp(a0,a1,1.25*t-.25*t*t);
}
function elsaBraidBodyRadius(sample,y,az){
 let a=az;
 for(let i=0;i<5;i++){
  const p=sample(y,a),d=Math.atan2(p[0],p[2])-az;
  a-=Math.atan2(Math.sin(d),Math.cos(d));
 }
 const p=sample(y,a);return Math.hypot(p[0],p[2]);
}
function elsaBraidSmoothMax(a,b,k=.035){const w=clamp(.5+.5*(a-b)/k,0,1);return lerp(b,a,w)+k*w*(1-w);}
function elsaBraidAxis(sample,t){
 const {y,scale,root}=elsaBraidRoute(t),a=elsaBraidPolar(sample,t),r=elsaBraidBodyRadius(sample,y,a);
 // Smooth neck profile, with enough room for the vertically rounded, interwoven locks.
 const r1=elsaBraidBodyRadius(sample,y+.10,a),r2=elsaBraidBodyRadius(sample,y-.10,a);
 const soft=elsaBraidSmoothMax(r,(r1+r2)*.5);
 const envelope=elsaBraidSmoothMax(soft,Math.max(r1,r2)-.035);
 const radial=lerp(r+.036,envelope+.165*scale+.023,root);
 return [radial*Math.sin(a),y,radial*Math.cos(a)];
}
function elsaBraidFrame(sample,t){
 const p=elsaBraidAxis(sample,t),a=elsaBraidPolar(sample,t),r=Math.hypot(p[0],p[2]);
 const a0=elsaBraidPolar(sample,0),a1=elsaBraidPolar(sample,1),da=(a1-a0)*(1.25-.5*t),dy=-.68*(.70+.60*t),l=Math.hypot(r*da,dy);
 const across=[-dy*Math.cos(a)/l,-r*da/l,dy*Math.sin(a)/l],out=[Math.sin(a),0,Math.cos(a)];
 return {p,across,out,tangent:[r*da*Math.cos(a)/l,dy/l,-r*da*Math.sin(a)/l]};
}
function elsaBraidCenter(sample,id,t,frame=elsaBraidFrame(sample,t)){
 const {scale,root,tip}=elsaBraidRoute(t),lane=elsaBraidLane(id,t);
 // Compact interlocking locks with restrained crossing relief.
 const spacing=.080*scale*(.32+.68*root)*(1-.92*tip),depth=.055*scale*lane[1]*root*(1-tip);
 return frame.p.map((x,k)=>x+frame.across[k]*spacing*lane[0]+frame.out[k]*depth);
}
function elsaBraidPoint(sample,id,t,phi){
 const frame=elsaBraidFrame(sample,t),p=elsaBraidCenter(sample,id,t,frame),r=elsaBraidRadius(t,id),c=Math.cos(phi),s=Math.sin(phi);
 return p.map((x,k)=>x+r*(frame.across[k]*c+frame.out[k]*s*.98));
}
function elsaBraidGeometry(T,sample,id,compact){
 const rows=compact?80:112,cols=compact?12:16,pos=elsaBraidPoint(sample,id,0,0),idx=[];
 for(let i=1;i<rows;i++)for(let j=0;j<cols;j++)pos.push(...elsaBraidPoint(sample,id,i/rows,j*TAU/cols));
 const end=pos.length/3;pos.push(...elsaBraidPoint(sample,id,1,0));
 for(let j=0;j<cols;j++)idx.push(0,1+j,1+(j+1)%cols);
 for(let i=0;i<rows-2;i++)for(let j=0;j<cols;j++){
  const a=1+i*cols+j,b=1+i*cols+(j+1)%cols,c=a+cols,d=b+cols;
  idx.push(a,c,b,b,c,d);
 }
 const last=1+(rows-2)*cols;
 for(let j=0;j<cols;j++)idx.push(last+j,end,last+(j+1)%cols);
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();return g;
}
function elsaHairTexture(T,compact){
 // One periodic, deterministic fibre atlas per item. No downloaded textures or per-frame work.
 const W=compact?256:512,H=compact?128:256,data=new Uint8Array(W*H*4);
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){
  const u=i/W,v=j/H,a=u*TAU,b=v*TAU;
  const warp=.15*Math.sin(b+a*3)+.09*Math.sin(b*2-a*5);
  const fine=Math.sin(a*43+warp)+.46*Math.sin(a*67+.7*Math.sin(b+a*2))+.24*Math.cos(a*97-b*.0);
  const ribbons=.55*Math.cos(a*12+.3*Math.sin(b))+.27*Math.sin(a*23-b);
  const k=1+.021*fine+.026*ribbons;
  const ix=(j*W+i)*4;data[ix]=Math.round(clamp(247*k,0,255));data[ix+1]=Math.round(clamp(232*k,0,255));data[ix+2]=Math.round(clamp(205*k,0,255));data[ix+3]=255;
 }
 const tex=new T.DataTexture(data,W,H,T.RGBAFormat,T.UnsignedByteType);
 tex.name='Elsa ivory directional silk fibres';tex.colorSpace=T.SRGBColorSpace;
 tex.wrapS=T.RepeatWrapping;tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.anisotropy=compact?1:4;tex.needsUpdate=true;return tex;
}
function elsaHairFlowGeometry(T,g,compact,lock=-1){
 // Duplicate only UV-seam and pole vertices. Preserve original positions, normals and triangle topology.
 const crown=lock<0,rows=crown?(compact?24:36):(compact?80:112),cols=crown?(compact?64:96):(compact?12:16);
 const source=g.getAttribute('position'),norm=g.getAttribute('normal'),index=g.index.array;
 const end=crown?-1:source.count-1,p=[],n=[],uv=[],colors=[],idx=[],cache=new Map();
 function ring(id){return id===0?[0,0]:id===end?[rows,0]:[1+Math.floor((id-1)/cols),(id-1)%cols];}
 function append(id,j,key){
  if(cache.has(key))return cache.get(key);
  const [i]=ring(id),t=i/rows,a=j/cols*TAU;
  const front=elsaBangEase((Math.cos(a)-.03)/.36),flow=elsaBangEase((t-.18)/.82);
  const shift=crown?flow*(.91*front-.38*(1-front)):.05*Math.sin(t*TAU*3+lock);
  const u=(a-shift)/TAU,v=t;
  const edge=elsaBangEase(t/.16)*elsaBangEase((1-t)/.13);
  const shadow=crown?1-.085*edge*(.5+.5*Math.cos(5*(a-shift))):1-.14*edge*(.5-.5*Math.sin(a))-.10*edge*Math.max(0,-elsaBraidLane(lock,t)[1]);
  const out=p.length/3;p.push(source.getX(id),source.getY(id),source.getZ(id));n.push(norm.getX(id),norm.getY(id),norm.getZ(id));uv.push(u,v);colors.push(shadow,shadow,shadow);cache.set(key,out);return out;
 }
 for(let k=0;k<index.length;k+=3){
  const ids=[index[k],index[k+1],index[k+2]],js=ids.filter(id=>id!==0&&id!==end).map(id=>ring(id)[1]),seam=Math.max(...js)-Math.min(...js)>cols/2;
  const unwrap=j=>seam&&j===0?cols:j;
  const center=js.map(unwrap).reduce((a,b)=>a+b,0)/js.length;
  for(const id of ids){const pole=id===0||id===end,j=pole?center:unwrap(ring(id)[1]);idx.push(append(id,j,pole?id+':pole:'+k:id+':'+j));}
 }
 const out=new T.BufferGeometry();out.setAttribute('position',new T.Float32BufferAttribute(p,3));out.setAttribute('normal',new T.Float32BufferAttribute(n,3));out.setAttribute('uv',new T.Float32BufferAttribute(uv,2));out.setAttribute('color',new T.Float32BufferAttribute(colors,3));out.setIndex(idx);out.computeBoundingSphere();g.dispose();return out;
}
function elsaHairMaterial(T,compact){
 const map=elsaHairTexture(T,compact),params={color:0xffffff,map,vertexColors:true,roughness:compact?.53:.49,metalness:0,side:T.DoubleSide};
 if(compact||!T.MeshPhysicalMaterial)return new T.MeshStandardMaterial(params);
 return new T.MeshPhysicalMaterial({...params,specularIntensity:.38,anisotropy:.26,anisotropyRotation:Math.PI/2,clearcoat:0,bumpMap:map,bumpScale:.009});
}
function elsaCrystalGeometry(T,r){
 // Closed faceted lozenges: six main rays, twelve angled branches, central jewel.
 const p=[],colors=[],palette=[0x75c7ef,0xc4eeff,0x98dbff,0xe0f6ff].map(c=>new T.Color(c));
 function face(a,b,c,shade){p.push(...a,...b,...c);const col=palette[shade%4];for(let i=0;i<3;i++)colors.push(col.r,col.g,col.b);}
 function facet(x,y,dx,dy,len,width,height){
  const cx=x+dx*len*.50,cy=y+dy*len*.50,sx=-dy*width,sy=dx*width;
  const A=[x,y,0],B=[cx+sx,cy+sy,0],C=[x+dx*len,y+dy*len,0],D=[cx-sx,cy-sy,0],U=[cx,cy,height],L=[cx,cy,-height*.48],ring=[A,B,C,D];
  for(let i=0;i<4;i++){face(U,ring[(i+1)%4],ring[i],i);face(L,ring[i],ring[(i+1)%4],i+1);}
 }
 for(let k=0;k<6;k++){const a=k*TAU/6,dx=Math.cos(a),dy=Math.sin(a);facet(dx*r*.08,dy*r*.08,dx,dy,r*.92,r*.115,r*.135);for(const s of [-1,1]){const b=a+s*.86;facet(dx*r*.49,dy*r*.49,Math.cos(b),Math.sin(b),r*.43,r*.075,r*.085);}}
 facet(-r*.19,0,1,0,r*.38,r*.19,r*.22);
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();g.computeBoundingSphere();return g;
}
function elsaCrystalCluster(T,root,sample,material){
 // Follow local surface orientation; all pieces sit on the hair, not floating in world space.
 for(const [a,y,r,spin] of [[.86,1.92,.116,.14],[.59,1.99,.074,-.16],[1.10,1.84,.073,.3]]){
  const t=2/Math.PI*Math.acos(1-clamp((2.12-y)/(2.12-elsaHairline(a)),0,1));
  const point=(b,v)=>new T.Vector3(...elsaProfileHairOuterPoint(sample,b,clamp(v,.001,.999)));
  const p=point(a,t),da=point(a+.004,t).sub(point(a-.004,t)),dt=point(a,t+.004).sub(point(a,t-.004));
  const normal=dt.cross(da).normalize();if(normal.dot(new T.Vector3(Math.sin(a),0,Math.cos(a)))<0)normal.negate();
  const mesh=add(T,root,elsaCrystalGeometry(T,r),material);mesh.name='Elsa hair · faceted ice snowflake';
  mesh.position.copy(p).addScaledVector(normal,.017);mesh.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),normal);mesh.rotateZ(spin);
 }
}
function elsaBraidMotionDelta(x,z,t,kind){
 // Anchored at the nape; lengthwise gain is shared by the three locks and the tie.
 const w=elsaBangEase((t-.13)/.87),r=Math.hypot(x,z)||1,nx=x/r,nz=z/r;
 const outward=kind===0?.055:.014,tangent=kind===1?.043:kind===2?-.043:0;
 return [w*(nx*outward+nz*tangent),0,w*(nz*outward-nx*tangent)];
}
function installElsaBraidMotion(T,mesh,tieT=null){
 const g=mesh.geometry,p=g.getAttribute('position'),uv=g.getAttribute('uv'),targets=[];
 for(let k=0;k<3;k++){
  const d=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++){
   const t=tieT===null?uv.getY(i):tieT,x=tieT===null?p.getX(i):mesh.position.x,z=tieT===null?p.getZ(i):mesh.position.z;
   const q=elsaBraidMotionDelta(x,z,t,k);d.set(q,i*3);
  }
  targets.push(new T.Float32BufferAttribute(d,3));
 }
 g.morphTargetsRelative=true;g.morphAttributes.position=targets;
 g.computeBoundingSphere();if(g.boundingSphere)g.boundingSphere.radius+=.12;
 mesh.updateMorphTargets();mesh.userData.elsaBraidMotion=true;
}
function elsaBraidDrive(s,dt,speed,yaw,vy,dash,air,landing,calm){
 dt=clamp(Number.isFinite(dt)?dt:0,0,.04);speed=clamp(Number.isFinite(speed)?speed:0,0,1);
 yaw=Number.isFinite(yaw)?yaw:0;vy=Number.isFinite(vy)?vy:0;
 const turn=s.yaw===null||dt===0?0:clamp(Math.atan2(Math.sin(yaw-s.yaw),Math.cos(yaw-s.yaw))/Math.max(.008,dt)/5,-1,1);s.yaw=yaw;
 if(calm){speed=0;dash=air=landing=false;}
 if(!calm&&s.air&&!air)s.kick=.65;
 if(!calm&&landing&&!s.landing)s.kick=Math.max(s.kick,.85);
 if(calm)s.kick=0;
 s.air=!!air;s.landing=!!landing;s.kick*=Math.exp(-dt*7);
 const k=1-Math.exp(-dt*10);s.run+=(speed-s.run)*k;s.turn+=((calm?0:turn)-s.turn)*k;
 s.phase=(s.phase+dt*(3+8*s.run))%(Math.PI*2);
 const lift=calm?0:clamp(.20*s.run+(dash?.35:0)+(air?clamp(.23+vy*.035,.05,.48):0)+s.kick+.10*s.run*Math.sin(s.phase*2),0,.9);
 const sway=calm?0:clamp(.33*s.run*Math.sin(s.phase)-.52*s.turn,-.72,.72);
 s.lift+=(lift-s.lift)*k;s.sway+=(sway-s.sway)*k;
 if(Math.abs(s.lift)<.0001)s.lift=0;if(Math.abs(s.sway)<.0001)s.sway=0;
 const a=clamp(s.lift,0,.9),b=clamp(s.sway,-.72,.72)*(1-a);
 return [a,Math.max(0,b),Math.max(0,-b)];
}
function elsaArmDist2(x,y,z,a,b){
 const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],q=dx*dx+dy*dy+dz*dz;
 const t=q>1e-10?clamp(((x-a[0])*dx+(y-a[1])*dy+(z-a[2])*dz)/q,0,1):0;
 return (x-a[0]-t*dx)**2+(y-a[1]-t*dy)**2+(z-a[2]-t*dz)**2;
}
function elsaBraidArmLimit(samples,weights,arms){
 if(!arms?.length)return 1;
 // Conservative sampled capsule guard: do not introduce a new overlap or worsen an existing one.
 function safe(f){
  for(const p of samples){
   const dx=f*(p[3]*weights[0]+p[5]*weights[1]+p[7]*weights[2]),dz=f*(p[4]*weights[0]+p[6]*weights[1]+p[8]*weights[2]);
   for(const arm of arms)for(let j=0;j<arm.length-1;j++){
    const r=j===0?.22:j===1?.19:.16,r2=r*r,base=elsaArmDist2(p[0],p[1],p[2],arm[j],arm[j+1]);
    if(elsaArmDist2(p[0]+dx,p[1],p[2]+dz,arm[j],arm[j+1])+1e-8<Math.min(r2,base))return false;
   }
  }
  return true;
 }
 if(safe(1))return 1;let lo=0,hi=1;for(let i=0;i<5;i++){const m=(lo+hi)/2;if(safe(m))lo=m;else hi=m;}return lo;
}
const elsaBraidMotionStates=new WeakMap();
function elsaBraidMotionState(root){
 let s=elsaBraidMotionStates.get(root);if(s)return s;
 const meshes=root.children.filter(m=>m.userData.elsaBraidMotion&&m.morphTargetInfluences),samples=[];
 for(const m of meshes){
  const p=m.geometry.getAttribute('position'),d=m.geometry.morphAttributes.position,uv=m.geometry.getAttribute('uv'),tie=!m.name.startsWith('Elsa hair · plait');
  // All locks share the same length gain; subsample the moving lower area for the arm guard.
  const stride=tie?4:Math.max(1,Math.floor(p.count/85));
  for(let i=0;i<p.count;i+=stride){
   if(!tie&&uv.getY(i)<.35)continue;
   samples.push([p.getX(i)*m.scale.x+m.position.x,p.getY(i)*m.scale.y+m.position.y,p.getZ(i)*m.scale.z+m.position.z,d[0].getX(i)*m.scale.x,d[0].getZ(i)*m.scale.z,d[1].getX(i)*m.scale.x,d[1].getZ(i)*m.scale.z,d[2].getX(i)*m.scale.x,d[2].getZ(i)*m.scale.z]);
  }
 }
 s={yaw:null,air:false,landing:false,kick:0,run:0,turn:0,phase:0,lift:0,sway:0,limit:1,meshes,samples};elsaBraidMotionStates.set(root,s);return s;
}
export function stepElsaHairMotion(root,dt,speed,yaw,vy,dash,air,landing,calm,arms,danceGain=1){
 if(!root)return;
 if(!root.visible){const prev=elsaBraidMotionStates.get(root);if(prev)for(const m of prev.meshes)m.morphTargetInfluences.fill(0);elsaBraidMotionStates.delete(root);return;}
 const s=elsaBraidMotionState(root),weights=elsaBraidDrive(s,dt,speed,yaw,vy,dash,air,landing,calm);
 if(danceGain!==1)for(let i=0;i<3;i++)weights[i]*=clamp(danceGain,0,1);
 const limit=weights[0]+weights[1]+weights[2]<.0001?1:elsaBraidArmLimit(s.samples,weights,arms);s.limit=Math.min(limit,s.limit+clamp(Number.isFinite(dt)?dt:0,0,.04)*3);
 for(const m of s.meshes)for(let i=0;i<3;i++)m.morphTargetInfluences[i]=weights[i]*s.limit;
}
export function elsaCorsetPoint(sample,u,v,extra=0){
 const a=u*TAU,angle=Math.atan2(Math.sin(a),Math.cos(a));
 // A single horizontal neckline, fitted over the original rounded torso.
 const top=.715,bottom=.417-.041*Math.exp(-((angle/.36)**2));
 const y=lerp(bottom,top,v),p=sample(y,a);
 const fullness=.039+.007*(1-v)+.008*Math.sin(Math.PI*v)+extra;
 return [p[0]+fullness*Math.sin(a),y,p[2]+fullness*Math.cos(a)];
}
function elsaCorsetGeometry(T,rows,cols,point){
 const g=surface(T,rows,cols,point),ix=g.index.array;
 for(let i=0;i<ix.length;i+=3){const b=ix[i+1];ix[i+1]=ix[i+2];ix[i+2]=b;}
 g.index.needsUpdate=true;g.computeVertexNormals();
 // Weld shading across the duplicated UV seam, without welding texture coordinates.
 const n=g.getAttribute('normal');
 for(let i=0;i<=rows;i++){const a=i*(cols+1),b=a+cols,x=n.getX(a)+n.getX(b),y=n.getY(a)+n.getY(b),z=n.getZ(a)+n.getZ(b),l=Math.hypot(x,y,z)||1;n.setXYZ(a,x/l,y/l,z/l);n.setXYZ(b,x/l,y/l,z/l);}
 n.needsUpdate=true;return g;
}
function elsaSleevePlan(positions,indices){
 const p=Array.from(positions),colors=new Float32Array(p.length),faces=[],cut=.50*28/32;
 for(let i=0;i<p.length;i+=3){
  const x=p[i],y=p[i+1],z=p[i+2],t=clamp(-y/.50,0,1),r=Math.hypot(x,z/.88);
  const cuff=clamp((t-.80)/.075,0,1),extra=.014+.009*Math.sin(Math.PI*t)+.005*cuff;
  if(r>1e-8){p[i]=x*(1+extra/r);p[i+2]=z*(1+extra/r);}
  const fibre=.97+.03*Math.cos(t*TAU*14);colors[i]=lerp(.84,.98,cuff)*fibre;colors[i+1]=lerp(.94,1,cuff)*fibre;colors[i+2]=fibre;
 }
 for(let k=0;k<indices.length;k+=3){const a=indices[k],b=indices[k+1],c=indices[k+2];if([a,b,c].every(i=>-p[i*3+1]<=cut+1e-6))faces.push(a,b,c);}
 return {positions:p,colors,indices:faces,cut};
}
function elsaAddSleeves(T,root,model,compact){
 if(!model)return;
 const material=installElsaSilverThread(new T.MeshStandardMaterial({color:0xffffff,map:elsaDressFabric(T,compact,'sleeve'),vertexColors:true,transparent:false,side:T.DoubleSide,roughness:.72,metalness:0}),compact);
 for(const name of ['L arm skin','R arm skin']){
  const source=model.getObjectByName(name);
  if(!source?.isSkinnedMesh||!source.geometry.index)throw Error('Elsa sleeves require original articulated arms');
  const g=source.geometry.clone(),p=g.getAttribute('position'),plan=elsaSleevePlan(p.array,g.index.array);
  if(!plan.indices.length)throw Error('Elsa sleeve rings missing');
  p.array.set(plan.positions);p.needsUpdate=true;g.setAttribute('color',new T.Float32BufferAttribute(plan.colors,3));const uv=new Float32Array(p.count*2);for(let i=0;i<p.count;i++){uv[2*i]=i===0||i===p.count-1?.5:((i-1)%25)/24;uv[2*i+1]=1-clamp(-p.getY(i)/plan.cut,0,1);}g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(plan.indices);g.clearGroups();g.computeVertexNormals();g.computeBoundingSphere();
  // The original limb has duplicated seam vertices; retain smooth seam normals.
  const n=g.getAttribute('normal');
  if(n.count===777){for(let i=0;i<28;i++){const a=1+i*25,b=a+24,x=n.getX(a)+n.getX(b),y=n.getY(a)+n.getY(b),z=n.getZ(a)+n.getZ(b),l=Math.hypot(x,y,z)||1;n.setXYZ(a,x/l,y/l,z/l);n.setXYZ(b,x/l,y/l,z/l);}n.needsUpdate=true;}
  const sleeve=new T.SkinnedMesh(g,material);sleeve.name='Elsa sheer ice sleeve '+name[0];
  sleeve.position.copy(source.parent.position);sleeve.quaternion.copy(source.parent.quaternion);sleeve.scale.copy(source.parent.scale);
  sleeve.bind(source.skeleton,source.bindMatrix);sleeve.bindMode=source.bindMode;sleeve.frustumCulled=false;sleeve.castShadow=false;sleeve.receiveShadow=false;sleeve.renderOrder=2;root.add(sleeve);
 }
}
export function elsaDressEmbroidery(data,W,H,kind,encodeMask=false){
 // Baked silver thread, not additional geometry. UV zero is front center on bodice,
 // both front edges on outer skirt. Keep the waist's last row unchanged.
 let stitched=0;
 if(encodeMask)for(let i=3;i<data.length;i+=4)data[i]=0;
 function line(x0,y0,x1,y1,width,opacity,wrap=false){
  const ax=x0*W,ay=y0*H,bx=x1*W,by=y1*H,dx=bx-ax,dy=by-ay,ll=dx*dx+dy*dy,r=width*W;
  for(let y=Math.max(0,Math.floor(Math.min(ay,by)-r-1));y<=Math.min(H-3,Math.ceil(Math.max(ay,by)+r+1));y++){
   for(let x=Math.floor(Math.min(ax,bx)-r-1);x<=Math.ceil(Math.max(ax,bx)+r+1);x++){
    if(!wrap&&(x<0||x>=W))continue;
    const t=ll?clamp(((x+.5-ax)*dx+(y+.5-ay)*dy)/ll,0,1):0;
    const d=Math.hypot(x+.5-ax-t*dx,y+.5-ay-t*dy),k=clamp(r+.65-d,0,1)*opacity;
    if(!k)continue;
    const i=(y*W+(x%W+W)%W)*4;
    data[i]=Math.round(lerp(data[i],232,k));data[i+1]=Math.round(lerp(data[i+1],247,k));data[i+2]=Math.round(lerp(data[i+2],255,k));if(encodeMask)data[i+3]=Math.max(data[i+3],Math.round(255*k));stitched++;
   }
  }
 }
 function flake(x,y,r,aspect,wrap=false){
  for(let j=0;j<6;j++){
   const a=j*TAU/6-Math.PI/2,dx=Math.cos(a)*r,dy=Math.sin(a)*r*aspect;
   line(x,y,x+dx,y+dy,.0024,.92,wrap);
   for(const f of [.58,.81])for(const side of [-1,1]){
    const b=a+side*.70,xx=x+dx*f,yy=y+dy*f;
    line(xx,yy,xx-Math.cos(b)*r*.29,yy-Math.sin(b)*r*.29*aspect,.0018,.85,wrap);
   }
  }
 }
 if(kind==='corset'){
  // Center snowflake and two symmetrical leafy embroidery sprays.
  flake(0,.36,.027,4.6,true);
  for(const sign of [-1,1]){
   for(let j=0;j<16;j++){
    const t=j/16,t1=(j+1)/16,x=sign*(.026+.15*t),x1=sign*(.026+.15*t1),y=.39-.19*Math.sin(t*Math.PI*.82),y1=.39-.19*Math.sin(t1*Math.PI*.82);
    line(x,y,x1,y1,.0019,.82,true);
    if(j%3===1){
     line(x,y,x+sign*.012,y-.063,.002,.78,true);
     line(x,y,x+sign*.011,y+.040,.0018,.70,true);
    }
   }
  }
  for(const y of [.035,.065,.925,.948])line(0,y,1,y,.0018,.60,true);
 }else if(kind==='skirt'){
  // Embroidered front hems and slender silver piping on the two open edges.
  for(const side of [0,1]){
   const s=side? -1:1,x=side+s*.10;
   flake(x,.24,.026,3.4);
   for(let j=0;j<14;j++){
    const t=j/14,t1=(j+1)/14;
    const y=.15+.08*Math.sin(t*Math.PI),y1=.15+.08*Math.sin(t1*Math.PI);
    const a=side+s*(.025+.20*t),b=side+s*(.025+.20*t1);
    line(a,y,b,y1,.0019,.78);
    if(j%3===0){line(a,y,a+s*.011,y+.061,.0018,.72);line(a,y,a+s*.014,y-.035,.0018,.67);}
   }
   line(side+s*.004,.028,side+s*.004,.90,.002,.68);
  }
  for(const y of [.025,.052])line(0,y,1,y,.0018,.60);
  for(const x of [.36,.5,.64])flake(x,.16,.018,3.2);
 }else if(kind==='sleeve'){
  // Delicate cuff bands and a small repeat on the outside of each sleeve.
  for(const y of [.04,.08])line(0,y,1,y,.004,.78,true);
  for(const x of [.0,.5])flake(x,.63,.075,.85,true);
 }
 return stitched;
}
export function elsaDressFabricPixels(compact,kind){
 // Matched icy-blue satin palette, with an identical waist colour on both pieces.
 const W=kind==='lining'?(compact?128:256):(compact?512:1024),H=W,data=new Uint8Array(W*H*4),corset=kind==='corset';
 const waist=[111,190,222],tip=corset?[129,201,230]:[143,211,236];
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const u=x/W,v=y/(H-1),a=u*TAU,t=1-v;
  const blend=t*t*(3-2*t),base=waist.map((c,i)=>lerp(c,tip[i],blend));
  // Very fine directional weave only; no isolated spots or raised gems.
  const weave=.006*Math.sin(a*40+.12*Math.sin(v*TAU*2))+.003*Math.cos(v*TAU*41);
  const sheen=1+(weave+(corset?.008:.013)*Math.cos(a*8+.3*v))*blend;
  const k=(y*W+x)*4;
  for(let c=0;c<3;c++)data[k+c]=Math.round(clamp(base[c]*sheen,0,255));
  data[k+3]=255;
 }
 return {data,W,H};
}
function elsaDressFabric(T,compact,kind){
 const {data,W,H}=elsaDressFabricPixels(compact,kind);elsaDressEmbroidery(data,W,H,kind,kind!=='lining');const tex=new T.DataTexture(data,W,H,T.RGBAFormat,T.UnsignedByteType);
 tex.name='Elsa dress · '+kind+' woven gradient';tex.colorSpace=T.SRGBColorSpace;tex.wrapS=T.RepeatWrapping;tex.wrapT=T.ClampToEdgeWrapping;
 tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.anisotropy=compact?2:8;tex.needsUpdate=true;return tex;
}
function elsaCorsetSequinGeometry(T,sample,compact){
 // One batched mesh of raised, staggered crystal facets. All corners follow the existing corset.
 const cols=compact?38:54,rows=compact?8:11,pos=[],rgb=[],palette=[0x2479c6,0x49c9ed,0x318ed8,0x75d8ef,0xaddfff,0x438ecb].map(c=>new T.Color(c));
 let seed=2107;const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
  const u=(i+.5+.38*(j%2))/cols,v=.07+.84*(j+.5)/rows,a=u*TAU;
  const front=Math.cos(a),pick=rnd();
  // Dense front and side coverage; lighter coverage on the back under the cape.
  if(pick<(front<-.3?.45:.08))continue;
  // Leave a small mounting area for the central snowflake.
  if(Math.min(u,1-u)<.024&&v>.71)continue;
  const du=(.36+.10*rnd())/cols,dv=(.32+.11*rnd())*.84/rows;
  const tone=Math.floor(rnd()*palette.length),lift=.006+.005*rnd();
  const ring=[elsaCorsetPoint(sample,u-du,v,.0025),elsaCorsetPoint(sample,u,v-dv,.0025),elsaCorsetPoint(sample,u+du,v,.0025),elsaCorsetPoint(sample,u,v+dv,.0025)];
  const peak=elsaCorsetPoint(sample,u,v,lift);
  for(let k=0;k<4;k++){
   const col=palette[(tone+(k===3?1:0))%palette.length],shade=[.80,.94,1.09,1.0][k];
   pos.push(...ring[k],...ring[(k+1)%4],...peak);
   for(let m=0;m<3;m++)rgb.push(clamp(col.r*shade,0,1),clamp(col.g*shade,0,1),clamp(col.b*shade,0,1));
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.computeVertexNormals();g.computeBoundingSphere();return g;
}
function elsaDressJewel(T,sample){
 // Reuse the faceted snowflake design, but project every vertex onto the curved corset.
 const g=elsaCrystalGeometry(T,.058),p=g.getAttribute('position');
 const a=elsaCorsetPoint(sample,0,.83),b=elsaCorsetPoint(sample,.002,.83),c=elsaCorsetPoint(sample,0,.832);
 const du=Math.hypot(...b.map((x,k)=>x-a[k]))/.002,dv=Math.hypot(...c.map((x,k)=>x-a[k]))/.002;
 for(let i=0;i<p.count;i++){
  const u=p.getX(i)/Math.max(1,du),v=.83+p.getY(i)/Math.max(.28,dv),z=p.getZ(i);
  p.setXYZ(i,...elsaCorsetPoint(sample,u,v,.015+z));
 }
 p.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();return g;
}
export function elsaYokePoint(sample,u,v){
 const a=u*TAU,side=Math.abs(Math.sin(a));
 // Conceal the front underlayer under the straight bodice; only the side shoulder rises slightly.
 const top=.690+.044*side**8;
 const y=lerp(.650,top,v),p=sample(y,a);
 const off=.023+.004*Math.sin(Math.PI*v);
 return [p[0]+off*Math.sin(a),y,p[2]+off*Math.cos(a)];
}
export function elsaSkirtPoint(sample,u,v,outer=false,legacy=false){
 const s=v*v*(3-2*v);
 // Closed opaque underskirt. Only the decorative outer fabric has a front opening.
 const open=legacy?lerp(outer?.014:.006,outer?.57:.31,s):outer?lerp(.014,.235,s):0;
 const a=lerp(open,TAU-open,u),front=Math.max(0,Math.cos(a)),back=Math.max(0,-Math.cos(a));
 const waist=.417-.041*Math.exp(-((Math.atan2(Math.sin(a),Math.cos(a))/.36)**2))+(outer?.042:.065);
 const hem=legacy?((outer?.066:.034)+.025*front+.009*Math.cos(5*a+.3)+.006*Math.cos(9*a-.25)):((outer?.037:.020)+.009*front+.005*Math.cos(5*a+.3)+.003*Math.cos(9*a-.25));
 const y=lerp(waist,hem,v);
 const anchor=sample(waist,a),p=sample(y,a),flare=Math.pow(v,legacy?.92:1.25);
 const dr=(outer?.043:.026)+.025*s;
 const rx=legacy?(outer?1.02:.935):(outer?.84:.765),rz=(legacy?(outer?.91:.83):(outer?.79:.715))+.055*back;
 const fold=(legacy?(outer?.047:.024):(outer?.027:.015))*s*(.68*Math.cos(7*a+.46*v)+.32*Math.cos(11*a-.40*v));
 const x=lerp(anchor[0]+dr*Math.sin(a),(rx+fold)*Math.sin(a),flare);
 const z=lerp(anchor[2]+dr*Math.cos(a),(rz+fold)*Math.cos(a),flare);
 const rr=Math.hypot(x,z),body=Math.hypot(p[0],p[2]),push=Math.max(0,body+(outer?.039:.021)-rr);
 return [x+Math.sin(a)*push,y,z+Math.cos(a)*push];
}
export function elsaDressPoint(sample,u,v,part){
 if(part==='bodice')return elsaCorsetPoint(sample,u,v);
 return elsaSkirtPoint(sample,u,v,part!=='skirt-inner');
}
function elsaCapeSkirtEnvelope(sample,y,a){
 // Match the existing outer skirt at this height and angular parameter, including its folds.
 const front=Math.max(0,Math.cos(a)),waist=.459-.041*Math.exp(-((Math.atan2(Math.sin(a),Math.cos(a))/.36)**2));
 const hem=.066+.025*front+.009*Math.cos(5*a+.3)+.006*Math.cos(9*a-.25);
 const v=clamp((waist-y)/(waist-hem),0,1),open=lerp(.014,.57,v*v*(3-2*v));
 return elsaSkirtPoint(sample,clamp((a-open)/(TAU-2*open),0,1),v,true,true);
}
export function elsaCapePoint(sample,u,v,wind=0){
 // Short curved shoulder yoke; the hem fans out well beyond the skirt on both sides.
 const spread=v*v*(3-2*v),edge=Math.abs(2*u-1),a=Math.PI+(u-.5)*lerp(2.12,3.35,spread);
 const top=.716+.036*edge**2,hem=.049+.015*edge**2+.007*Math.cos(u*TAU*7+.5);
 const y=lerp(top,hem,v),p=sample(y,a),skirt=elsaCapeSkirtEnvelope(sample,y,a);
 const radialBody=Math.hypot(p[0],p[2])+.112;
 const radialSkirt=Math.hypot(skirt[0],skirt[2])+.071;
 // Blend the conservative skirt envelope in gradually where the skirt begins.
 const join=clamp((.51-y)/.09,0,1),j=join*join*(3-2*join);
 const target=Math.max(radialBody,lerp(radialBody,radialSkirt,j));
 const fullness=.035+.15*spread+.075*spread*edge**2;
 const folds=(.012+.044*spread)*Math.cos(u*TAU*6+.35*v)+.014*spread*Math.cos(u*TAU*9-.45*v);
 // Positive radial margin even in the troughs; the center train trails farther back.
 const r=target+fullness+folds,attach=clamp(v/.22,0,1),blend=attach*attach*(3-2*attach);
 const x=lerp(p[0]+.057*Math.sin(a),Math.sin(a)*r,blend);
 const z=lerp(p[2]+.057*Math.cos(a),Math.cos(a)*r-.115*spread*(1-.6*edge),blend);
 const motion=clamp(wind,0,1)*v*v;
 return [x,y+.21*motion,z-.40*motion];
}
function elsaCapeAtlasPixels(compact){
 const W=compact?256:512,H=compact?256:512,data=new Uint8Array(W*H*4);
 let seed=17029;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const u=x/(W-1),v=1-y/(H-1),edge=Math.min(u,1-u),hem=1-v;
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  const fibre=.5+.5*Math.sin(u*TAU*83+.13*Math.sin(v*TAU*2)),noise=seed/4294967296-.5;
  const fold=.5+.5*Math.cos(u*TAU*6+.35*v),shade=.94+.055*fold+.014*fibre+.015*noise;
  const i=(y*W+x)*4;
  data[i]=Math.round(lerp(133,175,v)*shade);data[i+1]=Math.round(lerp(206,227,v)*shade);data[i+2]=Math.round(lerp(245,255,v)*shade);
  const border=Math.min(edge,hem),trim=border<.006?1:border<.013?.65:0;
  const alpha=.29+.13*v+.055*fold+.035*fibre;
  if(trim){data[i]=Math.round(lerp(data[i],223,trim));data[i+1]=Math.round(lerp(data[i+1],240,trim));data[i+2]=Math.round(lerp(data[i+2],252,trim));}
  data[i+3]=Math.round(255*lerp(alpha,.76,trim));
  if(seed%1301===0&&v>.20){data[i]=211;data[i+1]=238;data[i+2]=255;data[i+3]=158;}
 }
 // Anti-aliased silver-blue stitches, baked onto a single transparent fabric atlas.
 function line(x0,y0,x1,y1,width,alpha){
  const ax=x0*W,ay=y0*H,bx=x1*W,by=y1*H,dx=bx-ax,dy=by-ay,len=dx*dx+dy*dy;
  const rad=width*W,loX=Math.max(0,Math.floor(Math.min(ax,bx)-rad-1)),hiX=Math.min(W-1,Math.ceil(Math.max(ax,bx)+rad+1)),loY=Math.max(0,Math.floor(Math.min(ay,by)-rad-1)),hiY=Math.min(H-1,Math.ceil(Math.max(ay,by)+rad+1));
  for(let y=loY;y<=hiY;y++)for(let x=loX;x<=hiX;x++){
   const t=len?clamp(((x+.5-ax)*dx+(y+.5-ay)*dy)/len,0,1):0,d=Math.hypot(x+.5-ax-t*dx,y+.5-ay-t*dy),coverage=clamp(rad+.55-d,0,1);
   if(!coverage)continue;const i=(y*W+x)*4,k=coverage*.90;
   data[i]=Math.round(lerp(data[i],228,k));data[i+1]=Math.round(lerp(data[i+1],246,k));data[i+2]=Math.round(lerp(data[i+2],255,k));
   data[i+3]=Math.max(data[i+3],Math.round(255*alpha*coverage));
  }
 }
 const flakes=[[.50,.23,.112],[.19,.19,.071],[.80,.17,.079],[.36,.10,.035],[.66,.10,.036],[.08,.32,.038],[.91,.33,.042],[.33,.46,.059],[.67,.49,.054],[.50,.66,.039],[.18,.65,.027],[.82,.63,.028],[.38,.83,.021],[.65,.86,.025]];
 for(const [x,y,r] of flakes){
  for(let i=0;i<6;i++){
   const a=i*TAU/6-Math.PI/2,dx=Math.cos(a),dy=Math.sin(a),w=r>.08?.0023:.0017;
   line(x,y,x+dx*r,y+dy*r,w,.91);
   for(const k of [-1,1])for(const f of [.58,.80]){
    const b=a+k*.72,xx=x+dx*r*f,yy=y+dy*r*f;
    line(xx,yy,xx-Math.cos(b)*r*.26,yy-Math.sin(b)*r*.26,w*.78,.87);
   }
  }
 }
 return {data,W,H,flakes:flakes.length};
}
function elsaCapeAtlas(T,compact){
 const {data,W,H}=elsaCapeAtlasPixels(compact),map=new T.DataTexture(data,W,H,T.RGBAFormat,T.UnsignedByteType);
 map.name='Elsa cape · sheer woven snowflake embroidery and silver edge';map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.ClampToEdgeWrapping;map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;map.anisotropy=compact?1:4;map.needsUpdate=true;return map;
}
function elsaClothPose(p,v,kind,target){
 // All targets have identical, zero displacement at the attachment seam.
 const w=v*v,r=Math.hypot(p[0],p[2])||1,nx=p[0]/r,nz=p[2]/r,cape=kind==='cape';
 if(target===0){
  const lift=cape?.21:.095,radial=cape?.025:.075,back=cape?.40:.035;
  return [p[0]+w*nx*radial,p[1]+w*lift,p[2]+w*(nz*radial-back)];
 }
 const sign=target===1?1:-1,side=cape?.145:.080,radial=cape?.055:.043;
 return [p[0]+w*(nx*radial+sign*nz*side),p[1]+w*(cape?.065:.045),p[2]+w*(nz*radial-sign*nx*side-(cape?.075:0))];
}
function elsaClothGeometry(T,rows,cols,point,kind){
 const g=surface(T,rows,cols,point);
 for(const key of ['position','normal'])g.morphAttributes[key]=[];
 for(let k=0;k<3;k++){
  const moved=surface(T,rows,cols,(u,v)=>elsaClothPose(point(u,v),v,kind,k));
  for(const key of ['position','normal']){
   const a=g.getAttribute(key),b=moved.getAttribute(key),delta=new Float32Array(a.array.length);
   for(let i=0;i<delta.length;i++)delta[i]=b.array[i]-a.array[i];
   g.morphAttributes[key].push(new T.Float32BufferAttribute(delta,3));
  }
  moved.dispose();
 }
 g.morphTargetsRelative=true;g.computeBoundingSphere();return g;
}
function elsaClothDrive(s,dt,speed,yaw,vy,dash,air,landing,calm){
 dt=clamp(Number.isFinite(dt)?dt:0,0,.04);speed=clamp(Number.isFinite(speed)?speed:0,0,1);
 yaw=Number.isFinite(yaw)?yaw:0;vy=Number.isFinite(vy)?vy:0;
 const turn=s.yaw===null||dt===0?0:clamp(Math.atan2(Math.sin(yaw-s.yaw),Math.cos(yaw-s.yaw))/Math.max(.008,dt)/5,-1,1);s.yaw=yaw;
 if(calm){speed=0;dash=air=landing=false;s.kick=0;}
 if(!calm&&((s.air&&!air)||(landing&&!s.landing)))s.kick=.62;
 s.air=!!air;s.landing=!!landing;s.kick*=Math.exp(-dt*6.5);
 const k=1-Math.exp(-dt*8);s.run+=(speed-s.run)*k;s.turn+=((calm?0:turn)-s.turn)*k;
 s.phase=(s.phase+dt*(3.2+7*s.run))%TAU;
 const lift=calm?0:clamp(.26*s.run+(dash?.44:0)+(air?clamp(.23+vy*.030,.07,.44):0)+s.kick+.095*s.run*Math.sin(s.phase*2),0,.94);
 const sway=calm?0:clamp(-.72*s.turn+.30*s.run*Math.sin(s.phase),-.85,.85);
 s.lift+=(lift-s.lift)*k;s.sway+=(sway-s.sway)*k;
 if(Math.abs(s.lift)<.0001)s.lift=0;if(Math.abs(s.sway)<.0001)s.sway=0;
 const a=clamp(s.lift,0,.94),b=clamp(s.sway,-.85,.85)*(1-a);
 const out=s.weights||(s.weights=[0,0,0]);out[0]=a;out[1]=Math.max(0,b);out[2]=Math.max(0,-b);return out;
}
function elsaClothCapsuleLimit(samples,weights,limbs){
 if(!limbs?.length||weights[0]+weights[1]+weights[2]<.0001)return 1;
 // Sampled motion guard: allow existing clearance, never introduce/worsen a sampled overlap.
 function safe(f){
  for(const p of samples){
   const x=p[0],y=p[1],z=p[2],dx=f*(p[3]*weights[0]+p[6]*weights[1]+p[9]*weights[2]),dy=f*(p[4]*weights[0]+p[7]*weights[1]+p[10]*weights[2]),dz=f*(p[5]*weights[0]+p[8]*weights[1]+p[11]*weights[2]);
   for(let i=0;i<limbs.length;i++){
    const arm=limbs[i],r=i<2?.18:.19,r2=r*r;
    for(let j=0;j<arm.length-1;j++){
     const a=arm[j],b=arm[j+1],base=elsaArmDist2(x,y,z,a,b);
     if(elsaArmDist2(x+dx,y+dy,z+dz,a,b)+1e-8<Math.min(r2,base))return false;
    }
   }
  }
  return true;
 }
 if(safe(1))return 1;let lo=0,hi=1;for(let i=0;i<5;i++){const m=(lo+hi)/2;if(safe(m))lo=m;else hi=m;}return lo;
}
const elsaClothStates=new WeakMap();
function elsaClothState(root){
 let s=elsaClothStates.get(root);if(s)return s;
 const meshes=root.children.filter(m=>m.userData.elsaClothMotion&&m.morphTargetInfluences),samples=[];
 for(const m of meshes){
  const p=m.geometry.getAttribute('position'),uv=m.geometry.getAttribute('uv'),d=m.geometry.morphAttributes.position;
  const cols=m.userData.elsaClothCols,rows=p.count/(cols+1)-1;
  // Evenly spaced rings and columns, always including both slit/cape edges and the hem.
  for(let i=0;;i=Math.min(rows,i+Math.max(1,Math.floor(rows/8)))){
   for(let j=0;;j=Math.min(cols,j+Math.max(1,Math.floor(cols/12)))){
    const k=Math.min(rows,i)*(cols+1)+Math.min(cols,j);if(1-uv.getY(k)>=.12){const q=[p.getX(k),p.getY(k),p.getZ(k)];for(const a of d)q.push(a.getX(k),a.getY(k),a.getZ(k));samples.push(q);}
    if(j===cols)break;
   }
   if(i===rows)break;
  }

 }
 s={meshes,samples,yaw:null,air:false,landing:false,kick:0,run:0,turn:0,phase:0,lift:0,sway:0,limit:1,weights:[0,0,0]};elsaClothStates.set(root,s);return s;
}
export function installElsaSparkle(material,cape=false){
 const time={value:0},motion={value:0};
 material.userData.elsaSparkle={time,motion};
 material.customProgramCacheKey=()=>cape?'elsa-sparkle-cape-v1':'elsa-sparkle-dress-v1';
 material.onBeforeCompile=shader=>{
  shader.uniforms.elsaTime=time;shader.uniforms.elsaMotion=motion;
  shader.fragmentShader=`uniform float elsaTime;
uniform float elsaMotion;
float elsaHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float elsaGlint(vec2 uv){
 vec2 grid=uv*vec2(${cape?'19.0,16.0':'24.0,13.0'});
 vec2 cell=floor(grid),f=fract(grid);
 float h=elsaHash(cell);
 vec2 pos=vec2(0.25+0.5*elsaHash(cell+vec2(5.1,2.8)),0.25+0.5*elsaHash(cell+vec2(8.7,1.2)));
 vec2 d=abs(f-pos);
 float phase=elsaTime*(0.8+0.65*h)+h*6.283185+${cape?'uv.y*2.6':'uv.x*1.2'};
 float pulse=pow(max(0.0,sin(phase)),10.0);
 float center=1.0-smoothstep(0.023,0.079,length(d));
 float rayX=(1.0-smoothstep(0.011,0.035,d.y))*(1.0-smoothstep(0.035,0.16,d.x));
 float rayY=(1.0-smoothstep(0.011,0.035,d.x))*(1.0-smoothstep(0.035,0.16,d.y));
 return max(center,0.52*max(rayX,rayY))*pulse*step(${cape?'0.45':'0.76'},h);
}
`+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>',`#ifdef USE_MAP
 float elsaSpark=elsaGlint(vMapUv);
 ${cape?'diffuseColor.a=max(diffuseColor.a,elsaSpark*0.88);':''}
#else
 float elsaSpark=0.0;
#endif
#include <alphatest_fragment>`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
totalEmissiveRadiance+=vec3(0.66,0.88,1.0)*elsaSpark*(${cape?'0.72+0.42*elsaMotion':'0.30+0.16*elsaMotion'});`);
 };
 return material;
}
export function installElsaSilverThread(material,compact=false){
 const time={value:0},motion={value:0};
 material.userData.elsaSparkle={time,motion};
 material.customProgramCacheKey=()=>compact?'elsa-silver-thread-mobile-v1':'elsa-silver-thread-pc-v1';
 material.onBeforeCompile=shader=>{
  shader.uniforms.elsaTime=time;shader.uniforms.elsaMotion=motion;
  shader.fragmentShader=`uniform float elsaTime;
uniform float elsaMotion;
float elsaThreadHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
`+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
float elsaThread=0.0;
float elsaThreadPulse=0.0;
#ifdef USE_MAP
 // Alpha of the opaque dress atlas is reserved exclusively for the embroidery mask.
 elsaThread=clamp(diffuseColor.a,0.0,1.0);
 diffuseColor.a=1.0;
 vec2 threadUV=vMapUv;
 float stitch=0.5+0.5*cos(6.283185*(threadUV.x*${compact?'85.0':'145.0'}+threadUV.y*${compact?'29.0':'47.0'}));
 float fine=mix(stitch,0.5,smoothstep(0.18,0.65,fwidth(threadUV.x*${compact?'85.0':'145.0'}+threadUV.y*${compact?'29.0':'47.0'})));
 diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*(0.88+0.18*fine),elsaThread);
 vec2 cell=floor(threadUV*vec2(36.0,17.0));
 float h=elsaThreadHash(cell);
 float wave=pow(max(0.0,cos(threadUV.x*30.0+threadUV.y*8.0-elsaTime*1.65)),8.0);
 float flash=pow(max(0.0,sin(elsaTime*(0.95+0.45*h)+h*6.283185)),14.0);
 elsaThreadPulse=elsaThread*(0.22*wave+0.78*flash*step(0.48,h));
#endif`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
roughnessFactor=mix(roughnessFactor,0.28,elsaThread);`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
metalnessFactor=mix(metalnessFactor,0.19,elsaThread);`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
totalEmissiveRadiance+=vec3(0.65,0.84,1.0)*(elsaThread*0.045+elsaThreadPulse*(0.54+0.23*elsaMotion));`);
 };
 return material;
}
export function stepElsaSparkle(root,dt,speed){
 if(!root?.visible)return;
 const seen=new Set();
 for(const child of root.children){
  const m=child.material,s=m?.userData?.elsaSparkle;
  if(!s||seen.has(m))continue;seen.add(m);
  const d=Math.max(0,Math.min(.04,Number.isFinite(dt)?dt:0)),v=Math.max(0,Math.min(1,Number.isFinite(speed)?speed:0));
  s.motion.value+=(v-s.motion.value)*(1-Math.exp(-d*5));
  s.time.value=(s.time.value+d*(1+.65*s.motion.value))%4096;
 }
}
export function stepElsaClothMotion(dress,cape,dt,speed,yaw,vy,dash,air,landing,calm,limbs,danceGain=1){
 stepElsaSparkle(dress,dt,calm?0:speed);stepElsaSparkle(cape,dt,calm?0:speed);
 // Drive both garments from the same state to avoid asynchronous layer or train motion.
 const active=dress?.visible?dress:cape?.visible?cape:null;
 for(const root of [dress,cape])if(root&&!root.visible){const s=elsaClothStates.get(root);if(s){for(const m of s.meshes)m.morphTargetInfluences.fill(0);elsaClothStates.delete(root);}}
 if(!active)return;
 const s=elsaClothState(active),weights=elsaClothDrive(s,dt,speed,yaw,vy,dash,air,landing,calm);
 if(danceGain!==1)for(let i=0;i<3;i++)weights[i]*=clamp(danceGain,0,1);
 let limit=1;
 for(const root of [dress,cape])if(root?.visible){const g=elsaClothState(root);limit=Math.min(limit,elsaClothCapsuleLimit(g.samples,weights,limbs));}
 s.limit=Math.min(limit,s.limit+clamp(Number.isFinite(dt)?dt:0,0,.04)*3.2);
 for(const root of [dress,cape])if(root?.visible){const g=elsaClothState(root);for(const m of g.meshes)for(let i=0;i<3;i++)m.morphTargetInfluences[i]=weights[i]*s.limit;}
}
// FIRESTARTER session boundary: reset existing state without discarding geometry
// or rebuilding the cached collision samples. Normal locomotion never calls this.
export function resetElsaDanceMotion(dress,cape,hair){
 for(const [root,states] of [[dress,elsaClothStates],[cape,elsaClothStates],[hair,elsaBraidMotionStates]]){
  if(!root)continue;const s=states.get(root);if(!s)continue;
  Object.assign(s,{yaw:null,air:false,landing:false,kick:0,run:0,turn:0,phase:0,lift:0,sway:0,limit:1});
  if(s.weights)s.weights.fill(0);
  for(const m of s.meshes)m.morphTargetInfluences.fill(0);
 }
}
export function createElsaItem(T,id,sample,compact=false,model=null){
 const root=new T.Group();root.name='Avatar · '+id;root.userData.elsa=true;
 const cols=compact?40:64,rows=compact?18:28;
 const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.55,metalness:.06,side:T.DoubleSide,...extra});
 if(id==='elsa-dress'){
  const corsetMap=elsaDressFabric(T,compact,'corset'),skirtMap=elsaDressFabric(T,compact,'skirt'),innerMap=elsaDressFabric(T,compact,'lining');
  const top=installElsaSilverThread(mat(0xffffff,{map:corsetMap,roughness:.57,metalness:.025}),compact);
  const skirt=installElsaSilverThread(mat(0xffffff,{map:skirtMap,roughness:.61,metalness:.018}),compact);
  const yoke=add(T,root,elsaCorsetGeometry(T,compact?10:16,cols,(u,v)=>elsaYokePoint(sample,u,v)),mat(0xb8e5fa,{roughness:.82,metalness:0}));yoke.name='Elsa dress · pale blue shoulder and illusion neckline';
  const bodice=add(T,root,elsaCorsetGeometry(T,rows,cols,(u,v)=>elsaDressPoint(sample,u,v,'bodice')),top);bodice.name='Elsa dress · straight fitted neckline';
  const lining=mat(0xffffff,{map:innerMap,roughness:.72,metalness:0});
  const inner=add(T,root,elsaClothGeometry(T,compact?16:24,cols,(u,v)=>elsaDressPoint(sample,u,v,'skirt-inner'),'skirt'),lining);inner.name='Elsa dress · closed opaque underskirt';inner.userData.elsaClothMotion=true;inner.userData.elsaClothCols=cols;
  const outer=add(T,root,elsaClothGeometry(T,compact?22:34,cols,(u,v)=>elsaDressPoint(sample,u,v,'skirt'),'skirt'),skirt);outer.name='Elsa dress · layered flowing outer skirt';outer.userData.elsaClothMotion=true;outer.userData.elsaClothCols=cols;
  const edge=mat(0xd3e9f3,{roughness:.30,metalness:.19,emissive:0x608da3,emissiveIntensity:.17});
  const neckline=add(T,root,elsaCorsetGeometry(T,5,cols,(u,v)=>elsaCorsetPoint(sample,u,.963+.037*v,.004)),edge);neckline.name='Elsa dress · narrow flat neckline trim';
  // Keep the satin smooth: no raised sequins or central jewel on the dress.
  elsaAddSleeves(T,root,model,compact);
 }else if(id==='elsa-cape'){
  const capeCols=compact?48:72,g=elsaClothGeometry(T,compact?24:36,capeCols,(u,v)=>elsaCapePoint(sample,u,v,0),'cape'),map=elsaCapeAtlas(T,compact);
  const mesh=add(T,root,g,installElsaSparkle(mat(0xffffff,{map,transparent:true,opacity:.98,depthWrite:false,roughness:.60,metalness:.015,forceSinglePass:true,emissive:0x000000}),true));
  mesh.name='Elsa cape · flowing sheer embroidered snowflake train';mesh.renderOrder=3;mesh.userData.elsaClothMotion=true;mesh.userData.elsaClothCols=capeCols;
 }else if(id==='elsa-hair'){
  const silk=elsaHairMaterial(T,compact),ice=mat(0xc9f4ff,{roughness:.34,metalness:.18});
  const crystal=mat(0xffffff,{vertexColors:true,roughness:.30,metalness:.12,emissive:0x000000});
  const base=add(T,root,elsaHairFlowGeometry(T,elsaHairBaseGeometry(T,sample,compact,elsaGatherScalp),compact),silk);base.name='Elsa hair · close fitted side and nape scalp';
  const bangs=add(T,root,elsaGatherLockGeometry(T,sample,compact,ELSA_FRONT_LOCKS),silk);bangs.name='Elsa hair · five independent raised front sections';
  const sweeps=add(T,root,elsaGatherLockGeometry(T,sample,compact,ELSA_GATHER_LOCKS),silk);sweeps.name='Elsa hair · eight converging rear sections';
  // Dense rounded plait: eight alternating crossings, from root to tie.
  for(let i=0;i<3;i++){const lock=add(T,root,elsaHairFlowGeometry(T,elsaBraidGeometry(T,sample,i,compact),compact,i),silk);lock.name='Elsa hair · plait lock '+(i+1);installElsaBraidMotion(T,lock);}
  const tieT=.91,tieP=elsaBraidAxis(sample,tieT);
  const tieGeo=new T.SphereGeometry(.085,10,7);tieGeo.scale(1,.45,1);tieGeo.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(...elsaBraidFrame(sample,tieT).tangent)));const tie=add(T,root,tieGeo,ice);tie.position.set(...tieP);tie.name='Elsa hair · moving braid tie';installElsaBraidMotion(T,tie,tieT);
  elsaCrystalCluster(T,root,sample,crystal);
 }else throw Error('Unknown Elsa item '+id);
 return root;
}
// Preserve the source paw's skin weights and floor contact. Only the lower
// rings are used, so shoes bend with all three leg bones rather than floating.
export function elsaShoePlan(positions,indices){
 const p=Array.from(positions),faces=[],cut=-.43*23/32;
 for(let i=0;i<indices.length;i+=3){const a=indices[i],b=indices[i+1],c=indices[i+2];if([a,b,c].every(j=>p[j*3+1]<=cut+1e-6))faces.push(a,b,c);}
 const used=new Set(faces),colors=new Float32Array(p.length),rings=[];
 for(const i of used){
  const k=i*3,x=p[k],y=p[k+1],z=p[k+2],t=clamp((cut-y)/(cut+.43),0,1);
  const q=clamp((-y/.43-.58)/.42,0,1),toe=.036*q*q*(3-2*q),dz=z-toe;
  // Expand around the actual paw center, not forward of it: the heel and
  // the closed bottom fan must cover the original skin on every side.
  const radial=Math.hypot(x,dz),thickness=.006+.006*Math.sin(Math.PI*t);
  const scale=radial>1e-7?1.08+thickness/radial:1;
  p[k]=x*scale;p[k+2]=toe+dz*scale;
  // The original sole pole was coplanar with bare skin. Keep the ankle cuff
  // in place and give the entire lower surface a tiny outward sole thickness.
  const bottom=clamp((t-.40)/.60,0,1);
  p[k+1]=y-.006*bottom*bottom*(3-2*bottom);
  const rim=t<.13,sole=t>.79,front=dz>.025&&Math.abs(x)<.045&&t>.20&&t<.63;
  rings.push({i,rim,sole,front,t});
 }
 return {positions:p,indices:faces,colors,rings};
}
export function createElsaShoes(T,model){
 const root=new T.Group();root.name='Avatar · elsa-shoes';root.userData.elsa=true;
 const pale=new T.Color(0xc9f5ff),blue=new T.Color(0x71c9e7),sole=new T.Color(0x3688b3),silver=new T.Color(0xe7fbff);
 for(const name of ['L leg skin','R leg skin']){
  const source=model.getObjectByName(name);
  if(!source?.isSkinnedMesh||!source.geometry.index)throw Error('Elsa shoes require articulated paws');
  const geometry=source.geometry.clone(),pos=geometry.getAttribute('position'),plan=elsaShoePlan(pos.array,geometry.index.array);
  if(!plan.indices.length)throw Error('Elsa shoe foot rings missing');
  pos.array.set(plan.positions);pos.needsUpdate=true;geometry.setIndex(plan.indices);
  for(const {i,rim,sole:isSole,front,t} of plan.rings){const c=rim||front?silver:isSole?sole:blue.clone().lerp(pale,.32+.32*(1-t));c.toArray(plan.colors,i*3);}
  geometry.setAttribute('color',new T.Float32BufferAttribute(plan.colors,3));geometry.computeVertexNormals();
  // Weld lighting normals along the duplicated circular seam (same positions/weights).
  const normal=geometry.getAttribute('normal'),used=new Set(plan.indices);
  if(pos.count===777)for(let ring=1;ring<32;ring++){const a=1+(ring-1)*25,b=a+24;if(!used.has(a)||!used.has(b))continue;const x=normal.getX(a)+normal.getX(b),y=normal.getY(a)+normal.getY(b),z=normal.getZ(a)+normal.getZ(b),n=Math.hypot(x,y,z)||1;normal.setXYZ(a,x/n,y/n,z/n);normal.setXYZ(b,x/n,y/n,z/n);}
  normal.needsUpdate=true;geometry.computeBoundingSphere();
  const material=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.31,metalness:.17,side:T.DoubleSide});
  const shoe=new T.SkinnedMesh(geometry,material);shoe.name='Elsa ice shoe '+name[0];shoe.position.copy(source.parent.position);shoe.quaternion.copy(source.parent.quaternion);shoe.scale.copy(source.parent.scale);
  shoe.bind(source.skeleton,source.bindMatrix);shoe.bindMode=source.bindMode;shoe.frustumCulled=false;shoe.castShadow=false;shoe.receiveShadow=false;root.add(shoe);
 }
 return root;
}
export function stepElsaMotion(root,dt,speed,dash,air,calm){
 if(!root?.visible)return;
 const target=calm?0:clamp(speed*.65+(dash?.35:0)+(air?.15:0),0,1),k=1-Math.exp(-Math.min(.04,Math.max(0,dt||0))*9);
 for(const m of root.children){if(m.userData.elsaMotion&&m.morphTargetInfluences)m.morphTargetInfluences[0]+=(target-m.morphTargetInfluences[0])*k;}
}
