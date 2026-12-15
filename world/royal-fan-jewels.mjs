// Cabochon with opaque tinted pavilion + a clear transparent reflective crown.
// Does not require a transmission render target, environment map, or world pass.
export function addRoyalFanCabochon(T,{add,slot,gemColor,lightColor,jade=false}){
 const core=new T.MeshPhysicalMaterial({color:gemColor,roughness:.33,clearcoat:.28,metalness:.06,emissive:gemColor,emissiveIntensity:.15});
 core.onBeforeCompile=s=>{
  s.uniforms.cabochonTint={value:new T.Color(lightColor)};
  s.uniforms.cabochonJade={value:jade?1:0};
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vCabochon;').replace('#include <begin_vertex>','#include <begin_vertex>\nvCabochon=position / .0158;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vCabochon;\nuniform vec3 cabochonTint;\nuniform float cabochonJade;').replace('#include <opaque_fragment>',`
    vec2 cp=vCabochon.xy;
    float cr=length(cp);
    vec3 cv=normalize(vViewPosition);
    float az=atan(cp.y,cp.x);
    float cut=0.53+0.47*cos(az*12.0+cp.y*1.2);
    float cloud=0.52+0.22*cos(cp.x*9.4+cp.y*5.8+cos(cp.y*16.0)*.24)+0.13*sin(cp.y*9.8-cp.x*5.7);
    cut=mix(cut,cloud,cabochonJade*.94);
    float sl=pow(max(0.0,1.0-length(cp-vec2(-0.12,-0.28)+cv.xy*0.38)),4.0);
    float wall=pow(clamp(cr,0.0,1.0),3.0);
    float inclusion=sin(cp.y*22.0+cp.x*5.0+sin(cp.x*8.0)*0.42)*mix(1.0,.43,cabochonJade);
    outgoingLight=outgoingLight*(0.47+0.32*cut+0.15*inclusion)
      +cabochonTint*(0.14*wall*cut+0.73*sl+0.13*cut*pow(max(dot(normal,cv),0.0),3.0));
    #include <opaque_fragment>`);
 };
 core.customProgramCacheKey=()=> 'royal-cabochon-core-v1';
 const shell=new T.MeshPhysicalMaterial({color:gemColor,roughness:.095,metalness:.0,clearcoat:1,clearcoatRoughness:.065,transparent:true,opacity:.68,depthWrite:false});
 shell.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 vv=normalize(vViewPosition);
    float dd=max(dot(normal,vv),0.0);
    float spec=pow(max(dot(normal,normalize(vv+vec3(-0.31,0.57,0.18))),0.0),115.0);
    float softer=pow(max(dot(normal,normalize(vv+vec3(-0.25,0.47,0.10))),0.0),22.0);
    outgoingLight = outgoingLight*0.56 + vec3(1.0,0.94,0.81)*(spec*2.8 + softer*.20 + pow(1.0-dd,2.8)*.095);
    diffuseColor.a=clamp(.14+spec*.73+softer*.30+pow(1.0-dd,3.0)*.49,0.0,.97);
    #include <opaque_fragment>`);
 };
 shell.customProgramCacheKey=()=> 'royal-cabochon-shell-v1';
 const baseGeo=new T.SphereGeometry(.0158,20,12);
 const crownGeo=new T.SphereGeometry(.01615,24,14);
 for(const side of [-1,1]){
  const body=add(baseGeo,core);body.name='Tinted cabochon pavilion';body.position.z=side*(slot+.0017);body.scale.z=.51;
  const crown=add(crownGeo,shell);crown.name='Clear polished cabochon crown';crown.position.z=side*(slot+.0022);crown.scale.z=.64;
 }
}
