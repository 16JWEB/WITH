// Build a lightweight game-only view of the existing mirror. No extra dataset or sync job.
import {QUESTIONS,MODES,tokenize,validate} from './word-alchemist-engine.js?v=5';
const LEVELS=['elementary','middle','high'];
const ROOT=new URL('../data/jini-vocabulary/',import.meta.url);
const clean=s=>String(s).normalize('NFKC').replace(/[’‘]/g,"'").trim().replace(/\s+/g,' ');
const key=s=>tokenize(s).join(' ');
// Restrict to single, self-contained sentences. Keep apostrophes and hyphenated words intact.
// Internal punctuation, quoted speech, initials, numbers and unusual symbols await manual review.
const simple=/^[A-Za-z]+(?:['-][A-Za-z]+)*(?: [A-Za-z]+(?:['-][A-Za-z]+)*)*[.!?]$/;
const sets=[['am','is','are','was','were','be','been','being'],['do','does','did','done'],['has','have','had'],['a','an','the'],['in','on','at','from','to','for','with'],['he','she','they','we','you','it'],['this','that','these','those']];
const unrelated=['volcano','microscope','submarine','penguin','satellite','cactus','telescope','accordion','tornado','sculpture','parachute','glacier'];
function hash(s){let a=2166136261,b=0x9e3779b9;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,16777619);b=Math.imul(b^c,0x85ebca6b);}return (a>>>0).toString(16).padStart(8,'0')+(b>>>0).toString(16).padStart(8,'0');}
// Use unrelated concrete nouns rather than interchangeable determiners, pronouns or prepositions.
// This reduces (not eliminates) plausible alternate meanings in the HELL pool.
function extras(en){const tokens=new Set(tokenize(en));const seed=parseInt(hash(key(en)).slice(0,8),16);return [...unrelated.slice(seed%unrelated.length),...unrelated.slice(0,seed%unrelated.length)].filter(w=>!tokens.has(w)&&!tokens.has(w+'s')).slice(0,3);}
export function buildMirrorPool(lists){
 const out=[...QUESTIONS],seen=new Set(QUESTIONS.map(q=>key(q.en))),ids=new Set(out.map(q=>q.id)),stats={raw:0,duplicate:0,excluded:0,normal:0,hard:0};
 for(let i=0;i<lists.length;i++)for(const w of lists[i])for(const s of [w,...w.otherSenses]){
  stats.raw++;const en=clean(s.example),ko=clean(s.exampleKo),tokens=tokenize(en),k=key(en),n=tokens.length;
  if(s.exampleReviewed!==true||!ko||!/[가-힣]/.test(ko)||!simple.test(en)||n<3||n>10||new Set(tokens).size<2){stats.excluded++;continue;}
  if(seen.has(k)){stats.duplicate++;continue;}
  const mode=n<=5?'normal':'hard',id='jini-'+hash(k),q={id,mode,ko,en,answers:[en],extra:mode==='hard'?extras(en):[],source:'JINI',level:LEVELS[i],headword:w.word};
  if(ids.has(id)||!validate(q)){stats.excluded++;continue;}seen.add(k);ids.add(id);out.push(q);stats[mode]++;
 }
 return {pool:out,stats};
}
function checkManifest(m){if(m?.schemaVersion!==1||m.sourceRepository!=='16JWEB/JINI'||!Array.isArray(m.files)||m.files.length!==3||m.version!==m.files.map(f=>f.gitBlobSha).join('.')||m.total!==m.files.reduce((a,f)=>a+f.count,0)||m.examples!==m.files.reduce((a,f)=>a+f.examples,0))throw Error('Invalid mirror manifest');for(let i=0;i<3;i++){const f=m.files[i];if(f.name!==LEVELS[i]+'.json'||!Number.isSafeInteger(f.count)||f.count<=0||!Number.isSafeInteger(f.bytes)||f.bytes<=0||!/^[a-f0-9]{40}$/.test(f.gitBlobSha))throw Error('Invalid manifest file');}}
async function getJSON(name,info,signal){const res=await fetch(new URL(name,ROOT),{cache:info?'default':'no-cache',signal});if(!res.ok)throw Error('Mirror fetch '+name);if(!info)return res.json();const bytes=new Uint8Array(await res.arrayBuffer());if(bytes.length!==info.bytes)throw Error('Mirror bytes');if(!globalThis.crypto?.subtle)throw Error('Mirror integrity unavailable');const prefix=new TextEncoder().encode('blob '+bytes.length+'\0'),blob=new Uint8Array(prefix.length+bytes.length);blob.set(prefix);blob.set(bytes,prefix.length);const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-1',blob)),b=>b.toString(16).padStart(2,'0')).join('');if(sha!==info.gitBlobSha)throw Error('Mirror digest');return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}
function checkRows(rows,info){if(!Array.isArray(rows)||rows.length!==info.count)throw Error('Mirror row count');let examples=0;for(const w of rows){if(typeof w.word!=='string'||w.level!==info.level||!Array.isArray(w.otherSenses))throw Error('Mirror schema');for(const s of [w,...w.otherSenses]){if(s.exampleReviewed!==true||typeof s.example!=='string'||!s.example.trim()||typeof s.exampleKo!=='string'||!s.exampleKo.trim())throw Error('Mirror example schema');examples++;}}if(examples!==info.examples)throw Error('Mirror example count');}
export function createMirrorLoader(){
 let good=null,inflight=null;
 async function load(){if(inflight)return inflight;inflight=(async()=>{const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),12000);try{const m=await getJSON('manifest.json',null,ctrl.signal);checkManifest(m);if(good?.version===m.version)return {...good,fallback:false};const lists=await Promise.all(m.files.map(async f=>{const r=await getJSON(f.name+'?v='+encodeURIComponent(f.gitBlobSha),f,ctrl.signal);checkRows(r,f);return r;}));const result=buildMirrorPool(lists);if(result.stats.raw!==m.examples||!result.stats.normal||!result.stats.hard)throw Error('Mirror pool empty');good={...result,version:m.version};return {...good,fallback:false};}catch(error){console.warn('WORD ALCHEMIST mirror unavailable',error);return good?{...good,fallback:true}:{pool:QUESTIONS,stats:null,version:null,fallback:true};}finally{clearTimeout(timer);}})();try{return await inflight;}finally{inflight=null;}}
 return {load};
}
