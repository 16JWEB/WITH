import {normalizeCheckpoint} from './world-checkpoint.js?v=2-floor';
import {HOUSING_BASE_SHELL_HALF} from './housing-expansion.mjs?v=2';
export const HOUSING_HOME_PRICE=1000;
export const HOUSING_HOME_RECEIPT='shop:housing-home-v1:east-south';
export const HOUSING_HOME_ADOPTION='housing-home-adoption-v1:east-south';
export function isLegacyHousingResident(raw){
 const p=normalizeCheckpoint(raw);
 // An actual saved walkable pose is evidence. A pending/null transition or a URL alone is not.
 return p?.map==='christmas'&&p.house==='east-south'&&p.housingFloor!==2&&!!p.position&&
  Math.abs(p.position.x)<=HOUSING_BASE_SHELL_HALF-1&&Math.abs(p.position.z)<=HOUSING_BASE_SHELL_HALF-1;
}
