// Stage 6: image-only snowflakes and two hem stripes. No geometry changes.
export function scarfDesignUV(positions,section){
 const count=positions.length/3,rows=count/section,uv=new Float32Array(count*2);
 for(let i=0;i<rows;i++){
  const first=i<(rows-1)*.08,last=i>(rows-1)*.92,start=i*section;
  const a=positions[(start+section/4)*3],b=positions[(start+3*section/4)*3],cx=(a+b)*.5;
  for(let j=0;j<section;j++){
   const n=start+j,x=positions[n*3],y=positions[n*3+1];
   uv[n*2]=.5+(x-cx)/.232;
   uv[n*2+1]=first?(y-.245)/.265:last?(y-.280)/.255:2;
  }
 }
 return uv;
}
export function scarfDesignPixels(size){
 const pixels=new Uint8Array(size*size*4),segments=[],cx=.5,cy=.60;
 const line=(x,y,X,Y,r)=>segments.push([x,y,X,Y,r]);
 // Physically round snowflake on the roughly .232 x .26 hem projection.
 for(let k=0;k<6;k++){
  const a=k*Math.PI/3+Math.PI/2,dx=Math.cos(a),dy=Math.sin(a)*.89;
  line(cx,cy,cx+.285*dx,cy+.285*dy,.012);
  for(const t of [.155,.222])for(const side of [-1,1]){
   const b=a+side*Math.PI/3;
   line(cx+t*dx,cy+t*dy,cx+t*dx+.068*Math.cos(b),cy+t*dy+.068*.89*Math.sin(b),.010);
  }
 }
 line(.10,.15,.90,.15,.028);line(.10,.265,.90,.265,.028);
 const clamp=x=>Math.max(0,Math.min(1,x));
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=(x+.5)/size,v=(y+.5)/size;let coverage=0;
  for(const [a,b,c,d,r] of segments){
   const dx=c-a,dy=(d-b)/.89,px=u-a,py=(v-b)/.89,t=clamp((px*dx+py*dy)/(dx*dx+dy*dy));
   const dist=Math.hypot(px-dx*t,py-dy*t);
   coverage=Math.max(coverage,clamp((r-dist)*size+.5));
  }
  const i=(y*size+x)*4;pixels[i]=pixels[i+1]=pixels[i+2]=255;pixels[i+3]=Math.round(coverage*255);
 }
 return pixels;
}
export function buildDesignScarf(T,bodySurface,compact,buildBalanced){
 const group=buildBalanced(T,bodySurface,compact),mesh=group.children[0],g=mesh.geometry,material=mesh.material;
 const size=compact?128:256,tex=new T.DataTexture(scarfDesignPixels(size),size,size,T.RGBAFormat);
 tex.colorSpace=T.NoColorSpace;tex.wrapS=tex.wrapT=T.ClampToEdgeWrapping;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;
 g.setAttribute('scarfDesignUv',new T.Float32BufferAttribute(scarfDesignUV(g.getAttribute('position').array,compact?24:32),2));
 material.onBeforeCompile=shader=>{
  shader.uniforms.scarfDesignMap={value:tex};
  shader.vertexShader='attribute vec2 scarfDesignUv;\nvarying vec2 vScarfDesignUv;\n'+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nvScarfDesignUv = scarfDesignUv;');
  shader.fragmentShader='uniform sampler2D scarfDesignMap;\nvarying vec2 vScarfDesignUv;\n'+shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\nfloat scarfDesignAlpha = texture2D(scarfDesignMap, clamp(vScarfDesignUv, 0.0, 1.0)).a;\nfloat scarfYarnLight = 0.85 + 0.15 * clamp(diffuseColor.r * 2.0, 0.0, 1.0);\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.90, 0.85) * scarfYarnLight, scarfDesignAlpha);');
 };
 material.customProgramCacheKey=()=> 'with-scarf-design-six-v1';material.needsUpdate=true;
 mesh.name='Stage 6 — snowflake knit image';group.name='Avatar · snowflake design test';return group;
}
