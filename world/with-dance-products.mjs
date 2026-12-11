// Dance shop policy. Only QA-approved releases may be sold.
export const DANCE_PRICE=2000;
export const DANCE_PRODUCTS=Object.freeze({
 firestarter:Object.freeze({name:'FIRESTARTER',price:DANCE_PRICE,released:false}),
 arrest:Object.freeze({name:'You’re Under Arrest',price:DANCE_PRICE,released:false}),
 arrest2:Object.freeze({name:'체포당했어',price:DANCE_PRICE,released:false})
});
export const danceProduct=id=>Object.hasOwn(DANCE_PRODUCTS,id)?DANCE_PRODUCTS[id]:null;
export const canPurchaseDance=id=>danceProduct(id)?.released===true;
