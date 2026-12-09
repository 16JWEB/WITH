// Shared arcade reward policy. Only actual successful answers can earn fever coins.
export const COMBO_TIERS=Object.freeze([[5,2],[10,5],[20,10],[30,15],[50,30],[100,70]].map(Object.freeze));
export const isFever=combo=>Number.isSafeInteger(combo)&&combo>=10&&combo%10<5;
export function rewardBreakdown(score,best,feverHits,rate,completed=true){
 if(!completed)return {base:0,comboBonus:0,feverBonus:0,amount:0};
 if(![score,best,feverHits].every(n=>Number.isSafeInteger(n)&&n>=0)||best>score||feverHits>score||!Number.isFinite(rate)||rate<0)throw Error('Invalid reward stats');
 const base=Math.floor(score*rate+1e-9),comboBonus=COMBO_TIERS.reduce((n,[threshold,coins])=>best>=threshold?coins:n,0),feverBonus=Math.floor(feverHits*rate+1e-9);
 return {base,comboBonus,feverBonus,amount:base+comboBonus+feverBonus};
}
export const rewardText=r=>'기본 '+r.base+' · 콤보 +'+r.comboBonus+' · 피버 +'+r.feverBonus;
