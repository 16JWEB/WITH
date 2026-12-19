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

export function floorContactMode({visible=true,rigVisible,selected,rockActive,towerMode,rideState}){
 if(!visible||rockActive||towerMode!=='ground'||rideState)return null;
 if(selected)return selected==='apprentice'?'apprentice':'humanoid';
 return rigVisible?'usagi':null;
}

// Fade geometry across unsupported samples/large surface steps instead of
// draping the shadow diagonally over a platform edge or submitting NaNs.
export function projectContactSample(y,baseY){
 if(!Number.isFinite(y))return {y:baseY,alpha:0};
 const d=Math.abs(y-baseY),u=TBound((d-.16)/.24),alpha=1-u*u*(3-2*u);
 return {y:alpha>0?y:baseY,alpha};
}

export function createUsagiContactShadow(T,{scene,player,rig,contacts,heightAt,projectDanceReceiver}){
 const geo=new T.PlaneGeometry(1,1,8,8),position=geo.attributes.position,uv=geo.attributes.uv;
 position.setUsage(T.DynamicDrawUsage);
 const colors=new T.Float32BufferAttribute(new Float32Array(uv.count*4).fill(1),4);
 colors.setUsage(T.DynamicDrawUsage);geo.setAttribute('color',colors);
 const image=new Uint8Array(64*64*4);
 for(let y=0;y<64;y++)for(let x=0;x<64;x++){
  const r=Math.hypot((x+.5)/32-1,(y+.5)/32-1),i=(y*64+x)*4;
  image[i]=image[i+1]=image[i+2]=255;
  image[i+3]=Math.round(255*(1-Math.min(1,r))**1.65);
 }
 const map=new T.DataTexture(image,64,64);
 map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true;
 const mat=new T.MeshBasicMaterial({color:0x242329,map,transparent:true,vertexColors:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
 const shadow=new T.Mesh(geo,mat);
 shadow.name='Local avatar ground contact';shadow.frustumCulled=false;shadow.visible=false;
 scene.add(shadow);
 const feet=contacts.map(()=>new T.Vector3()),casters=[];
 let enabled=false,last=null;
 return {
  update(active,avatar=null,receiver=null,dancePose=null){
   const sunReplacement=active&&!avatar;
   const changed=sunReplacement!==enabled;enabled=sunReplacement;
   shadow.visible=false;
   if(!active){last=null;return changed;}
   const {x:anchorX,y:playerY,z:anchorZ}=player.position;
   if(![anchorX,playerY,anchorZ].every(Number.isFinite))return changed;
   const floorAt=(x,z)=>receiver?.contains(x,z)?Math.max(receiver.y,heightAt(x,z)):heightAt(x,z);
   const dance=dancePose?projectDanceReceiver?.(dancePose,floorAt):null;
   const anchorFloor=dance?.floor??floorAt(anchorX,anchorZ);
   if(!Number.isFinite(anchorFloor))return changed;
   let x=dance?.x??anchorX,z=dance?.z??anchorZ;
   let groundGap=dance?.gap??(Number.isFinite(avatar?.jump)?playerY+avatar.jump-anchorFloor:avatar?.gap??0);
   if(!dance&&!avatar&&feet.length){
    let sumX=0,sumZ=0,minGap=Infinity,valid=0;
    for(let i=0;i<feet.length;i++){
     const f=contacts[i].children[0].getWorldPosition(feet[i]);
     if(![f.x,f.y,f.z].every(Number.isFinite))continue;
     const floor=floorAt(f.x,f.z);
     if(!Number.isFinite(floor)||Math.abs(floor-anchorFloor)>.33)continue;
     sumX+=f.x;sumZ+=f.z;minGap=Math.min(minGap,f.y-floor);valid++;
    }
    if(valid){
     const dx=sumX/valid-x,dz=sumZ/valid-z;
     const weight=Math.min(.65,.24/(Math.hypot(dx,dz)||1));
     x+=dx*weight;z+=dz*weight;groundGap=minGap;
    }
   }
   const baseGap=Math.max(Number.isFinite(groundGap)?groundGap:0,dance?.gap!=null?0:playerY-anchorFloor);
   const profile=avatar?avatarContactProfile(baseGap,avatar):contactShadowProfile(baseGap,player.scale.x);
   mat.opacity=profile.opacity;
   if(!(mat.opacity>.002&&Number.isFinite(profile.width)&&Number.isFinite(profile.depth)))return changed;
   // Never carry stale interpolation across teleports: each changed footprint
   // is resampled immediately from its new point on the map.
   const current=[x,z,anchorFloor,profile.width,profile.depth,receiver?1:0];
   if(!last||current.some((v,i)=>Math.abs(v-last[i])>.001)){
    let valid=false;
    for(let i=0;i<uv.count;i++){
     const px=x+(uv.getX(i)-.5)*profile.width,pz=z+(.5-uv.getY(i))*profile.depth;
     const sample=projectContactSample(floorAt(px,pz),anchorFloor);
     position.setXYZ(i,px,sample.y+.019,pz);
     colors.setW(i,sample.alpha);valid||=sample.alpha>0;
    }
    position.needsUpdate=colors.needsUpdate=true;
    last=valid?current:null;
   }
   shadow.visible=last!==null;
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
