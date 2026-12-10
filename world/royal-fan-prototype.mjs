// WITH Royal Usagi — isolated prototype; no production registration.
// Native +Z front. Fan pose outputs are independent of robe and head items.
export const ROYAL_FAN_TIMING=Object.freeze({"wait":10,"raise":0.45,"open":0.35,"stroke":0.8,"count":4,"tap":0.35,"close":0.22,"lower":0.55,"spread":2.57610597594363});
export function sampleRoyalFan(t,c=ROYAL_FAN_TIMING){
 const sat=x=>Math.max(0,Math.min(1,x)), smooth=x=>{x=sat(x);return x*x*(3-2*x);};
 const start=c.raise+c.open, end=start+c.stroke*c.count, hit=end+c.tap, shut=hit+c.close, total=shut+c.lower;
 if(t<0||t>=total)return {phase:'rest',open:0,raise:0,wave:0,opposite:0,stroke:0,active:false};
 if(t<c.raise)return {phase:'raise',open:0,raise:smooth(t/c.raise),wave:0,opposite:0,stroke:0,active:true};
 if(t<start)return {phase:'open',open:smooth((t-c.raise)/c.open),raise:1,wave:0,opposite:0,stroke:0,active:true};
 if(t<end){const u=(t-start)/c.stroke,k=Math.floor(u);return {phase:'fan',open:1,raise:1,wave:Math.sin(Math.PI*(u-k))**2,opposite:0,stroke:k+1,active:true};}
 if(t<hit)return {phase:'tap',open:1,raise:1,wave:0,opposite:smooth((t-end)/c.tap),stroke:c.count,active:true};
 if(t<shut)return {phase:'close',open:1-smooth((t-hit)/c.close),raise:1,wave:0,opposite:1,stroke:c.count,active:true};
 const q=1-smooth((t-shut)/c.lower);return {phase:'lower',open:0,raise:q,wave:0,opposite:q,stroke:c.count,active:true};
}

export function createRoyalFanIdle(){return {waited:0,time:-1};}

export function stepRoyalFanIdle(state,dt,{equipped=false,stationary=false,blocked=false}={},c=ROYAL_FAN_TIMING){
 if(!equipped||!stationary||blocked){state.waited=0;state.time=-1;return sampleRoyalFan(-1,c);}
 dt=Number.isFinite(dt)?Math.max(0,Math.min(.1,dt)):0;
 if(state.time<0){state.waited+=dt;if(state.waited+1e-9<c.wait)return sampleRoyalFan(-1,c);state.time=Math.max(0,state.waited-c.wait);state.waited=0;}else state.time+=dt;
 const p=sampleRoyalFan(state.time,c);if(!p.active){state.time=-1;state.waited=0;}return p;
}

export function createRoyalFanMesh(T,{compact=false,texture=null}={}){
 const root=new T.Group();root.name='Royal four gentlemen fan (prototype)';
 const gold=new T.MeshStandardMaterial({color:0xd9ae50,metalness:.65,roughness:.32});
 const lacquer=new T.MeshStandardMaterial({color:0x221a1d,roughness:.4});
 const paper=new T.MeshStandardMaterial({color:texture?0xffffff:0x171419,map:texture,side:T.DoubleSide,roughness:.8});
 const n=compact?12:16,r=.39,inner=.105,panels=[],ribs=[],spread=ROYAL_FAN_TIMING.spread;
 const add=(g,m,p=root)=>{const o=new T.Mesh(g,m);p.add(o);return o;};
 const ribGeo=new T.BoxGeometry(.012,r,.012);
 for(let i=0;i<=n;i++){const pivot=new T.Group();root.add(pivot);const rib=add(ribGeo,i===0||i===n?gold:lacquer,pivot);rib.position.y=r/2;const strip=add(new T.BoxGeometry(.004,r*.92,.014),gold,pivot);strip.position.y=r*.51;ribs.push(pivot);}
 for(let i=0;i<n;i++){const g=new T.BufferGeometry();const pos=new Float32Array(12),uv=new Float32Array(8);
 const a=-spread/2+i*spread/n,b=a+spread/n;
 for(const [j,angle,rad] of [[0,a,inner],[1,a,r],[2,b,inner],[3,b,r]]){uv[2*j]=.5+Math.sin(angle)*rad/(2*r);uv[2*j+1]=Math.cos(angle)*rad/r;}
 g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setIndex([0,1,2,2,1,3]);const m=add(g,paper);m.frustumCulled=false;panels.push(m);}
 const folded=new T.Group();root.add(folded);const outer=add(new T.BoxGeometry(.062,r*.76,.045),gold,folded);outer.position.y=r*.59;const inset=add(new T.BoxGeometry(.046,r*.70,.048),lacquer,folded);inset.position.y=r*.59;const pin=add(new T.SphereGeometry(.024,12,8),gold);pin.scale.z=.55;
 const handle=add(new T.BoxGeometry(.036,.105,.035),lacquer);handle.position.y=.047;
 const tassel=add(new T.ConeGeometry(.022,.10,10),new T.MeshStandardMaterial({color:0x9d142a,roughness:.9}));tassel.position.y=-.072;tassel.rotation.z=Math.PI;
 function setOpen(f){f=Math.max(0,Math.min(1,f));folded.visible=f<.07;const angle=i=>((i/n)-.5)*spread*Math.max(.012,f);
 for(let i=0;i<=n;i++){ribs[i].rotation.z=-angle(i);ribs[i].position.z=(i-n/2)*.0015*(1-f);}
 for(let i=0;i<n;i++){const p=panels[i].geometry.attributes.position;for(const [j,k,rad] of [[0,i,inner],[1,i,r],[2,i+1,inner],[3,i+1,r]])p.setXYZ(j,Math.sin(angle(k))*rad,Math.cos(angle(k))*rad,(k-n/2)*.0015*(1-f)+(j%2?.001:0));p.needsUpdate=true;panels[i].geometry.computeVertexNormals();}
 }
 setOpen(0);return {root,setOpen};
}
