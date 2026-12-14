// Every active registered dance is sold by default. Retired IDs remain for existing receipts.
export const DANCE_PRICE=2000;
const activeDance=name=>Object.freeze({name,price:DANCE_PRICE,released:true});
export const DANCE_PRODUCTS=Object.freeze({
 firestarter:activeDance('FIRESTARTER'),
 arrest:Object.freeze({name:'You’re Under Arrest',price:DANCE_PRICE,released:false,retired:true}),
 arrest2:activeDance('체포')
});
export const danceProduct=id=>Object.hasOwn(DANCE_PRODUCTS,id)?DANCE_PRODUCTS[id]:null;
export const canPurchaseDance=id=>danceProduct(id)?.released===true;
