// Paid variants are additional cosmetics; existing inventory remains free.
export const PAID_FASHION_ITEMS=Object.freeze([
 Object.freeze({id:'fashion-lavender-hat',slot:'head',name:'라벤더 산타 모자',shortName:'라벤더 모자',icon:'💜',description:'기존 산타 모자의 곡면과 움직이는 방울을 유지한 라벤더 컬러.',price:260,color:0x9c82c8,trim:0xf5e9ff}),
 Object.freeze({id:'fashion-ivory-hat',slot:'head',name:'아이보리 산타 모자',shortName:'아이보리 모자',icon:'🤍',description:'따뜻한 아이보리 원단과 샴페인 색상의 테두리.',price:320,color:0xe7d5ae,trim:0xfff7e6})
]);
export const PAID_FASHION_PRICES=Object.freeze(Object.fromEntries(PAID_FASHION_ITEMS.map(p=>[p.id,p.price])));
export const paidFashion=id=>typeof id==='string'&&Object.hasOwn(PAID_FASHION_PRICES,id);
export const fashionOwned=(id,owned)=>!paidFashion(id)||owned.has(id);

// Preview-only phase; keep receipts and catalog prices intact for later reactivation.
export const FASHION_PURCHASES_ENABLED=false;
