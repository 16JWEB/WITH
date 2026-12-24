import {isFever,matchingMastery} from './word-matching-progress.js?v=arcade-payout-20261224';
// Pure matching engine. Source vocabulary remains unchanged.
export const LEVELS=Object.freeze({elementary:'초등',middle:'중등',high:'고등'});
const norm=s=>String(s??'').normalize('NFKC').toLowerCase().trim().replace(/\s+/g,' ');
const clean=s=>norm(s).replace(/\([^)]*\)/g,'').replace(/\[[^\]]*\]/g,'').replace(/[^\p{L}\p{N}]/gu,'');
function pieces(s){return String(s??'').replace(/\([^)]*\)/g,'').replace(/\[[^\]]*\]/g,'').split(/[,;·/|，；、]/).map(clean).filter(Boolean);}
// Conservative groups of common interchangeable Korean glosses; only screen collisions, never change the source text.
const synonymGroups=[
 ['기쁨','즐거움','행복'],['슬픔','비애'],['두려움','공포','무서움'],['화','분노'],
 ['시작','개시'],['끝','종료','마침'],['구매하다','사다','구입하다'],['판매하다','팔다'],
 ['도움','지원','원조'],['도와주다','돕다','지원하다'],['고르다','선택하다','선정하다'],
 ['크다','거대하다'],['작다','조그맣다'],['빠르다','신속하다'],['느리다','더디다'],
 ['쉽다','용이하다'],['어렵다','힘들다'],['필요하다','요구되다'],['중요하다','중대하다'],
 ['아름답다','예쁘다'],['아름다운','예쁜'],['자동차','승용차','차량'],['집','주택','가옥'],
 ['책','서적','도서'],['선생님','교사'],['학생','학습자'],['나라','국가'],['세계','세상'],
 ['일','직업','업무'],['돈','금전'],['의사','의료인'],['대답','답변','응답'],['문제','곤란','어려움'],
 ['생각','사고','아이디어'],['능력','역량'],['장점','이점','강점'],['목표','목적'],['방법','방식','수단']
];
const synonymMap=new Map();for(const group of synonymGroups)for(const v of group){const k=clean(v);if(!synonymMap.has(k))synonymMap.set(k,new Set());for(const other of group)synonymMap.get(k).add(clean(other));}
function related(a,b){return synonymMap.get(a)?.has(b)||false;}
function parentheticalVariants(s){return [...String(s??'').matchAll(/\(([^)]*)\)/g)].flatMap(m=>{const v=m[1].trim();return /^(?:문맥에 따라|또는|혹은)\s+/.test(v)?pieces(v.replace(/^(?:문맥에 따라|또는|혹은)\s+/,'')):[];});}
export function preparePool(rows,level){
 const seen=new Set(),out=[];
 for(const r of rows){if(typeof r?.word!=='string'||typeof r?.meaning!=='string')continue;const en=norm(r.word),meaning=r.meaning.trim();if(!en||!meaning||seen.has(en))continue;
  // Keep the original first meaning group on the card; all senses participate in ambiguity screening.
  const display=meaning.split(';')[0].trim();if(!display||display.length>72)continue;
  const shown=pieces(display),senses=[...new Set([...pieces(meaning),...parentheticalVariants(meaning),...(Array.isArray(r.otherSenses)?r.otherSenses.flatMap(x=>[...pieces(x?.meaning),...parentheticalVariants(x?.meaning)]):[])])];if(!shown.length||!senses.length)continue;
  const alternatives=(Array.isArray(r.otherSenses)?r.otherSenses:[]).flatMap(s=>{const gloss=String(s?.meaning??'').split(';')[0].trim(),example=String(s?.example??'').trim(),exampleKo=String(s?.exampleKo??'').trim(),parts=pieces(gloss);return s.exampleReviewed===true&&gloss.length<=72&&parts.length&&example.length>=5&&example.length<=120&&exampleKo&&parts.some(x=>!shown.includes(x))?[{meaning:gloss,shown:parts,example,exampleKo}]:[];});
  seen.add(en);out.push({id:level+':'+en,en,word:r.word.trim(),meaning:display,fullMeaning:[meaning,...alternatives.map(s=>s.meaning)].filter((v,i,a)=>a.indexOf(v)===i).join('; '),shown,senses,level,alternatives});
 }return out;
}
export function ambiguous(a,b){
 if(a.en===b.en||clean(a.meaning)===clean(b.meaning))return true;
 // Exclude shared glosses, parenthetical variants and contained multi-character glosses.
 const hits=(aa,bb)=>aa.some(x=>bb.some(y=>x===y||related(x,y)||(Math.min(x.length,y.length)>=2&&(x.includes(y)||y.includes(x)))));
 return hits(a.shown,b.senses)||hits(b.shown,a.senses);
}
export function shuffle(items,random=Math.random){const a=[...items];for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
// Five-page cycle approximates the shared 50/30/20, 30/40/30, 15/35/50 mix.
export const MIX_PAGE_COUNTS=Object.freeze({4:[[2,1,1],[2,1,1],[2,1,1],[2,1,1],[2,2,0]],6:[[2,2,2],[2,2,2],[2,2,2],[2,2,2],[1,4,1]],8:[[1,3,4],[1,3,4],[1,3,4],[1,3,4],[2,2,4]]});
export const SENSE_RATE=Object.freeze({4:0,6:.2,8:.4});
export function contextualWord(word,rate,random=Math.random){if(!word.alternatives?.length||rate<=0||random()>=rate)return word;const alt=word.alternatives[Math.floor(random()*word.alternatives.length)];return {...word,...alt,contextual:true};}
export function createMatching({pool,size=4,random=Math.random,mixed=false,contextual=false,history={}}){
 if(!Number.isInteger(size)||size<2||size>8||pool.length<size)throw Error('Not enough vocabulary');
 let board=null,used=new Set(),score=0,wrong=0,combo=0,best=0,feverHits=0,pages=0,serial=0;
 function order(candidates){const shuffled=shuffle(candidates,random);if(!Object.keys(history).length)return shuffled;return shuffled.map(w=>({w,key:random()**(1/(matchingMastery(history[w.id]).weak?3:!history[w.id]?.correct?2:1))})).sort((a,b)=>b.key-a.key).map(x=>x.w);}
 function select(candidates){const quota=mixed?MIX_PAGE_COUNTS[size]?.[serial%5]:null;if(quota){for(let attempt=0;attempt<4;attempt++){const chosen=[],left=[...quota],levels=Object.keys(LEVELS);for(const original of order(candidates)){const w=contextual?contextualWord(original,SENSE_RATE[size]||0,random):original;const k=levels.indexOf(w.level);if(k<0||left[k]===0||!chosen.every(v=>!ambiguous(v,w)))continue;chosen.push(w);left[k]--;if(chosen.length===size)return chosen;}}}const chosen=[];for(const original of order(candidates)){const w=contextual?contextualWord(original,SENSE_RATE[size]||0,random):original;if(chosen.every(v=>!ambiguous(v,w)))chosen.push(w);if(chosen.length===size)return chosen;}return null;}
 function next(){if(board&&board.matched.size!==size)return false;const previous=new Set(board?.words.map(w=>w.en)||[]);let words=select(pool.filter(w=>!used.has(w.en)));if(!words){used=new Set();words=select(pool.filter(w=>!previous.has(w.en)))||select(pool);}if(!words)throw Error('No unambiguous board');for(const w of words)used.add(w.en);let left=shuffle(words,random),right=shuffle(words,random);if(left.every((w,i)=>w.id===right[i].id))right=[...right.slice(1),right[0]];board={id:++serial,words,left,right,matched:new Set()};return true;}
 next();
 return {get board(){return board},get state(){return {score,wrong,pages,combo,best,feverHits}},next,match(left,right,boardId=board.id){if(boardId!==board.id||!board.words.some(w=>w.id===left)||!board.words.some(w=>w.id===right)||board.matched.has(left)||board.matched.has(right))return {valid:false};if(left!==right){wrong++;combo=0;return {valid:true,ok:false};}board.matched.add(left);score++;combo++;best=Math.max(best,combo);if(isFever(combo))feverHits++;const complete=board.matched.size===size;if(complete)pages++;return {valid:true,ok:true,complete,word:board.words.find(w=>w.id===left)};}};
}
