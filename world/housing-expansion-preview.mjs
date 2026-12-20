import {HOUSING_TIERS,housingShellHalf} from './housing-expansion.mjs?v=2';
const ns='http://www.w3.org/2000/svg',fmt=new Intl.NumberFormat('ko-KR',{maximumFractionDigits:1});
export function housingComparisonDimensions(tier){
 const width=housingShellHalf(tier)*2;
 return {width,area:width**2};
}
export function mountHousingExpansionPreview(host){
 const doc=host.ownerDocument;
 const html=(tag,text)=>{const el=doc.createElement(tag);if(text!==undefined)el.textContent=text;return el;};
 const svg=(tag,attrs={})=>{const el=doc.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);return el;};
 const details=html('details'),summary=html('summary','크기 비교 미리보기');
 details.id='housingSizePreview';details.style.cssText='margin-top:12px;padding:8px;border:1px solid #64758d;border-radius:8px';
 summary.style.cssText='cursor:pointer;padding:4px 2px;font-weight:700';
 const options=html('div');options.setAttribute('role','group');options.setAttribute('aria-label','비교할 확장 단계');
 options.style.cssText='display:flex;gap:7px;flex-wrap:wrap;margin:8px 0';
 const graph=svg('svg',{viewBox:'0 0 300 145','aria-hidden':'true',width:'100%'});
 graph.style.cssText='display:block;border-radius:8px;background:#182536';
 const caption=html('p');caption.id='housingSizePreviewCaption';caption.style.cssText='line-height:1.45;font-size:13px;margin:6px 0';
 caption.setAttribute('aria-live','polite');
 const note=html('p','같은 축척으로 비교한 바닥 평면도예요. 2층을 구매하면 두 층에 같은 크기가 적용돼요.');
 note.style.cssText='line-height:1.45;font-size:12px;margin:5px 0 0;color:#e1cdae';
 const buttons=new Map();
 for(const tier of HOUSING_TIERS.slice(1)){
  const button=html('button',tier+'%');button.type='button';button.dataset.compareHousingTier=String(tier);button.style.cssText='min-height:38px;padding:5px 12px';
  button.addEventListener('click',()=>render(tier));buttons.set(tier,button);options.append(button);
 }
 const scale=2.48;
 function label(x,y,txt,color){const node=svg('text',{x,y,fill:color,'text-anchor':'middle','font-size':'12','font-weight':'700'});node.textContent=txt;return node;}
 function plan(cx,tier){
  const {width}=housingComparisonDimensions(tier),size=width*scale,left=cx-size/2,top=72-size/2,tint=tier===100?'#a9c0cf':'#f5ca79';
  return [
   svg('rect',{x:left,y:top,width:size,height:size,fill:tier===100?'#31465a':'#54442d',stroke:tint,'stroke-width':1.5,'data-housing-preview-size':size,'data-housing-preview-tier':tier}),
   svg('line',{x1:cx-2.2,y1:top+size,x2:cx+2.2,y2:top+size,stroke:'#fff3d2','stroke-width':2}),
   label(cx,76,tier===100?'기본 100%':tier+'%',tint),
  ];
 }
 function render(tier){
  if(!buttons.has(tier))return;
  for(const [value,button] of buttons){button.setAttribute('aria-pressed',String(tier===value));button.style.fontWeight=tier===value?'800':'500';}
  graph.replaceChildren(...plan(76,100),...plan(224,tier));
  const base=housingComparisonDimensions(100),test=housingComparisonDimensions(tier);
  caption.textContent='기본 '+fmt.format(base.width)+' × '+fmt.format(base.width)+' → '+fmt.format(test.width)+' × '+fmt.format(test.width)+' 월드 단위 · 면적 '+fmt.format(base.area)+' → '+fmt.format(test.area);
 }
 details.append(summary,options,graph,caption,note);host.append(details);render(150);return details;
}
