// Local avatar only. This mesh never participates in the sun's shadow map.
export function contactShadowProfile(height,scale=1){
 const air=Math.min(1,Math.max(0,height)/1.9);
 return {opacity:.28*(1-air)**1.65,width:(1.34+air*.74)*scale,depth:(1.08+air*.62)*scale};
}

export function avatarContactProfile(gap,{apprentice=false,hovering=false}={}){
 const air=TBound(gap/1.65);
 const softness=apprentice&&hovering?.13:0;
 return {opacity:(.32-softness*.32)*(1-air)**1.4,width:1.02+softness+air*.54,depth:.82+softness+air*.42};
}
function TBound(v){return Math.max(0,Math.min(1,v));}

export function createUsagiContactShadow(T,{scene,player,rig,contacts,heightAt}){
 const geo=new T.PlaneGeometry(1,1,8,8),position=geo.attributes.position,uv=geo.attributes.uv;
 position.setUsage(T.DynamicDrawUsage);
 const image=new Uint8Array(64*64*4);
 for(let y=0;y<64;y++)for(let x=0;x<64;x++){
  const r=Math.hypot((x+.5)/32-1,(y+.5)/32-1),i=(y*64+x)*4;
  image[i]=image[i+1]=image[i+2]=255;
  image[i+3]=Math.round(255*(1-Math.min(1,r))**1.65);
 }
 const map=new T.DataTexture(image,64,64);
 map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true;
 const mat=new T.MeshBasicMaterial({color:0x242329,map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
 const shadow=new T.Mesh(geo,mat);
 shadow.name='Local avatar ground contact';shadow.frustumCulled=false;shadow.visible=false;
 scene.add(shadow);
 const feet=contacts.map(()=>new T.Vector3()),casters=[];
 let enabled=false;
 return {
  update(active,avatar=null){
   const sunReplacement=active&&!avatar;
   const changed=sunReplacement!==enabled;enabled=sunReplacement;
   shadow.visible=false;
   if(!active)return changed;
   let x=0,z=0,groundGap=Infinity;
   if(avatar){x=player.position.x;z=player.position.z;groundGap=avatar.gap;}
   else for(let i=0;i<feet.length;i++){
    const f=contacts[i].children[0].getWorldPosition(feet[i]);
    x+=f.x;z+=f.z;groundGap=Math.min(groundGap,f.y-heightAt(f.x,f.z));
   }
   if(!avatar){x/=feet.length;z/=feet.length;}
   // The lower sole gives stable contact during alternating steps.
   const baseGap=Math.max(groundGap,player.position.y-heightAt(player.position.x,player.position.z));
   const profile=avatar?avatarContactProfile(baseGap,avatar):contactShadowProfile(baseGap,player.scale.x);
   mat.opacity=profile.opacity;
   if(!(mat.opacity>.002))return changed;
   for(let i=0;i<uv.count;i++){
    const px=x+(uv.getX(i)-.5)*profile.width,pz=z+(.5-uv.getY(i))*profile.depth;
    position.setXYZ(i,px,heightAt(px,pz)+.019,pz);
   }
   position.needsUpdate=true;
   shadow.visible=true;
   return changed;
  },
  suppressSunCasters(){
   if(!enabled)return;
   rig.traverse(o=>{if(o.isMesh&&o.castShadow){casters.push(o);o.castShadow=false;}});
  },
  restoreSunCasters(){
   for(const mesh of casters)mesh.castShadow=true;
   casters.length=0;
  }
 };
}
