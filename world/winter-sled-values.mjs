// One round replaces exactly four of the sixty existing pickups.
export const SLED_COIN_COUNT=60;
export const SLED_SPECIAL_VALUES=Object.freeze([10,10,50,100]);
export const SLED_RAW_REWARD_CAP=SLED_COIN_COUNT-SLED_SPECIAL_VALUES.length+SLED_SPECIAL_VALUES.reduce((sum,v)=>sum+v,0);
export const SLED_PAYOUT_RATE=.5;
export const SLED_REWARD_CAP=Math.floor(SLED_RAW_REWARD_CAP*SLED_PAYOUT_RATE);
export function assignSledValues(coins,random){
 if(coins.length!==SLED_COIN_COUNT)throw Error('unexpected sled coin count');
 const slots=coins.map((_,i)=>i);
 for(const [i,value] of SLED_SPECIAL_VALUES.entries()){
  const j=i+Math.floor(random()*(slots.length-i));[slots[i],slots[j]]=[slots[j],slots[i]];
  coins[slots[i]].value=value;
 }
}
