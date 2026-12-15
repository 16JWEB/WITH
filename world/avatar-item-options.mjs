import {ROYAL_FAN_ITEM,ROYAL_FAN_STYLES,royalFanStyle} from './royal-fan-selection.mjs?v=1';

const colorSwatch=(id,short,color)=>Object.freeze({id,short,color,label:ROYAL_FAN_STYLES[id]});
const configs=Object.freeze(Object.assign(Object.create(null),{
 [ROYAL_FAN_ITEM]:Object.freeze({
  choices:Object.freeze([colorSwatch('classic','기본','#bd9132'),colorSwatch('black_lacquer','A','#21191d'),colorSwatch('jade_nacre','B','#16464d')]),
  read:state=>royalFanStyle(state?.royalFanStyle),
  write:(state,style)=>({...state,royalFanStyle:royalFanStyle(style)}),
 }),
}));
export const itemColorOptions=id=>configs[id]??null;
