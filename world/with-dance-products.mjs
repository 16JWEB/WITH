// Every active registered dance is sold by default. Retired IDs remain for existing receipts.
export const DANCE_PRICE=2000;
export const ITSME_BUNDLE_ID='itsme-hands';
export const ITSME_BUNDLE_PRICE=3000;
export const NEON_BUNDLE_ID='neon-ab';
export const NEON_BUNDLE_PRICE=3000;
const activeDance=name=>Object.freeze({name,price:DANCE_PRICE,released:true});
export const DANCE_PRODUCTS=Object.freeze({
 [NEON_BUNDLE_ID]:Object.freeze({name:'NEON A/B 묶음',price:NEON_BUNDLE_PRICE,released:true}),
 [ITSME_BUNDLE_ID]:Object.freeze({name:'잇츠미',price:ITSME_BUNDLE_PRICE,released:true}),
 firestarter:activeDance('FIRESTARTER'),
 arrest:Object.freeze({name:'You’re Under Arrest',price:DANCE_PRICE,released:false,retired:true}),
 arrest2:activeDance('체포')
});
export const danceProduct=id=>Object.hasOwn(DANCE_PRODUCTS,id)?DANCE_PRODUCTS[id]:null;
// Public bundles use the ordinary wallet; other test dances retain the admin gate.
export const canPurchaseDance=id=>[NEON_BUNDLE_ID,ITSME_BUNDLE_ID].includes(id)&&danceProduct(id)?.released===true;
