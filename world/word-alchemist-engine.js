import {ROUND_CAPS,scaleParts,scaledRate} from './arcade-payout-policy.mjs?v=arcade-payout-20261224';
// Admin sentence game: preserve legacy question IDs, accept curated alternative orders, use validated mirror pools.
const modeConfig=(min,max,selectMax,extra,coin,completionBonus,fever,oldCap,cap,tiers)=>Object.freeze({min,max,selectMax,extra,coin,completionBonus,fever,oldCap,cap,tiers:Object.freeze(tiers.map(Object.freeze))});
export const MODES=Object.freeze({
 normal:modeConfig(3,5,4,0,1,0,3,72,ROUND_CAPS.alchemist.normal,[[3,4],[5,6],[8,8],[10,12]]),
 hard:modeConfig(6,10,7,0,1.5,0,4,150,ROUND_CAPS.alchemist.hard,[[2,8],[4,12],[6,18],[8,24]]),
 hell:modeConfig(6,10,10,3,2,5,5,240,ROUND_CAPS.alchemist.hell,[[2,10],[3,16],[5,24],[7,35]])
});
// Fever is awarded on correct answers 3,4,6,7,... within each continuous streak.
export const isFever=combo=>Number.isSafeInteger(combo)&&combo>=3&&combo%3<2;
export function alchemistReward({score,words,best,feverHits},mode,completed=true){
 const m=MODES[mode];if(!m)throw Error('Invalid mode');
 if(!completed)return {base:0,completionBonus:0,comboBonus:0,feverBonus:0,raw:0,cap:m.cap,amount:0};
 if(![score,words,best,feverHits].every(n=>Number.isSafeInteger(n)&&n>=0)||best>score||feverHits>score||words<score*3||words>score*m.selectMax)throw Error('Invalid reward stats');
 const base=Math.floor(words*m.coin),completionBonus=score*m.completionBonus,comboBonus=m.tiers.reduce((sum,[threshold,coins])=>sum+(best>=threshold?coins:0),0),feverBonus=feverHits*m.fever;
 const scaled=scaleParts({base,completionBonus,comboBonus,feverBonus},m.oldCap,m.cap);return {...scaled,cap:m.cap};
}
export const rewardRate=(n,m)=>scaledRate(n,m.oldCap,m.cap);
export const rewardText=r=>'기본 '+r.base+(r.completionBonus?' · 방해 해결 +'+r.completionBonus:'')+' · 콤보 +'+r.comboBonus+' · 피버 +'+r.feverBonus+(r.raw>r.cap?' · 상한 '+r.cap+' 적용':'');
const short=[
 ['나는 음악을 좋아한다.','I like music.'],['그녀는 매일 달린다.','She runs daily.'],['우리는 학교에 간다.','We go to school.'],['그는 책을 읽는다.','He reads books.'],['나는 사과를 먹는다.','I eat apples.'],['하늘은 파랗다.','The sky is blue.'],['그들은 축구를 한다.','They play soccer.'],['나는 물이 필요하다.','I need water.'],['문을 열어 주세요.','Please open the door.','Open the door please.'],['내 개는 작다.','My dog is small.'],['나는 영어를 공부한다.','I study English.'],['그녀는 피아노를 친다.','She plays the piano.'],['오늘은 춥다.','It is cold today.','Today it is cold.'],['그는 수영을 할 수 있다.','He can swim.'],['우리는 행복하다.','We are happy.'],['나는 집에 가고 싶다.','I want to go home.'],['이것은 내 가방이다.','This is my bag.'],['그녀는 차를 마신다.','She drinks tea.'],['나는 고양이 두 마리가 있다.','I have two cats.'],['그는 일찍 일어난다.','He gets up early.'],['눈이 내리고 있다.','It is snowing.'],['나는 버스를 기다린다.','I wait for the bus.'],['우리는 점심을 만들었다.','We made lunch.'],['그것은 아주 귀엽다.','It is very cute.']
];
const long=[
 ['나는 어제 친구와 영화를 봤다.','I watched a movie with my friend yesterday.','Yesterday I watched a movie with my friend.','~watch tomorrow in'],
 ['그녀는 매일 아침 차를 마신다.','She drinks tea every morning.','Every morning she drinks tea.','~drink night at'],
 ['우리는 저녁 식사 후에 공원에서 산책했다.','We took a walk in the park after dinner.','After dinner we took a walk in the park.','~take on before'],
 ['나는 다음 주에 할머니를 방문할 것이다.','I will visit my grandmother next week.','Next week I will visit my grandmother.','~visited last at'],
 ['그는 학교에 가기 전에 아침을 먹는다.','He eats breakfast before he goes to school.','Before he goes to school he eats breakfast.','~eat after went'],
 ['내 여동생은 거실에서 책을 읽고 있다.','My sister is reading a book in the living room.','~reads on are'],
 ['나는 이 문제를 푸는 방법을 모른다.','I do not know how to solve this problem.','~does what solved'],
 ['우리는 일요일마다 함께 자전거를 탄다.','We ride our bikes together every Sunday.','Every Sunday we ride our bikes together.','~rode Monday at'],
 ['그녀는 나에게 작은 선물을 주었다.','She gave me a small gift.','~gives big to'],
 ['나는 그 소식을 듣고 매우 기뻤다.','I was very happy to hear the news.','~am hearing sad'],
 ['우리는 비가 와서 집에 머물렀다.','We stayed at home because it was raining.','Because it was raining we stayed at home.','~stay sunny in'],
 ['그는 어제 숙제를 끝내지 못했다.','He could not finish his homework yesterday.','Yesterday he could not finish his homework.','~can finished tomorrow'],
 ['나는 점심으로 샌드위치를 먹고 싶다.','I want to eat a sandwich for lunch.','~ate at wants'],
 ['이 버스는 기차역으로 간다.','This bus goes to the train station.','~go from airport'],
 ['내가 가장 좋아하는 계절은 봄이다.','My favorite season is spring.','~summer are your'],
 ['그들은 방을 청소하기 위해 일찍 도착했다.','They arrived early to clean the room.','~arrive cleaned late'],
 ['나는 그 책을 다시 읽고 싶다.','I want to read that book again.','~reading wanted this'],
 ['그녀는 우리에게 영어로 이야기를 들려주었다.','She told us a story in English.','~tell on them'],
 ['우리는 내일 아침 일찍 떠날 것이다.','We will leave early tomorrow morning.','Tomorrow morning we will leave early.','~left yesterday leaves'],
 ['이 상자는 내가 들기에 너무 무겁다.','This box is too heavy for me to lift.','~light lifting are'],
 ['나는 주말에 가족과 시간을 보낸다.','I spend time with my family on weekends.','On weekends I spend time with my family.','~spent at your'],
 ['그는 나보다 더 빨리 달릴 수 있다.','He can run faster than I can.','~runs slow then'],
 ['나는 그녀가 어디에 사는지 알고 있다.','I know where she lives.','~live what knows'],
 ['우리는 버스를 놓치지 않으려고 서둘렀다.','We hurried so we would not miss the bus.','~hurry will train'],
 ['그녀는 학교에서 새로운 친구를 사귀었다.','She made a new friend at school.','At school she made a new friend.','~makes old in'],
 ['나는 잠자기 전에 이를 닦는다.','I brush my teeth before going to bed.','Before going to bed I brush my teeth.','~brushes after went'],
 ['그는 우리와 함께 저녁을 먹고 싶어 한다.','He wants to have dinner with us.','~want had them'],
 ['나는 지난 토요일에 도서관에 갔다.','I went to the library last Saturday.','Last Saturday I went to the library.','~go next on'],
 ['우리는 그 질문에 대답할 수 없었다.','We could not answer the question.','~can answered this'],
 ['그녀는 내가 문을 여는 것을 도와주었다.','She helped me open the door.','~helps opens window']
];
export const tokenize=s=>String(s).normalize('NFKC').replace(/[’‘]/g,"'").replace(/[.!?,]/g,'').trim().split(/\s+/).map(x=>x.toLowerCase());
const displayTokens=s=>String(s).normalize('NFKC').replace(/[’‘]/g,"'").replace(/[.!?,]/g,'').trim().split(/\s+/);
const signature=a=>[...a].sort().join('|');
export const QUESTIONS=[...short.map((r,i)=>({id:'n'+(i+1),mode:'normal',ko:r[0],en:r[1],answers:r.slice(1),extra:[]})),...long.map((r,i)=>({id:'h'+(i+1),mode:'hard',ko:r[0],en:r[1],answers:r.slice(1).filter(s=>!s.startsWith('~')),extra:r.find(s=>s.startsWith('~'))?.slice(1).split(' ')||[]}))].filter(q=>{const m=MODES[q.mode],t=tokenize(q.en);return t.length>=m.min&&t.length<=m.max;});
export function validate(q){const a=tokenize(q.en),m=MODES[q.mode];return a.length>=m.min&&a.length<=m.max&&q.answers.every(s=>signature(tokenize(s))===signature(a))&&(q.mode==='normal'||q.extra.length===3&&new Set(q.extra).size===3&&q.extra.every(x=>!a.includes(x)));}
export function shuffle(a,random=Math.random){a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
// Source mode is only a sentence-length classification, not a gameplay filter.
const hintWords=new Set('a an the of to in on at for from with by as and or but i you he she it we they my your his her our their this that these those'.split(' '));
const grammarWords=new Set('am is are was were be been being do does did has have had can could will would shall should may might must not'.split(' '));
const fallbackExtras=['volcano','microscope','submarine','penguin','satellite','cactus','telescope','accordion','tornado','sculpture','parachute','glacier'];
function missingPositions(q,words,limit,random){
 const tokens=tokenize(q.en),head=tokenize(q.headword||'').join(' '),count=Math.min(limit,words.length);
 if(count===words.length)return words.map((_,i)=>i);
 // Heuristic priority: JINI headword, auxiliaries and content words; use seeded random ties.
 return shuffle(words.map((_,i)=>i),random).sort((a,b)=>priority(b)-priority(a)).slice(0,count).sort((a,b)=>a-b);
 function priority(i){const w=tokens[i];return head&&(w===head||[head+'s',head+'es',head+'ed',head+'ing'].includes(w))?4:grammarWords.has(w)?3:hintWords.has(w)?1:2;}
}
export function createPuzzle(q,mode,random=Math.random){
 const m=MODES[mode],words=displayTokens(q.en),positions=missingPositions(q,words,m.selectMax,random),missing=new Set(positions),slots=words.map((word,i)=>missing.has(i)?null:word);
 const selected=positions.map(i=>words[i]),used=new Set(tokenize(q.en)),extras=[];
 if(m.extra){for(const w of [...(q.extra||[]),...shuffle(fallbackExtras,random)]){const token=w.toLowerCase();if(!used.has(token)&&!extras.some(x=>x.toLowerCase()===token)){extras.push(w);if(extras.length===m.extra)break;}}}
 let tiles=shuffle([...selected,...extras].map((word,id)=>({id,word:word.toLowerCase()==='i'?'I':word})),random);
 if(tiles.slice(0,selected.length).map(t=>t.word.toLowerCase()).join(' ')===selected.map(w=>w.toLowerCase()).join(' ')){const j=tiles.findIndex((t,i)=>i>0&&t.word.toLowerCase()!==tiles[0].word.toLowerCase());if(j>0)[tiles[0],tiles[j]]=[tiles[j],tiles[0]];}
 return {q,tiles,slots,positions,needed:positions.length};
}
export function createRound(mode,random=Math.random,pool=QUESTIONS){
 if(!MODES[mode])throw Error('Invalid mode');
 const deck=shuffle(pool.filter(q=>{const n=tokenize(q.en).length;return n>=3&&n<=10;}),random);
 if(!deck.length)throw Error('Empty question pool');
 let index=0,score=0,words=0,combo=0,best=0,feverHits=0,wrong=0,done=false;const records=[];
 function next(){const q=deck[index];return q?createPuzzle(q,mode,random):null;}
 let current=next();
 return {get current(){return current;},get state(){return {score,words,combo,best,feverHits,wrong,index,done,records:[...records]};},
 submit(ids){
  if(done||!current||ids.length!==current.needed||new Set(ids).size!==ids.length)return {valid:false};
  const chosen=ids.map(id=>current.tiles.find(t=>t.id===id));if(chosen.some(t=>!t))return {valid:false};
  let j=0;const full=current.slots.map(w=>w===null?chosen[j++].word:w),answer=tokenize(full.join(' ')).join(' '),q=current.q;
  const accepted=q.answers.find(s=>tokenize(s).join(' ')===answer);
  if(!accepted){wrong++;combo=0;return {valid:true,ok:false};}
  score++;words+=current.needed;combo++;best=Math.max(best,combo);if(isFever(combo))feverHits++;
  records.push({id:q.id,correct:true,answer:full.join(' ')});index++;current=next();if(!current)done=true;return {valid:true,ok:true,q,answer:accepted};
 },
 skip(){if(done||!current)return false;records.push({id:current.q.id,correct:false});combo=0;index++;current=next();if(!current)done=true;return true;},
 breakdown(aborted=false){return alchemistReward({score,words,best,feverHits},mode,!aborted);},reward(aborted=false){return alchemistReward({score,words,best,feverHits},mode,!aborted).amount;}};
}
