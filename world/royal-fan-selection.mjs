// The entitlement is one royal-fan. Variants are presentation only.
export const ROYAL_FAN_ITEM='royal-fan';
export const ROYAL_FAN_DEFAULT_STYLE='black_lacquer';
export const ROYAL_FAN_OPTIONS=Object.freeze([
 Object.freeze({id:'black_lacquer',short:'A',color:'#21191d',label:'A · 흑칠 사군자'}),
 Object.freeze({id:'jade_nacre',short:'B',color:'#16464d',label:'B · 청옥 자개'}),
]);
export const ROYAL_FAN_STYLES=Object.freeze(Object.fromEntries(ROYAL_FAN_OPTIONS.map(({id,label})=>[id,label])));
export function royalFanStyle(value){
 return typeof value==='string'&&Object.hasOwn(ROYAL_FAN_STYLES,value)?value:ROYAL_FAN_DEFAULT_STYLE;
}
export function styleRoyalFan(state,style){
 return {...state,hands:ROYAL_FAN_ITEM,royalFanStyle:royalFanStyle(style)};
}
export function migrateRoyalFanState(state){
 if(!state||typeof state!=='object'||Array.isArray(state))return state;
 if(state.hands!==ROYAL_FAN_ITEM&&!Object.hasOwn(state,'royalFanStyle'))return state;
 const style=royalFanStyle(state.royalFanStyle);
 return state.royalFanStyle===style?state:{...state,royalFanStyle:style};
}
