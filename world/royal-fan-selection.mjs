// Styles are presentation only. The entitlement remains the existing royal-fan.
export const ROYAL_FAN_ITEM='royal-fan';
export const ROYAL_FAN_STYLES=Object.freeze({
 classic:'기본 황금',
 black_lacquer:'A · 흑칠 사군자',
 jade_nacre:'B · 청옥 자개',
});
export function royalFanStyle(value){return typeof value==='string'&&Object.hasOwn(ROYAL_FAN_STYLES,value)?value:'classic';}
export function styleRoyalFan(state,style){
 return {...state,hands:ROYAL_FAN_ITEM,royalFanStyle:royalFanStyle(style)};
}
