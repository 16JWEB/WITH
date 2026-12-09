// JUNI V3 stage 2E: original facial surface and lightweight styled hair.
// Static prototype; no existing character mesh, textures, or third-party assets.
// All dimensions in metres, +Z forward. Neck join at stage-1 body y=1.559 after group offset.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),gauss=(x,s)=>Math.exp(-((x/s)**2));
const profile=[
 [1.535,.041,.040,0],[1.555,.041,.041,.001],[1.572,.037,.043,.006],
 [1.583,.043,.049,.012],[1.598,.055,.059,.013],[1.617,.067,.064,.005],
 [1.637,.073,.070,-.001],[1.655,.077,.074,-.003],[1.677,.078,.077,-.007],
 [1.700,.076,.077,-.009],[1.726,.069,.069,-.011],[1.746,.049,.049,-.012],
 [1.758,.015,.020,-.013],[1.761,.002,.003,-.014]];
function sample(y){
 y=clamp(y,profile[0][0],profile.at(-1)[0]);
 let i=0;while(i<profile.length-2&&profile[i+1][0]<y)i++;
 const a=profile[i],b=profile[i+1],t=(y-a[0])/(b[0]-a[0]);
 // Shape-preserving cubic interpolation removes ring-to-ring kinks in the jaw and skull.
 const slope=(k,j)=>{if(k===0||k===profile.length-1)return 0;const u=profile[k-1],v=profile[k],w=profile[k+1],d0=(v[j]-u[j])/(v[0]-u[0]),d1=(w[j]-v[j])/(w[0]-v[0]);return d0*d1<=0?0:2*d0*d1/(d0+d1);};
 const h=b[0]-a[0],t2=t*t,t3=t2*t;
 return [1,2,3].map(j=>(2*t3-3*t2+1)*a[j]+(t3-2*t2+t)*h*slope(i,j)+(-2*t3+3*t2)*b[j]+(t3-t2)*h*slope(i+1,j));
}
function facialRelief(x,y){
 const a=Math.abs(x);
 return .010*gauss(a-.047,.022)*gauss(y-1.638,.017)
 -.0045*gauss(a-.033,.019)*gauss(y-1.657,.009)
 +.005*gauss(a-.034,.025)*gauss(y-1.674,.009)
 +.013*gauss(x,.0085)*gauss(y-1.650,.021)
 +.017*gauss(x,.009)*gauss(y-1.630,.009)
 +.0055*gauss(a-.010,.005)*gauss(y-1.622,.005)
 -.0025*gauss(a-.008,.0038)*gauss(y-1.617,.0035)
 -.003*gauss(x,.019)*gauss(y-1.611,.005)
 +.004*gauss(x,.027)*gauss(y-1.604,.010)
 +.004*gauss(x,.022)*gauss(y-1.585,.009);
}
function front(x,y){
 const [rx,rz,cz]=sample(y);
 const cos=Math.sqrt(Math.max(0,1-(x/rx)**2));
 const facialPlane=cos+.12*cos*(1-cos)*gauss(y-1.648,.047);
 return cz+rz*facialPlane+facialRelief(x,y)*cos**2;
}
function indexed(T,p,ix,colors){
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));
 if(colors)g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 g.setIndex(ix);g.computeVertexNormals();g.computeBoundingSphere();return g;
}
export function createJuniV3Head(T){
 const group=new T.Group(),p=[],ix=[],col=[],N=64,M=65;
 const base=new T.Color(0xd2a68e),cheek=new T.Color(0xc88b80),shade=new T.Color(0xc29a88),nostril=new T.Color(0x80574e);
 for(let j=0;j<M;j++){
  const y=1.535+(1.761-1.535)*j/(M-1),[rx,rz,cz]=sample(y);
  for(let i=0;i<N;i++){
   const a=2*Math.PI*i/N,x=rx*Math.sin(a),f=Math.cos(a),z=f>=0?front(x,y):cz+rz*f;p.push(x,y,z);
   const c=base.clone().lerp(cheek,.26*Math.max(0,f)*gauss(Math.abs(x)-.047,.019)*gauss(y-1.638,.015))
    .lerp(shade,.09*Math.max(0,f)*gauss(Math.abs(x)-.033,.020)*gauss(y-1.656,.012))
    .lerp(nostril,.33*Math.max(0,f)*gauss(Math.abs(x)-.008,.0035)*gauss(y-1.617,.003));col.push(c.r,c.g,c.b);
  }
 }
 for(let j=0;j<M-1;j++)for(let i=0;i<N;i++){const a=j*N+i,b=j*N+(i+1)%N,c=b+N,d=a+N;ix.push(a,b,c,a,c,d);}
 for(const [ring,reverse] of [[0,true],[M-1,false]]){const k=p.length/3;p.push(0,ring===0?1.535:1.761,sample(ring===0?1.535:1.761)[2]);col.push(base.r,base.g,base.b);for(let i=0;i<N;i++){const a=ring*N+i,b=ring*N+(i+1)%N;ix.push(k,reverse?b:a,reverse?a:b);}}
 const skin=new T.MeshStandardMaterial({vertexColors:true,roughness:.73,side:T.FrontSide});
 const head=new T.Mesh(indexed(T,p,ix,col),skin);head.name='juni-v3-face';group.add(head);
 const mat=(c,r=.8)=>new T.MeshStandardMaterial({color:c,roughness:r});
 const white=mat(0xf4e9df,.36),iris=mat(0x50382a,.46),pupil=mat(0x1c1413,.28),lash=mat(0x392820),brow=mat(0x4a352c),lip=mat(0xb46f69,.67),lipLine=mat(0x75413e),ear=mat(0xcb9b85),innerEar=mat(0xb78375);
 function mesh(g,m,name){const v=new T.Mesh(g,m);v.name=name;group.add(v);return v;}
 function oval(name,x,y,z,rx,ry,rz,m){const v=mesh(new T.SphereGeometry(1,20,12),m,name);v.position.set(x,y,z);v.scale.set(rx,ry,rz);return v;}
 function line(name,points,r,m){const curve=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)));return mesh(new T.TubeGeometry(curve,Math.max(8,points.length*3),r,5,false),m,name);}
 for(const s of [-1,1]){
  // Curved, colour-integrated iris and pupil: no floating eyeball disks.
  const x0=s*.033,y0=1.657,ep=[],ei=[],ec=[],upper=[],lower=[],K=40,R=20;
  const sclera=new T.Color(0xe8ded4),limbus=new T.Color(0x342821),irisMid=new T.Color(0x694a36),pupilCol=new T.Color(0x171211);
  for(let i=0;i<=K;i++){
   const t=-1+2*i/K,x=x0+s*.0165*t,y=y0+.0019*t,w=Math.sin(Math.PI*i/K)**.85;
   for(let j=0;j<=R;j++){
    const v=j/R,yy=y+(-.0044+.0097*v)*w;
    const z=front(x,yy)+.0011+.0020*w*(1-.55*(2*v-1)**2);
    ep.push(x,yy,z);
    const dx=(x-x0)/.0062,dy=(yy-y0)/.0055,r=Math.hypot(dx,dy),a=Math.atan2(dy,dx);
    let color=sclera.clone().lerp(new T.Color(0xc3a596),.23*Math.abs(2*v-1)**3);
    if(r<1.04){color=irisMid.clone().lerp(limbus,clamp((r-.73)/.28,0,1));color.multiplyScalar(1+.12*Math.sin(a*23+r*9)*Math.sin(r*Math.PI));if(r<.44)color.lerp(pupilCol,clamp((.48-r)/.10,0,1));}
    const glint=gauss(dx+.27,.11)*gauss(dy-.34,.15);color.lerp(new T.Color(0xffffff),.72*glint);ec.push(color.r,color.g,color.b);
    if(i<K&&j<R){const a=i*(R+1)+j,b=a+R+1;ei.push(a,b,b+1,a,b+1,a+1);}
   }
   upper.push([x,y+.0053*w,front(x,y+.0053*w)+.0016+.0009*w]);lower.push([x,y-.0044*w,front(x,y-.0044*w)+.0015+.0007*w]);
  }
  const eyeMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.46,side:T.DoubleSide});mesh(indexed(T,ep,ei,ec),eyeMat,'eye-opening');
  line('upper-lid',upper,.00055,lash);line('lower-lid',lower,.00045,ear);
  const bp=[];for(let i=0;i<=8;i++){const t=-1+2*i/8,x=x0+s*.018*t,y=1.677+.0035*(1-t*t)+.0018*t;bp.push([x,y,front(x,y)+.0015]);}
  line('brow',bp,.00125,brow);
  const e=oval('ear',s*.075,1.632,-.008,.008,.019,.011,ear);e.rotation.z=-s*.13;
  oval('ear-concha',s*.080,1.632,.001,.0025,.010,.005,innerEar);
 }
 const lp=[],li=[],seam=[];
 for(let i=0;i<=32;i++){
  const t=-1+2*i/32,x=.022*t,w=Math.sin(Math.PI*i/32),mid=1.604+.0010*Math.abs(t),u=(.0028+.0015*gauss(Math.abs(t)-.30,.24))*w,l=.0045*w;
  for(const y of [mid-l,mid,mid+u])lp.push(x,y,front(x,y)+.0012+.0015*w);
  seam.push([x,mid,front(x,mid)+.0028]);if(i<32){const a=i*3;li.push(a,a+3,a+4,a,a+4,a+1,a+1,a+4,a+5,a+1,a+5,a+2);}
 }
 lip.side=T.DoubleSide;mesh(indexed(T,lp,li),lip,'lip-surface');line('lip-seam',seam,.00035,lipLine);
 // Continuous cap with a variable hairline; curved broad locks avoid strand-heavy geometry.
 const hp=[],hi=[],hc=[],hn=96,hr=26,hairMat=mat(0x362923,.72),hairBase=new T.Color(0x362923),hairLight=new T.Color(0x654c38);
 for(let j=0;j<=hr;j++)for(let i=0;i<hn;i++){
  const a=i*2*Math.PI/hn,f=Math.cos(a),edge=1.627+.079*Math.max(0,f)+.019*(1-Math.abs(f))+.002*Math.sin(a*3)*Math.max(0,f);
  const y=1.763-(1.763-edge)*j/hr,[rx,rz,cz]=sample(Math.min(y,1.759)),scale=1+.065*Math.sin(Math.PI*j/(2*hr))+.009*Math.sin(a*12+j*.18)*Math.sin(Math.PI*j/hr);
  const taper=.35+.65*Math.sin(Math.PI*j/hr/2);hp.push((rx*scale+.003*taper)*Math.sin(a),y,cz+(rz*scale+.004*taper)*Math.cos(a));
  const streak=.09+.16*(.5+.5*Math.sin(a*28+j*.35))+.07*(.5+.5*Math.sin(a*47-j*.19));const hcol=hairBase.clone().lerp(hairLight,streak);hc.push(hcol.r,hcol.g,hcol.b);
  if(j<hr){const k=j*hn+i,b=j*hn+(i+1)%hn;hi.push(k,k+hn,b+hn,k,b+hn,b);}
 }
 hairMat.side=T.DoubleSide;const capMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.72,side:T.DoubleSide});mesh(indexed(T,hp,hi,hc),capMaterial,'hair-cap');
 function lock(name,points,widths,depth,m){
  const curve=new T.CatmullRomCurve3(points.map(a=>new T.Vector3(...a))),frames=curve.computeFrenetFrames(22,false),pp=[],ii=[];
  for(let j=0;j<=22;j++){const t=j/22,c=curve.getPointAt(t),u=t*(widths.length-1),k=Math.min(widths.length-2,Math.floor(u)),r=T.MathUtils.lerp(widths[k],widths[k+1],u-k);for(let i=0;i<10;i++){const a=i*Math.PI/5,v=c.clone().addScaledVector(frames.normals[j],r*Math.cos(a)).addScaledVector(frames.binormals[j],r*depth*Math.sin(a));pp.push(v.x,v.y,v.z);if(j<22){const a0=j*10+i,b=j*10+(i+1)%10;ii.push(a0,b,b+10,a0,b+10,a0+10);}}}
  const material=m.clone();material.side=T.DoubleSide;return mesh(indexed(T,pp,ii),material,name);
 }
 const highlight=mat(0x48352a,.78);
 for(const s of [-1,1])for(let j=0;j<4;j++)lock('swept-fringe',[[s*(.008+j*.009),1.752,.016],[s*(.014+j*.012),1.725,.054],[s*(.026+j*.011),1.702,.067],[s*(.040+j*.009),1.668-.008*j,.052]],[.009,.009,.0055,.0007],.24,j%2?hairMat:highlight);
 oval('pony-tie',0,1.716,-.079,.030,.025,.021,lash);
 lock('ponytail-main',[[0,1.722,-.085],[0,1.714,-.122],[.014,1.644,-.146],[.026,1.555,-.155],[.019,1.473,-.155]],[.025,.030,.027,.015,.002],.67,hairMat);
 for(let j=0;j<3;j++)lock('ponytail-layer',[[(-1+j)*.014,1.713,-.105],[(-1+j)*.017,1.658,-.160],[.012+j*.009,1.562,-.171],[.025+j*.005,1.487,-.158]],[.011,.014,.011,.0015],.5,j===1?highlight:hairMat);
 group.position.y=.009;
 group.userData.stage='2E static face and hair prototype; neck join shifted +9 mm';
 return group;
}
