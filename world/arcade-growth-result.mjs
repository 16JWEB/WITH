// Shared completed-game result contract. No experience or quest rewards are granted here.
import {PLAY_BONUS_GAMES} from './game-play-bonus.js?v=2';
export const GROWTH_MODES=Object.freeze(['normal','hard','hell']);
export const DAILY_MIN_ACCURACY_PERCENT=10;
export const meetsDailyAccuracy=p=>!!p&&p.correct/p.attempted>=DAILY_MIN_ACCURACY_PERCENT/100;
const nonnegative=n=>Number.isSafeInteger(n)&&n>=0;
export function normalizeGamePerformance(value){
 if(!value||!nonnegative(value.correct)||!nonnegative(value.attempted)||value.correct<1||value.attempted<value.correct)return null;
 return {correct:value.correct,attempted:value.attempted,accuracy:Math.round(100*(value.correct/value.attempted))};
}
export function growthGameResult(receipt){
 if(!receipt||receipt.kind!=='game-play'||!PLAY_BONUS_GAMES.includes(receipt.game)||!GROWTH_MODES.includes(receipt.mode)||typeof receipt.id!=='string'||!nonnegative(receipt.createdAt))return null;
 const p=normalizeGamePerformance(receipt.performance);if(!p)return null;
 return {id:receipt.id,actor:'player',game:receipt.game,mode:receipt.mode,createdAt:receipt.createdAt,...p,qualifiesDaily:meetsDailyAccuracy(p)};
}
export function growthResults(receipts,{since=0,until=Number.MAX_SAFE_INTEGER}={}){
 if(!nonnegative(since)||!nonnegative(until)||since>=until)throw Error('invalid result range');
 return receipts.map(growthGameResult).filter(r=>r&&r.createdAt>=since&&r.createdAt<until).sort((a,b)=>a.createdAt-b.createdAt||a.id.localeCompare(b.id));
}
