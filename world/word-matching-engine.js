// Pure matching engine. Source vocabulary remains unchanged.
export const LEVELS=Object.freeze({elementary:'초등',middle:'중등',high:'고등'});
const norm=s=>String(s??'').normalize('NFKC').toLowerCase().trim().replace(/\s+/g,' ');
const clean=s=>norm(s).replace(/\([^)]*\)/g,'').replace(/\[[^\]]*\]/g,'').replace(/[^\p{L}\p{N}]/gu,'');
function pieces(s){return String(s??'').replace(/\([^)]*\)/g,'').replace(/\[[^\]]*\]/g,'').split(/[,;·/|，；、]/).map(clean).filter(Boolean);}
export function preparePool(rows,level){
 const seen=new Set(),out=[];
 for(const r of rows){if(typeof r?.word!=='string'||typeof r?.meaning!=='string')continue;const en=norm(r.word),meaning=r.meaning.trim();if(!en||!meaning||seen.has(en))continue;
  // Keep the original first meaning group on the card; all senses participate in ambiguity screening.
  const display=meaning.split(';')[0].trim();if(!display||display.length>72)continue;
  const shown=pieces(display),senses=[...new Set([...pieces(meaning),...(Array.isArray(r.otherSenses)?r.otherSenses.flatMap(x=>pieces(x?.meaning)):[])])];if(!shown.length||!senses.length)continue;
  seen.add(en);out.push({id:level+':'+en,en,word:r.word.trim(),meaning:display,fullMeaning:meaning,shown,senses,level});
 }return out;
}
export function ambiguous(a,b){
 if(a.en===b.en||clean(a.meaning)===clean(b.meaning))return true;
 // Exclude shared glosses, parenthetical variants and contained multi-character glosses.
 const hits=(aa,bb)=>aa.some(x=>bb.some(y=>x===y||(Math.min(x.length,y.length)>=2&&(x.includes(y)||y.includes(x)))));
 return hits(a.shown,b.senses)||hits(b.shown,a.senses);
}
export function shuffle(items,random=Math.random){const a=[...items];for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
export function createMatching({pool,size=4,random=Math.random}){
 if(!Number.isInteger(size)||size<2||size>8||pool.length<size)throw Error('Not enough vocabulary');
 let board=null,used=new Set(),score=0,wrong=0,pages=0,serial=0;
 function select(candidates){const chosen=[];for(const w of shuffle(candidates,random)){if(chosen.every(v=>!ambiguous(v,w)))chosen.push(w);if(chosen.length===size)return chosen;}return null;}
 function next(){if(board&&board.matched.size!==size)return false;const previous=new Set(board?.words.map(w=>w.en)||[]);let words=select(pool.filter(w=>!used.has(w.en)));if(!words){used=new Set();words=select(pool.filter(w=>!previous.has(w.en)))||select(pool);}if(!words)throw Error('No unambiguous board');for(const w of words)used.add(w.en);let left=shuffle(words,random),right=shuffle(words,random);if(left.every((w,i)=>w.id===right[i].id))right=[...right.slice(1),right[0]];board={id:++serial,words,left,right,matched:new Set()};return true;}
 next();
 return {get board(){return board},get state(){return {score,wrong,pages}},next,match(left,right,boardId=board.id){if(boardId!==board.id||!board.words.some(w=>w.id===left)||!board.words.some(w=>w.id===right)||board.matched.has(left)||board.matched.has(right))return {valid:false};if(left!==right){wrong++;return {valid:true,ok:false};}board.matched.add(left);score++;const complete=board.matched.size===size;if(complete)pages++;return {valid:true,ok:true,complete,word:board.words.find(w=>w.id===left)};}};
}
