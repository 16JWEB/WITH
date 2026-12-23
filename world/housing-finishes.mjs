export const HOUSING_FINISH_CATALOG=Object.freeze({
 floor:Object.freeze([
  Object.freeze({id:'oak-herringbone',name:'내추럴 오크 헤링본',description:'따뜻한 오크를 사선으로 엇갈려 깔아요.',accent:'#bd8d5b',kind:'herringbone'}),
  Object.freeze({id:'slate-tile',name:'차콜 슬레이트 타일',description:'청회색 석재와 얇은 줄눈으로 차분한 바닥을 만들어요.',accent:'#515a65',kind:'slate'})
 ]),
 wall:Object.freeze([
  Object.freeze({id:'sage-panels',name:'세이지 목재 패널',description:'옅은 올리브색 패널에 세로 이음새를 살렸어요.',accent:'#7b8e72',kind:'sage'}),
  Object.freeze({id:'ivory-plaster',name:'아이보리 미장',description:'넓고 편안한 크림빛 벽에 고운 미장 결을 넣었어요.',accent:'#eadcc6',kind:'plaster'})
 ]),
 ceiling:Object.freeze([
  Object.freeze({id:'light-oak-beams',name:'밝은 천장과 오크 들보',description:'밝은 상아색 바탕에 나뭇결이 보이는 오크 들보를 남겨요.',accent:'#f0ddba',beam:0xb88454,kind:'oak-beams'}),
  Object.freeze({id:'blue-coffer',name:'미드나잇 블루 격자 천장',description:'짙은 청색 바탕 위에 입체적인 격자 무늬를 넣었어요.',accent:'#3e5066',beam:null,kind:'coffer'})
 ])
});
const GROUPS=Object.keys(HOUSING_FINISH_CATALOG);
export function getHousingFinish(category,id){return Object.hasOwn(HOUSING_FINISH_CATALOG,category)?HOUSING_FINISH_CATALOG[category].find(style=>style.id===id)||null:null;}
export function normalizeHousingFinishes(input){return Object.fromEntries(GROUPS.map(category=>[category,getHousingFinish(category,input?.[category])?.id||'default']));}
const fill=(ctx,color,x,y,w,h)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h);};
const gradient=(c,x,y,x2,y2,stops)=>{const g=c.createLinearGradient(x,y,x2,y2);for(const [a,b] of stops)g.addColorStop(a,b);return g;};
function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
// Both the flat swatch and world material are painted locally from these same patterns.
function paintFinish(c,style,{sample=false}={}){
 const n=256,random=rng(49031);
 fill(c,style.accent,0,0,n,n);
 if(style.kind==='herringbone'){
  const cols=['#c4935e','#b98956','#cc9d6b','#b78552','#d6a975','#c99865'];
  c.save();c.translate(128,128);c.rotate(Math.PI/4);
  const cell=n/(8*Math.SQRT2);
  for(let i=-10;i<=10;i++)for(let j=-10;j<=10;j++){
   const phase=(i+j+32)%4;if(phase!==0&&phase!==2)continue;
   const x=i*cell,y=j*cell,vertical=phase===0,r=rng(((i+16)%8+((j+16)%8)*8)*3149+1);
   c.save();c.translate(x,y);if(vertical){c.translate(cell,0);c.rotate(Math.PI/2);}
   fill(c,'#765333',0,0,2*cell,cell);fill(c,cols[Math.floor(r()*cols.length)],.45,.45,2*cell-.9,cell-.9);
   for(let k=0;k<11;k++){const yy=1+r()*(cell-2);fill(c,k%2?'#4a251820':'#fff0b334',1+r()*13,yy,10+r()*20,.4+r());}
   c.restore();
  } c.restore();
 }else if(style.kind==='slate'){
  fill(c,'#30363c',0,0,n,n);
  for(let y=0;y<4;y++)for(let x=-1;x<5;x++){
   const xx=x*64+(y%2)*32,yy=y*64,colors=['#515d69','#48525c','#626b72','#424c58'],color=colors[Math.floor(random()*4)];
   fill(c,gradient(c,xx,yy,xx+56,yy+58,[[0,'#737d86'],[.17,color],[1,'#39444e']]),xx+1,yy+1,61,61);
   for(let i=0;i<24;i++)fill(c,'#bdccdc12',xx+2+random()*58,yy+3+random()*55,1+random()*4,1);
  }
 }else if(style.kind==='sage'){
  for(let x=0;x<4;x++){
   const l=x*64;
   fill(c,gradient(c,l,0,l+64,0,[[0,'#485748'],[.06,'#a4ae8b'],[.11,'#879776'],[.86,'#7e906f'],[.96,'#5a6c54'],[1,'#485748']]),l,0,64,n);
   for(let i=0;i<19;i++)fill(c,'#d1dbc514',l+4+random()*57,random()*165,.6,36+random()*51);
  }
 }else if(style.kind==='plaster'){
  for(let i=0;i<900;i++)fill(c,i%2?'#b5966b15':'#fff8e526',random()*n,random()*n,1+random()*3,1+random()*2);
 }else if(style.kind==='oak-beams'){
  for(let i=0;i<400;i++)fill(c,i%2?'#aa915918':'#ffffff2a',random()*n,random()*n,1+random()*3,1+random()*2);
  if(sample)for(const y of [46,178]){fill(c,'#795130',0,y-4,n,38);fill(c,gradient(c,0,y,0,y+31,[[0,'#deb486'],[.48,'#b88454'],[1,'#9d6e47']]),0,y,n,31);}
 }else if(style.kind==='coffer'){
  for(let y=0;y<4;y++)for(let x=0;x<4;x++){
   const xx=x*64,yy=y*64;
   fill(c,'#2c3a50',xx,yy,64,64);fill(c,'#a19c8f',xx+2,yy+2,60,60);
   fill(c,gradient(c,xx+4,yy+4,xx+59,yy+59,[[0,'#6d7a8c'],[.23,'#485b73'],[.78,'#364861'],[1,'#27364a']]),xx+3,yy+3,58,58);
  }
 }
}
function finishCanvas(doc,style,sample=false){
 const canvas=doc.createElement('canvas');canvas.width=canvas.height=256;
 const c=canvas.getContext('2d');if(c&&style)paintFinish(c,style,{sample});
 return canvas;
}
// Render only a chooser. The owner UI decides whether selecting previews, applies or persists.
export function mountHousingFinishChoices(container,{category,selected='default',allowNone=false,onSelect=()=>{}}={}){
 const list=Object.hasOwn(HOUSING_FINISH_CATALOG,category)?HOUSING_FINISH_CATALOG[category]:null;
 if(!list)throw new RangeError('Unknown housing finish category');
 const doc=container.ownerDocument,group=doc.createElement('div'),buttons=new Map();
 group.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(138px,100%),1fr));gap:9px;width:100%';
 group.setAttribute('role','group');group.setAttribute('aria-label',{floor:'바닥재',wall:'벽재',ceiling:'천장재'}[category]);
 const setSelected=id=>{selected=id==null&&allowNone?null:getHousingFinish(category,id)?.id||'default';for(const [key,button] of buttons){const active=key===selected;button.setAttribute('aria-pressed',String(active));button.style.borderColor=active?'#f2d194':'#ffffff40';button.style.background=active?'#62503c':'#292523';}};
 for(const style of [{id:'default',name:'기본 마감',description:'처음 집의 마감으로 돌아갑니다.'},...list]){
  const button=doc.createElement('button');button.type='button';button.dataset.finishId=style.id;
  button.style.cssText='min-width:0;display:grid;gap:5px;text-align:left;border:1px solid;border-radius:10px;padding:6px;color:#fff8ea;white-space:normal;cursor:pointer';
  const art=style.id==='default'?doc.createElement('span'):finishCanvas(doc,style,true);art.setAttribute('aria-hidden','true');
  art.style.cssText='display:block;width:100%;height:52px;border-radius:5px;object-fit:cover;'+(style.id==='default'?'background:repeating-linear-gradient(0deg,#a16e4c,#a16e4c 14px,#b17b53 15px,#b17b53 29px)':'');
  const name=doc.createElement('strong');name.textContent=style.name;
  const info=doc.createElement('small');info.textContent=style.description;info.style.cssText='color:#f3dfc7;line-height:1.3';
  button.append(art,name,info);button.addEventListener('click',()=>onSelect(style.id));buttons.set(style.id,button);group.append(button);
 }
 setSelected(selected);container.append(group);return {setSelected,get selected(){return selected;},dispose:()=>group.remove()};
}
// Swap appearance per room without changing the shell or any navigation/collision properties.
export function createHousingFinishController(T,room,{document:doc=globalThis.document}={}){
 const surfaces=room.finishSurfaces;
 if(!surfaces||!doc)throw new TypeError('A cottage room with finish surfaces and a document is required');
 const {floorBoards,wallPanels,wallGrooves,ceilingPanel,ceilingBeams}=surfaces;
 const original=new Map([...floorBoards,...wallPanels,...wallGrooves,ceilingPanel,...ceilingBeams].map(mesh=>[mesh,{material:mesh.material,visible:mesh.visible}]));
 const textures=new Map(),materials=new Map();
 const plane=new T.PlaneGeometry(room.shellHalf*2-.02,room.shellHalf*2-.02);
 const cover=new T.Mesh(plane,ceilingPanel.material);cover.name='Housing floor finish';cover.rotation.x=-Math.PI/2;cover.position.y=.001;cover.receiveShadow=true;cover.visible=false;room.root.add(cover);
 function material(category,style){
  if(materials.has(style.id))return materials.get(style.id);
  const image=finishCanvas(doc,style),tex=new T.CanvasTexture(image);tex.colorSpace=T.SRGBColorSpace;
  tex.wrapS=tex.wrapT=T.RepeatWrapping;const width=room.shellHalf*2;
  tex.repeat.set(category==='wall'?Math.max(1,Math.round(width/3)):Math.max(1,Math.round(width/(category==='floor'?4:10))),category==='wall'?1:Math.max(1,Math.round(width/(category==='floor'?4:10))));
  const mat=new T.MeshStandardMaterial({color:0xffffff,map:tex,roughness:.87});
  const beam=style.beam!=null?new T.MeshStandardMaterial({color:style.beam,roughness:.86}):null;
  textures.set(style.id,tex);materials.set(style.id,{mat,beam});return {mat,beam};
 }
 let disposed=false;
 function restore(){for(const [mesh,base] of original){mesh.material=base.material;mesh.visible=base.visible;}cover.visible=false;}
 return {
  apply(input){
   if(disposed)throw new Error('Housing finish controller already disposed');
   const selected=normalizeHousingFinishes(input);restore();
   const floor=getHousingFinish('floor',selected.floor),wall=getHousingFinish('wall',selected.wall),ceiling=getHousingFinish('ceiling',selected.ceiling);
   if(floor){for(const mesh of floorBoards)mesh.visible=false;cover.material=material('floor',floor).mat;cover.visible=true;}
   if(wall){const {mat}=material('wall',wall);for(const mesh of wallPanels)mesh.material=mat;for(const mesh of wallGrooves)mesh.visible=false;}
   if(ceiling){const {mat,beam}=material('ceiling',ceiling);ceilingPanel.material=mat;for(const mesh of ceilingBeams){if(beam)mesh.material=beam;else mesh.visible=false;}}
   return selected;
  },
  dispose(){if(disposed)return;disposed=true;restore();cover.removeFromParent();plane.dispose();for(const tex of textures.values())tex.dispose();for(const {mat,beam} of materials.values()){mat.dispose();beam?.dispose();}}
 };
}
