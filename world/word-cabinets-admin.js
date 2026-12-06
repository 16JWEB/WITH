// Administrator word cabinets; WORD CATCH is playable, the other two remain previews.
export const WORD_CABINETS=Object.freeze([
 Object.freeze({id:'word-matching',title:'WORD MATCHING',subtitle:'Match the words',color:0x367c6c,accent:'#82e3c4',z:-5.5}),
 Object.freeze({id:'word-alchemist',title:'WORD ALCHEMIST',subtitle:'Sentence alchemy',color:0x285f55,accent:'#efb0ff',z:0}),
 Object.freeze({id:'word-catch',title:'WORD CATCH',subtitle:'Catch words with magic',color:0x426c9e,accent:'#a6d8ff',z:5.5})
]);
const X=10.78,WIDTH=2.76,HEIGHT=3.70,FRONT=1.10,BACK=.77;
export function wordCabinetBounds(c){return {min:[X-FRONT,0,c.z-WIDTH/2],max:[X+BACK,HEIGHT,c.z+WIDTH/2]};}
export function buildWordCabinets(T,{compact=false,publicRelease=false}={}){
 const cabinetResults=[];const root=new T.Group();root.name=publicRelease?'Released word game cabinets':'Admin word game cabinet previews';
 const obstacles=[],bounds=[];let catchArcade=null;
 const material=(color,roughness=.73)=>new T.MeshStandardMaterial({color,roughness});
 const oak=material(0xb8793d),honey=material(0xd9a361),dark=material(0x69412b),cream=material(0xffdf9e),key=material(0xffecd0,.55);
 const box=new T.BoxGeometry(1,1,1);
 function part(parent,geo,mat,x,y,z){const m=new T.Mesh(geo,mat);m.position.set(x,y,z);parent.add(m);return m;}
 function block(parent,m,x,y,z,w,h,d){const a=part(parent,box,m,x,y,z);a.scale.set(w,h,d);return a;}
 function rounded(w,h,r,d){
  const s=new T.Shape(),x=-w/2,y=-h/2;
  s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);s.lineTo(x+w,y+h-r);s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);s.lineTo(x+r,y+h);s.quadraticCurveTo(x,y+h,x,y+h-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);
  const g=new T.ExtrudeGeometry(s,{depth:d-.04,bevelEnabled:true,bevelSize:.02,bevelThickness:.02,bevelSegments:compact?2:3,curveSegments:compact?4:7,steps:1});g.translate(0,0,-(d-.04)/2);return g;
 }
 const profile=new T.Shape();profile.moveTo(.64,.12);profile.lineTo(-.60,.12);profile.quadraticCurveTo(-.78,.12,-.79,.35);profile.lineTo(-.79,1.25);profile.lineTo(-.98,1.45);profile.quadraticCurveTo(-1.0,1.57,-.82,1.68);profile.lineTo(-.42,2.90);profile.quadraticCurveTo(-.37,3.12,-.20,3.12);profile.lineTo(.57,3.12);profile.lineTo(.69,2.90);profile.closePath();
 const shellGeo=new T.ExtrudeGeometry(profile,{depth:2.48,bevelEnabled:true,bevelSize:.035,bevelThickness:.035,bevelSegments:compact?2:3,curveSegments:compact?5:8,steps:1});shellGeo.translate(0,0,-1.24);shellGeo.rotateY(Math.PI/2);
 const sideGeo=rounded(.72,1.05,.12,.06),baseGeo=rounded(2.68,.22,.07,1.40),frontGeo=rounded(2.48,.86,.10,.08),frameGeo=rounded(2.45,1.40,.12,.19),rimGeo=rounded(2.27,1.22,.10,.08),deckGeo=rounded(2.65,.78,.10,.17),crownGeo=rounded(2.65,.68,.20,.25),crownInset=rounded(2.44,.49,.13,.07),keyGeo=rounded(.156,.135,.028,.07);keyGeo.rotateX(-Math.PI/2);
 const marqueeGeo=new T.PlaneGeometry(2.35,.46),screenGeo=new T.PlaneGeometry(2.12,1.06),keyboardGeo=new T.PlaneGeometry(2.08,.61),badgeGeo=new T.PlaneGeometry(2.15,.63);
 function texture(w,h,draw){const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const g=canvas.getContext('2d');draw(g,w,h);const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=compact?1:2;return new T.MeshBasicMaterial({map:t,transparent:true,toneMapped:false});}
 function label(g,s,x,y,size,color='#fff2d7'){g.font='bold '+size+'px sans-serif';g.fillStyle=color;g.textAlign='center';g.textBaseline='middle';g.fillText(s,x,y);}
 function pill(g,x,y,w,h,fill){g.fillStyle=fill;g.beginPath();g.roundRect(x,y,w,h,12);g.fill();}
 const rows=['QWERTYUIOP','ASDFGHJKL','ZXCVBNM'],letters=[];rows.forEach((r,j)=>[...r].forEach((ch,i)=>letters.push({ch,x:(i-(r.length-1)/2)*.183,z:-.18+j*.177})));
 const legends=texture(512,150,(g,w,h)=>{for(const a of letters)label(g,a.ch,w*(a.x/2.08+.5),h*(a.z/.61+.5),28,'#664126');});
 for(const design of WORD_CABINETS.filter(c=>!publicRelease||c.id==='word-catch'||c.id==='word-alchemist'||c.id==='word-matching')){
  const c=!publicRelease&&design.id==='word-catch'?{...design,title:'CATCH CATCH'}:design;
  const cabinet=new T.Group();cabinet.name=c.title;cabinet.position.set(X,0,c.z);cabinet.rotation.y=-Math.PI/2;root.add(cabinet);
  const accent=material(c.color,.60);
  part(cabinet,shellGeo,oak,0,0,0);part(cabinet,baseGeo,dark,0,.11,0);
  for(const side of [-1,1]){const p=part(cabinet,sideGeo,accent,side*1.27,.83,0);p.rotation.y=side*Math.PI/2;}
  part(cabinet,frontGeo,honey,0,.76,.80);
  const display=new T.Group();display.position.set(0,2.30,.56);display.rotation.x=-.16;cabinet.add(display);
  part(display,frameGeo,dark,0,0,0);part(display,rimGeo,accent,0,0,.12);
  const screen=texture(512,256,(g,w,h)=>{
   const grad=g.createLinearGradient(0,0,0,h);grad.addColorStop(0,'#13263a');grad.addColorStop(1,'#304b54');g.fillStyle=grad;g.fillRect(0,0,w,h);
   if(c.id==='word-matching'){
    [['apple','사과'],['star','별'],['snow','눈']].forEach(([a,b],i)=>{const y=23+i*65;pill(g,27,y,180,49,'#e0f6e9');pill(g,305,y,180,49,'#e0f6e9');label(g,a,117,y+25,25,'#234b42');label(g,b,395,y+25,25,'#234b42');g.strokeStyle=c.accent;g.lineWidth=4;g.beginPath();g.moveTo(207,y+25);g.lineTo(305,y+25);g.stroke();});
   }else if(c.id==='word-alchemist'){
    ['music','I','love'].forEach((s,i)=>{const x=48+i*156;pill(g,x,55,110,42,'#f1dfb5');label(g,s,x+55,76,24,'#46235f');});
    label(g,'나는 음악을 좋아한다.',256,26,22);g.fillStyle='#8b4baf';g.beginPath();g.ellipse(256,153,62,41,0,0,Math.PI*2);g.fill();g.strokeStyle='#ffdc85';g.lineWidth=5;g.stroke();label(g,'✦',256,154,34,'#ffdf90');label(g,'SENTENCE ALCHEMY',256,218,20,c.accent);
   }else{
    ['cloud','winter','happy','star'].forEach((s,i)=>{const x=22+i*122,y=22+(i%3)*52;pill(g,x,y,110,40,'#524779');label(g,s,x+55,y+12,20);label(g,['구름','겨울','행복한','별'][i],x+55,y+30,14,'#e2d5ff');g.strokeStyle=c.accent;g.lineWidth=3;g.beginPath();g.moveTo(x+55,y-14);g.lineTo(x+55,y-2);g.stroke();});pill(g,139,190,234,42,'#172c44');label(g,'winter_',256,211,25,c.accent);
   }
   g.fillStyle='#10202e';g.fillRect(0,236,w,20);label(g,c.id==='word-catch'?'PLAY NOW · MAGIC LASSO':c.id==='word-alchemist'?'PLAY NOW · SENTENCE ALCHEMY':c.id==='word-matching'?'PLAY NOW · MAGIC LIBRARY':'COMING SOON',256,246,15,c.accent);
  });part(display,screenGeo,screen,0,0,.171);
  const deck=new T.Group();deck.position.set(0,1.57,.62);deck.rotation.x=.25;cabinet.add(deck);
  const slab=part(deck,deckGeo,cream,0,0,0);slab.rotation.x=-Math.PI/2;
  const keys=new T.InstancedMesh(keyGeo,key,letters.length),dummy=new T.Object3D();letters.forEach((a,i)=>{dummy.position.set(a.x,.112,a.z);dummy.updateMatrix();keys.setMatrixAt(i,dummy.matrix);});keys.instanceMatrix.needsUpdate=true;keys.computeBoundingSphere();deck.add(keys);
  const glyphs=part(deck,keyboardGeo,legends,0,.160,0);glyphs.rotation.x=-Math.PI/2;
  const space=block(deck,accent,0,.112,.31,.81,.07,.10);
  for(const x of [-1.13,1.13])block(deck,accent,x,.13,.04,.20,.09,.22);
  part(cabinet,crownGeo,honey,0,3.31,.38);part(cabinet,crownInset,accent,0,3.31,.53);
  const marquee=texture(512,104,(g)=>{label(g,c.title,256,32,39);label(g,c.subtitle,256,76,23,'#ffebca');});part(cabinet,marqueeGeo,marquee,0,3.31,.579);
  const badge=texture(512,150,(g)=>{label(g,'WITH',256,50,51,'#70432b');label(g,'GAME HOUSE',256,111,26,'#70432b');});part(cabinet,badgeGeo,badge,0,.76,.847);
  const bound=wordCabinetBounds(c);bounds.push(bound);const result={kind:c.id==='word-catch'?'catch':c.id,root:cabinet,target:cabinet,bounds:bound,label:{x:X-.52,y:HEIGHT+.15,z:c.z},front:{x:X-2.65,z:c.z,heading:Math.PI/2}};cabinetResults.push(result);if(c.id==='word-catch')catchArcade=result;
  for(const dz of [-.87,0,.87])obstacles.push({x:X-.16,z:c.z+dz,r:1.17,h:HEIGHT});
 }
 return {root,obstacles,bounds,catchArcade,cabinetResults};
}
