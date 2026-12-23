// Shared PMX registration defaults: preserve the model's original materials
// and existing world lighting. No extra contact AO, form shading, tint,
// emissive dimming or highlight compression. Keep the cast floor shadow
// and allow the existing optional body shadow toggle independently.
const installed=new WeakMap();
export function installPmxShadowDefaults(mesh){
 const existing=installed.get(mesh);if(existing)return existing;
 mesh.castShadow=true;
 const shadows={apply(shadowEnabled=false){mesh.receiveShadow=!!shadowEnabled;}};
 shadows.apply(false);installed.set(mesh,shadows);return shadows;
}
