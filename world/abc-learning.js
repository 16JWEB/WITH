// Local learning records; mode and environment remain separate from coin receipts.
export const LETTERS='ABCDEFGHIJKLMNOPQRSTUVWXYZ';
export const LEARNING_MODES=['practice','normal','hard','hell'];
const blank=()=>({perfect:0,good:0,miss:0,wrong:0,practice:0,timed:0,absMs:0});
export function mastery(r={}){const hit=(r.perfect||0)+(r.good||0)+(r.practice||0),total=hit+(r.miss||0)+(r.wrong||0),accuracy=total?Math.round(100*hit/total):null;
 const weak=total>0&&((r.miss||0)+(r.wrong||0)>0&&accuracy<80||((r.timed||0)>=3&&(r.perfect||0)/(r.timed||1)<.5));
 return {hit,total,accuracy,weak,label:!total?'미학습':weak?'복습 필요':hit>=5&&accuracy>=90?'숙련':hit>=3&&accuracy>=80?'익숙함':'학습 중',meanMs:r.timed?Math.round(r.absMs/r.timed):null};}
export function createLearningStore({storage,publicRelease=false}){const key='WITH.abc-learning.v1.'+(publicRelease?'world':'admin');
 function read(){const raw=storage().getItem(key);if(!raw)return {modes:{},runs:[]};const value=JSON.parse(raw);if(!value||typeof value.modes!=='object'||!Array.isArray(value.runs))throw Error('invalid learning data');return value;}
 function save(id,mode,rows){if(!LEARNING_MODES.includes(mode)||typeof id!=='string'||!id||!Array.isArray(rows)||rows.length!==26)return false;const state=read();if(state.runs.includes(id))return true;
 const next={...(state.modes[mode]||{})};for(let j=0;j<26;j++){const row=rows[j];if(!row||row.key!==LETTERS[j]||!['perfect','good','miss','practice'].includes(row.kind)||!Number.isSafeInteger(row.wrong)||row.wrong<0||row.wrong>1000000||((mode==='practice')!==(row.kind==='practice')))return false;
 const timed=row.kind==='perfect'||row.kind==='good';if(timed&&(!Number.isFinite(row.errorMs)||Math.abs(row.errorMs)>1000))return false;
 const old={...blank(),...next[row.key]};old[row.kind]++;old.wrong+=row.wrong;if(timed){old.timed++;old.absMs+=Math.abs(row.errorMs);}next[row.key]=old;}
 state.modes[mode]=next;state.runs=[...state.runs.slice(-127),id];storage().setItem(key,JSON.stringify(state));return true;}
 function rows(mode){const state=read(),data=state.modes[mode]||{};return [...LETTERS].map(key=>({key,...blank(),...data[key],...mastery(data[key])}));}
 return {save,rows};}
