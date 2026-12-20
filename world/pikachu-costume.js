// Shape-preserving Pikachu outfit. Original Usagi body, ear and limb geometry is never replaced,
// scaled, moved, or hidden. A fitted fabric surface is painted on its existing meshes.
// Only the lightning tail is a separate accessory; the original white tail is hidden while equipped.
const states=new WeakMap();
let useRestCoordinates=false;
export function enablePikachuRestCoordinates(){useRestCoordinates=true;}
const clamp=v=>Math.max(0,Math.min(1,v));
const smooth=v=>{v=clamp(v);return v*v*(3-2*v);};
const GOLD=0xffdb00;
const pikachuLight={value:0},pikachuFaceWidth={value:.745};
export function setPikachuFaceFit(refined=true){pikachuFaceWidth.value=refined?.745:.815;}
export function setPikachuLighting(ambient,key){
 const a=Number.isFinite(ambient)?ambient:2.1,k=Number.isFinite(key)?key:2.4;
 pikachuLight.value=clamp(((2.1-a)*.55+(2.4-k)*.45)/.96);
}
// Match the original rest-space shape exactly. Use the original face texture and shader for the
// open region, then paint fabric on the surrounding original surface. No duplicate body mesh.
function installCostumeShader(material,kind,source=null){
 const marker='#include <tonemapping_fragment>',vertexMarker='#include <begin_vertex>';
 const positioned=kind==='body'||kind==='ear'||kind==='tail';
 const restCoordinates=kind==='body'&&useRestCoordinates;
 const previous=source?.onBeforeCompile;
 const sourceKey=source?.customProgramCacheKey;
 material.onBeforeCompile=function(shader,renderer){
  if(source&&typeof previous==='function')previous.call(source,shader,renderer);
  if(!shader.fragmentShader.includes(marker)||positioned&&!shader.vertexShader.includes(vertexMarker))return;
  shader.uniforms.withPikaNight=pikachuLight;
  if(kind==='body')shader.uniforms.withPikaFaceWidth=pikachuFaceWidth;
  if(positioned){
   shader.vertexShader=(restCoordinates?'attribute vec3 withRestPosition;\n':'')+'varying vec3 vPikaRest;\n'+shader.vertexShader;
   shader.vertexShader=shader.vertexShader.replace(vertexMarker,vertexMarker+(restCoordinates?'\nvPikaRest = withRestPosition;\n':'\nvPikaRest = position;\n'));
  }
  shader.fragmentShader='uniform float withPikaNight;\n'+(positioned?'varying vec3 vPikaRest;\n':'')+
   (kind==='body'?`
   uniform float withPikaFaceWidth;
   float pikaOval(vec2 p, vec2 center, vec2 radius){
    float d=length((p-center)/radius);
    return 1.0-smoothstep(0.91,1.0,d);
   }
   `:'')+shader.fragmentShader;
  const common=`
   // Preserve the lighting variation but prevent cool night lights and ACES from turning gold olive.
   // This runs after tone mapping and before output color-space conversion; no extra render pass.
   float pikaKey = max(0.0,dot(normal,normalize(vec3(0.32,0.56,1.0))));
   float pikaLit = clamp(dot(gl_FragColor.rgb,vec3(0.2126,0.7152,0.0722)),0.0,1.0);
   float pikaRim = 1.0-clamp(dot(normal,normalize(vViewPosition)),0.0,1.0);
   float pikaShade = clamp(0.69+0.16*pikaLit+0.11*pikaKey+0.045*withPikaNight+0.025*pikaRim*pikaRim,0.69,1.0);
   vec3 pikaGold = vec3(1.0,0.72,0.002)*pikaShade;
   vec3 pikaInk = vec3(0.012,0.010,0.008);
  `;
  const body=`
   vec2 p = vPikaRest.xy;
   float front = smoothstep(0.015,0.10,vPikaRest.z);
   float back = 1.0-smoothstep(-0.10,-0.015,vPikaRest.z);
   // Front-view nearly circular aperture, measured in the original model XY plane.
   // 0.745 / 0.62 = 1.20 aspect ratio for refined Usagi, wider only for legacy face artwork.
   float aperture = length(vec2(p.x/withPikaFaceWidth,(p.y-1.33)/0.62));
   float originalFace = front*(1.0-smoothstep(0.985,1.015,aperture));
   float seam = front*(1.0-smoothstep(0.004,0.014,abs(aperture-1.020)));
   vec3 outfit = pikaGold*(1.0-0.025*seam);
   // Reference hood artwork, projected onto the original curved forehead.
   vec2 f = vec2(abs(p.x),p.y);
   float eye = pikaOval(f,vec2(0.245,2.000),vec2(0.078,0.040));
   outfit = mix(outfit,pikaInk,front*eye);
   float glint = pikaOval(p,vec2(-0.265,2.015),vec2(0.022,0.014))
       +pikaOval(p,vec2(0.225,2.015),vec2(0.022,0.014));
   outfit = mix(outfit,vec3(0.98),front*clamp(glint,0.0,1.0));
   float cheek = pikaOval(f,vec2(0.465,1.875),vec2(0.098,0.052));
   outfit = mix(outfit,vec3(0.82,0.025,0.016)*pikaShade,front*cheek);
   float nose = pikaOval(p,vec2(0.0,1.992),vec2(0.026,0.010));
   float m = abs(p.x);
   float smileY = 1.956 + 0.018*pow(abs(m-0.066)/0.066,2.0);
   float smile = (1.0-smoothstep(0.006,0.012,abs(p.y-smileY)))*(1.0-smoothstep(0.125,0.139,m));
   outfit = mix(outfit,pikaInk,front*max(nose,smile));
   // Two brown stripes follow the original back exactly, rather than hovering over a new shell.
   float stripe1 = pikaOval(p,vec2(0.0,0.71+0.035*p.x*p.x),vec2(0.44,0.060));
   float stripe2 = pikaOval(p,vec2(0.0,0.49+0.035*p.x*p.x),vec2(0.42,0.066));
   outfit = mix(outfit,vec3(0.24,0.065,0.018)*pikaShade,back*max(stripe1,stripe2));
   gl_FragColor.rgb = mix(outfit,gl_FragColor.rgb,originalFace);
  `;
  const ear=`
   float tip = smoothstep(0.765,0.805,vPikaRest.y);
   gl_FragColor.rgb = mix(pikaGold,pikaInk*(0.8+0.2*pikaKey),tip);
  `;
  const plain=kind==='tail'?`
   // Evaluate the brown/gold border per fragment, not as interpolated vertex colors.
   // A short angular notch matches the reference, with antialiasing only at the pixel edge.
   float notch = 1.0-abs(clamp((vPikaRest.y+0.20)/0.28,0.0,1.0)*2.0-1.0);
   float edge = vPikaRest.x-(0.31+0.075*notch);
   float aa = clamp(fwidth(edge)*0.5,0.0003,0.003);
   float goldMask = smoothstep(-aa,aa,edge);
   vec3 pikaBrown = vec3(0.25,0.070,0.018)*pikaShade;
   gl_FragColor.rgb = mix(pikaBrown,pikaGold,goldMask);
  `:'gl_FragColor.rgb = pikaGold;';
  shader.fragmentShader=shader.fragmentShader.replace(marker,marker+'\n{\n'+common+(kind==='body'?body:kind==='ear'?ear:plain)+'\n}\n');
 };
 material.customProgramCacheKey=()=> 'with-pikachu-original-shape-v5:'+kind+':'+(sourceKey?sourceKey.call(source):'');
 material.needsUpdate=true;return material;
}
function fabric(T,kind){
 return installCostumeShader(new T.MeshStandardMaterial({color:GOLD,roughness:.86,metalness:0,vertexColors:false}),kind);
}
function tailGeometry(T,compact){
 const pts=[[-.075,-.075],[.20,-.075],[.22,.16],[.46,.16],[.46,.38],[.76,.38],[.76,.68],[1.65,.50],[1.38,.12],[1.03,.20],[1.03,-.015],[.69,-.015],[.69,-.20],[.17,-.20]];
 const shape=new T.Shape(),r=.018;
 for(let i=0;i<pts.length;i++){
  const p=pts[i],prev=pts[(i+pts.length-1)%pts.length],next=pts[(i+1)%pts.length];
  const toward=v=>{const d=Math.hypot(v[0]-p[0],v[1]-p[1]),t=Math.min(.24,r/d);return [p[0]+(v[0]-p[0])*t,p[1]+(v[1]-p[1])*t];};
  const a=toward(prev),b=toward(next);if(i===0)shape.moveTo(...a);else shape.lineTo(...a);shape.quadraticCurveTo(...p,...b);
 }
 shape.closePath();
 const g=new T.ExtrudeGeometry(shape,{depth:.10,steps:1,bevelEnabled:true,bevelSize:.022,bevelThickness:.022,bevelSegments:compact?2:3,curveSegments:compact?3:5});g.translate(0,0,-.05);
 return g;
}
// Lightweight damped motion, no mesh rebuilds or per-frame allocations.
const motionStates=new WeakMap();
function motionState(suit){
 let m=motionStates.get(suit);if(!m){m={tail:suit.getObjectByName('Pikachu lightning tail'),yaw:null,phase:0,sway:0,lift:0};motionStates.set(suit,m);}return m;
}
export function stepPikachuMotion(suit,dt,speed,yaw,vertical,dash,spin,landing,calm=false){
 if(!suit?.visible)return;
 const m=motionState(suit);if(!m.tail)return;
 dt=Math.max(0,Math.min(.04,Number.isFinite(dt)?dt:0));
 const heading=Number.isFinite(yaw)?yaw:0;
 const turn=m.yaw===null||dt<=0?0:Math.atan2(Math.sin(heading-m.yaw),Math.cos(heading-m.yaw))/Math.max(dt,.008);
 m.yaw=heading;
 const run=calm?0:clamp(Number.isFinite(speed)?speed:0),v=Number.isFinite(vertical)?vertical:0;
 const k=1-Math.exp(-dt*10);
 const targetSway=calm?0:Math.max(-.12,Math.min(.12,-turn*.018))*(spin?.7:1);
 const targetLift=calm?0:Math.max(-.08,Math.min(.10,-v*.013+(dash?.035:0)-(landing?.055:0)));
 m.sway+=(targetSway-m.sway)*k;m.lift+=(targetLift-m.lift)*k;
 m.phase=(m.phase+dt*(3+6*run))%(Math.PI*2);
 const swing=Math.sin(m.phase)*(.012+.033*run),bounce=Math.cos(m.phase*2)*.022*run;
 // The positive Y angle bends the broad tip rearward, never into the torso.
 m.tail.rotation.set(-.13+m.lift+bounce,Math.max(.19,Math.min(.48,.33+m.sway+swing)),.12+m.lift*.45+swing*.55);
}
export function resetPikachuMotion(suit){
 if(!suit)return;const m=motionState(suit);m.yaw=null;m.phase=m.sway=m.lift=0;m.tail?.rotation.set(-.13,.33,.12);
}

// The accessory root contains the lightning tail only. The fitted hood, body, paws,
// ear tips and back artwork use the actual native meshes and skinning.
export function createPikachuSuit(T,sample,compact=false){
 const root=new T.Group();root.name='Pikachu · original Usagi shape';
 const tail=new T.Group();tail.name='Pikachu lightning tail';
 tail.position.set(.13,.56,sample(.56,Math.PI)[2]+.025);tail.rotation.set(-.13,.33,.12);root.add(tail);
 const m=new T.Mesh(tailGeometry(T,compact),fabric(T,'tail'));m.name='Reference broad lightning tail with brown root';
 m.castShadow=false;m.receiveShadow=false;tail.add(m);
 return root;
}
function getState(model){
 let state=states.get(model);if(state)return state;
 const body=model.getObjectByName('Sculpted seamless head and body');
 const parts=['L arm skin','R arm skin','L leg skin','R leg skin'].map(n=>model.getObjectByName(n)).filter(Boolean);
 const ears=['Ear L','Ear R'].map(n=>model.getObjectByName(n)).filter(Boolean);
 state={body,parts,ears,tail:model.getObjectByName('Tail'),active:false,tailActive:false,tailVisible:true,originals:null,bodyWear:null,source:null,limbWear:null,earWear:null};
 states.set(model,state);return state;
}
export function syncPikachuSuit(T,model,suit,on,tailOn=on){
 const state=getState(model);on=!!on;tailOn=!!(tailOn&&suit);
 // Tail visibility is independent of the clothing material state.
 if(state.tailActive!==tailOn){
  if(tailOn){state.tailVisible=state.tail?.visible;if(state.tail)state.tail.visible=false;}
  else{if(state.tail)state.tail.visible=state.tailVisible;resetPikachuMotion(suit);}
  state.tailActive=tailOn;
 }
 if(state.active!==on){
  if(on){
   // Capture current original materials, not geometry or transform data.
   state.originals={body:state.body?.material,parts:state.parts.map(p=>p.material),ears:state.ears.map(p=>p.material)};
   const source=state.originals.body;
   if(source&&state.source!==source){
    state.bodyWear?.dispose();state.source=source;
    state.bodyWear=installCostumeShader(source.clone(),'body',source);
   }
   if(!state.limbWear)state.limbWear=fabric(T,'limb');
   if(!state.earWear)state.earWear=fabric(T,'ear');
   if(state.body&&state.bodyWear)state.body.material=state.bodyWear;
   for(const p of state.parts)p.material=state.limbWear;
   for(const p of state.ears)p.material=state.earWear;
  }else{
   const o=state.originals;
   if(o){
    if(state.body)state.body.material=o.body;
    state.parts.forEach((p,i)=>p.material=o.parts[i]);
    state.ears.forEach((p,i)=>p.material=o.ears[i]);
   }
   state.originals=null;
  }
  state.active=on;
 }
 if(!on)return;
 const bodyGeometry=state.body?.geometry;
 if(useRestCoordinates&&bodyGeometry?.attributes.position&&!bodyGeometry.getAttribute('withRestPosition')){
  bodyGeometry.setAttribute('withRestPosition',bodyGeometry.attributes.position.clone());
 }
 // The source material continues to receive Usagi's blink/expression and appearance updates.
 const source=state.source,mat=state.bodyWear;
 if(source&&mat){
  const changed=!!mat.map!==!!source.map||!!mat.roughnessMap!==!!source.roughnessMap;
  mat.map=source.map;mat.roughnessMap=source.roughnessMap;mat.roughness=source.roughness;
  mat.color.copy(source.color);
  if(changed)mat.needsUpdate=true;
 }
}
