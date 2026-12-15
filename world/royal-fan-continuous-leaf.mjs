// An unbroken polar cloth leaf for the private A/B fan options. The crest
// between two ribs folds perpendicular to the rail spacing, like paper in a
// concertina. In the unrolled (arc length, depth) plane, every crease stays
// in its own rail-to-rail strip even when its visible width compresses.
export function createRoyalFanContinuousLeaf(T,{root,material,ribs=22,compact=false,spread,radius,innerRadius}){
 const columnsPerPleat=compact?4:6,rings=compact?8:10,columns=ribs*columnsPerPleat+1;
 const pitch=.0025,spreadAt=f=>spread*(.002+.998*f),bindingStart=radius*.94;
 const radialAt=j=>j<=rings-2?innerRadius+(bindingStart-innerRadius)*j/(rings-2):bindingStart+(radius-bindingStart)*(j-(rings-2))/2;
 const ribAngle=(f,i)=>(i/ribs-.5)*spreadAt(f),railDepth=i=>(i-ribs/2)*pitch;
 const vertexCount=columns*(rings+1),positions=new Float32Array(vertexCount*3),uv=new Float32Array(vertexCount*2),indices=[];
 for(let j=0;j<=rings;j++){
  const rad=radialAt(j);
  for(let i=0;i<columns;i++){
   const at=j*columns+i,a=(i/(columns-1)-.5)*spread;
   uv[at*2]=.5+Math.sin(a)*rad/(2*radius);
   uv[at*2+1]=Math.cos(a)*rad/radius;
   if(j<rings&&i<columns-1){const d=at+columns;indices.push(at,at+1,d,at+1,d+1,d);}
  }
 }
 const geometry=new T.BufferGeometry(),position=new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage);
 geometry.setAttribute('position',position);geometry.setAttribute('uv',new T.BufferAttribute(uv,2));geometry.setIndex(indices);
 const mesh=new T.Mesh(geometry,material);mesh.name='Continuous accordion silk leaf · shared seams';mesh.frustumCulled=false;root.add(mesh);
 let previous=-1;
 function setOpen(f){
  f=Math.max(0,Math.min(1,f));
  if(f===previous)return;previous=f;
  const unfolded=spread/ribs,folded=spreadAt(f)/ribs;
  const zone=Math.max(0,Math.min(1,(f-.36)/.64)),restCrease=zone*zone*(3-2*zone);
  for(let j=0;j<=rings;j++){
   const rad=radialAt(j),arc=folded*rad,length=Math.hypot(arc,pitch);
   // Limit the physically derived crest depth so the folded paper fits
   // under the lacquer guards; keep a shallow pleat in the open silk.
   const potential=Math.sqrt(Math.max(0,(unfolded*rad*.5)**2-(length*.5)**2));
   // The silk never irons flat. At full spread the shallow, asymmetric
   // residual crease catches light on one slope and falls into the next.
   // No extra shading strip or duplicated sheet is needed.
   // The thin gold binding keeps the outer lip under slightly more tension.
   const e=Math.max(0,Math.min(1,(rad-bindingStart)/(radius-bindingStart))),lip=e*e*(3-2*e);
   const localCrease=restCrease*(1-lip);
   const crest=Math.hypot((.0034+.0062*localCrease-.0016*restCrease*lip)*(rad/radius),Math.min(.019*rad/radius,potential*.86));
   const normalArc=-pitch/length,normalZ=arc/length;
   for(let i=0;i<columns;i++){
    const span=i/columnsPerPleat,k=Math.min(ribs-1,Math.floor(span)),t=span-k;
    const paper=1-Math.abs(2*t-1),slope=t<.64?t/.64:(1-t)/.36;
    const silk=slope*slope*(3-2*slope),w=paper+(silk-paper)*localCrease;
    const angle=ribAngle(f,span)+(crest*w*normalArc)/rad,z=railDepth(span)+crest*w*normalZ;
    position.setXYZ(j*columns+i,Math.sin(angle)*rad,Math.cos(angle)*rad,z);
   }
  }
  position.needsUpdate=true;geometry.computeVertexNormals();
 }
 setOpen(0);
 return {setOpen,ribAngle,railDepth,mesh,columns,columnsPerPleat,rings,radialAt};
}
