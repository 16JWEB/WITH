/** Premium interior light candidates. Visual model only: purchase/default lights are owned by the host. */
const meta=(data)=>Object.freeze({...data,anchors:Object.freeze(data.anchors)});
export const HOUSING_CEILING_LIGHT_ASSETS=Object.freeze({
 'amber-dome-pendant':meta({id:'amber-dome-pendant',label:'호박빛 펜던트',price:300,mount:'ceiling',width:.96,depth:.96,drop:.91,lightColor:0xffb067,lumenScale:32,distance:8.4,anchors:[0,-.82,0]}),
 'moon-white-flush':meta({id:'moon-white-flush',label:'달빛 원형등',price:500,mount:'ceiling',width:1.16,depth:1.16,drop:.23,lightColor:0xe5efff,lumenScale:37,distance:9.4,anchors:[0,-.22,0]}),
 'brass-starlight-chandelier':meta({id:'brass-starlight-chandelier',label:'별빛 샹들리에',price:1000,mount:'ceiling',width:1.22,depth:1.22,drop:.91,lightColor:0xffca81,lumenScale:29,distance:8.1,anchors:[0,-.78,0]}),
});
export function getHousingCeilingLight(id){return Object.hasOwn(HOUSING_CEILING_LIGHT_ASSETS,id)?HOUSING_CEILING_LIGHT_ASSETS[id]:null;}

export function buildHousingCeilingLight(T,id,{compact=false,preview=false,active=false}={}){
 const metadata=getHousingCeilingLight(id);if(!metadata)return null;
 const root=new T.Group();root.name=metadata.label;root.userData.housingCeilingLight=id;
 const segments=compact?20:40,resources=new Set();
 const own=x=>(resources.add(x),x);
 const material=(color,roughness,metalness=0,emissive=0,emissiveIntensity=0)=>own(new T.MeshStandardMaterial({color,roughness,metalness,emissive,emissiveIntensity}));
 const brass=material(0xad7542,.28,.72),dark=material(0x392d28,.41,.53),gilt=material(0xe0b06a,.34,.61);
 const bronze=material(0xc37945,.35,.49),opal=material(0xe9f1ff,.26,.04,0x7fa8e5,.30),amber=material(0xbc622a,.33,.11,0xe17d36,.29);
 const hot=material(0xffeed5,.37,.02,0xffaf5e,1.26),moon=material(0xf9fcff,.55,.02,0xd2ecff,.76);
 const cylinder=(a,b,h)=>own(new T.CylinderGeometry(a,b,h,segments));
 const sphere=(radius)=>own(new T.SphereGeometry(radius,segments,compact?10:18));
 const torus=(r,t)=>own(new T.TorusGeometry(r,t,compact?6:10,segments));
 const mesh=(g,m,x=0,y=0,z=0,sx=1,sy=1,sz=1)=>{
  const o=new T.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.receiveShadow=!preview;root.add(o);return o;
 };
 const ring=(r,t,m,y)=>{
  const o=mesh(torus(r,t),m,0,y);o.rotation.x=Math.PI/2;return o;
 };
 const sphereAt=(g,m,x,y,z,sx,sy,sz)=>mesh(g,m,x,y,z,sx,sy,sz);
 const lathe=(points,m,y)=>mesh(own(new T.LatheGeometry(points.map(([x,z])=>new T.Vector2(x,z)),segments)),m,0,y);
 const pipe=(a,b,r,m)=>{
  const start=new T.Vector3(...a),end=new T.Vector3(...b),v=end.clone().sub(start),o=mesh(cylinder(r,r,v.length()),m);
  o.position.copy(start).addScaledVector(v,.5);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());return o;
 };
 if(id==='amber-dome-pendant'){
  // Broad suspended bell, rolled brass lip, slightly inset opal underside.
  mesh(cylinder(.16,.175,.045),dark,0,-.0225);
  mesh(cylinder(.073,.054,.09),brass,0,-.069);
  mesh(cylinder(.014,.014,.39),dark,0,-.25);
  mesh(cylinder(.075,.113,.105),bronze,0,-.454);
  lathe([[.462,-.19],[.477,-.166],[.466,-.118],[.435,-.058],[.375,.012],[.293,.063],[.209,.096],[.119,.111],[.088,.116],[.084,.11],[.123,.09],[.208,.077],[.277,.047],[.352,-.008],[.413,-.068],[.444,-.136],[.449,-.183],[.462,-.19]],amber,-.638);
  ring(.46,.017,gilt,-.826);ring(.428,.010,dark,-.823);
  sphereAt(sphere(1),hot,0,-.804,0,.426,.052,.426);
  ring(.108,.010,gilt,-.548);
 }else if(id==='moon-white-flush'){
  // A broad moon disk with polished champagne and opal trim, close to the ceiling.
  mesh(cylinder(.48,.54,.055),dark,0,-.029);
  mesh(cylinder(.55,.57,.073),brass,0,-.071);
  mesh(cylinder(.567,.574,.026),gilt,0,-.110);
  mesh(cylinder(.559,.55,.068),opal,0,-.139);
  sphereAt(sphere(1),moon,0,-.153,0,.537,.060,.537);
  ring(.547,.012,opal,-.175);
  ring(.525,.007,gilt,-.184);
 }else{
  // Stagger sizes and heights; one emission source for the three visible bulbs.
  mesh(cylinder(.169,.187,.057),dark,0,-.0285);
  mesh(cylinder(.112,.090,.070),brass,0,-.071);
  pipe([0,-.09,0],[0,-.40,0],.024,dark);
  mesh(cylinder(.096,.077,.082),brass,0,-.406);
  ring(.084,.013,gilt,-.446);
  const bulb=sphere(1);
  for(let i=0;i<3;i++){
   const a=Math.PI*(.17+i*2/3),r=[.382,.343,.413][i],x=Math.cos(a)*r,z=Math.sin(a)*r,y=[-.619,-.557,-.682][i];
   pipe([0,-.387,0],[x*.67,-.39,z*.67],.019,brass);
   pipe([x*.67,-.39,z*.67],[x,-.462,z],.018,brass);
   pipe([x,-.453,z],[x,y+.045,z],.011,dark);
   mesh(cylinder(.068,.055,.092),brass,x,y+.029,z);
   const sparkle=sphereAt(bulb,hot,x,y-.086,z,.091,.093,.091);
   sparkle.name='Amber opal bulb';
   for(let j=0;j<4;j++){
    const t=a+j*Math.PI*.5,dx=Math.cos(t),dz=Math.sin(t);
    pipe([x+dx*.047,y+.024,z+dz*.047],[x+dx*.119,y-.063,z+dz*.119],.009,gilt);
    pipe([x+dx*.119,y-.063,z+dz*.119],[x+dx*.064,y-.163,z+dz*.064],.009,gilt);
   }
   const band=mesh(torus(.122,.008),brass,x,y-.063,z);band.rotation.x=Math.PI/2;
   sphereAt(bulb,gilt,x,y-.178,z,.029,.029,.029);
  }
 }
 let light=null,disposed=false;
 function setActive(enabled){
  if(disposed)return false;
  const next=enabled===true&&!preview;
  if(next&&!light){
   light=new T.PointLight(metadata.lightColor,metadata.lumenScale*(compact?.80:1),metadata.distance,2);
   light.name=metadata.label+' · indoor illumination';light.position.set(...metadata.anchors);
   light.castShadow=false;root.add(light);
  }else if(!next&&light){root.remove(light);light.dispose?.();light=null;}
  return next;
 }
 function dispose(){
  if(disposed)return;setActive(false);disposed=true;root.removeFromParent();root.clear();resources.forEach(x=>x.dispose());resources.clear();
 }
 setActive(active);
 return Object.freeze({root,metadata,setActive,dispose,get light(){return light;}});
}
