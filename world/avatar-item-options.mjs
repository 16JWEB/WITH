import {ROYAL_FAN_ITEM,ROYAL_FAN_OPTIONS,royalFanStyle} from './royal-fan-selection.mjs?v=fan-ab-persist1';

const configs=Object.freeze(Object.assign(Object.create(null),{
 [ROYAL_FAN_ITEM]:Object.freeze({
  choices:ROYAL_FAN_OPTIONS,
  read:state=>royalFanStyle(state?.royalFanStyle),
  write:(state,style)=>({...state,royalFanStyle:royalFanStyle(style)}),
 }),
}));
export const itemColorOptions=id=>configs[id]??null;
