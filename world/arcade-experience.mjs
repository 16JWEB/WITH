// Arcade experience uses the same player profile store as the growth UI branch.
import {createPlayerProfileStore} from './player-profile.mjs';
import {normalizeGamePerformance,GROWTH_MODES} from './arcade-growth-result.mjs?v=1';
export const ARCADE_EXP_RATES=Object.freeze({
 'word-catch':Object.freeze([30,40,50]),
 'word-alchemist':Object.freeze([60,90,120]),
 'word-matching':Object.freeze([20,30,40]),
 'drop-the-beat':Object.freeze([3,5,7])
});
export function arcadeExp(result){
 const rate=ARCADE_EXP_RATES[result?.game]?.[GROWTH_MODES.indexOf(result?.mode)],p=normalizeGamePerformance(result);
 if(result?.actor!=='player'||!p||!rate||typeof result.id!=='string'||!result.id.startsWith('game-play-v1:'+result.game+':'))return 0;
 const tenths=p.correct*rate;return Number.isSafeInteger(tenths)?Math.floor(tenths/10):0;
}
export function createArcadeExperience({storage,admin=false,canAccess=()=>true,locks=globalThis.navigator?.locks}){
 const store=createPlayerProfileStore({storage,admin,canAccess});
 function apply(result){const amount=arcadeExp(result);if(!amount)return 0;
 return store.award({id:'arcade-exp:'+result.id,amount,actor:'player'}).awarded;}
 function award(result){return locks?.request?locks.request(store.key,()=>apply(result)):Promise.resolve().then(()=>apply(result));}
 return {award,read:store.read};
}
