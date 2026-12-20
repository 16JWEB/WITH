// Only a validated spend receipt unlocks the next size of the canal cottage.
export const HOUSING_UPGRADES=Object.freeze([
 Object.freeze({from:100,to:150,price:1000}),Object.freeze({from:150,to:200,price:2000}),Object.freeze({from:200,to:300,price:3000})
]);
export const HOUSING_TIERS=Object.freeze([100,...HOUSING_UPGRADES.map(s=>s.to)]);
export const housingRatio=tier=>HOUSING_TIERS.includes(tier)?Math.sqrt(tier/100):1;
export const HOUSING_BASE_SHELL_HALF=12;
export const housingShellHalf=tier=>HOUSING_BASE_SHELL_HALF*housingRatio(tier);
export const HOUSING_WINDOW_PRICE=500;
