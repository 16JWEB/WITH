// Paid variants are additional cosmetics; existing inventory remains free.
export const PAID_FASHION_ITEMS=Object.freeze([
 Object.freeze({id:'fashion-lavender-hat',slot:'head',name:'라벤더 산타 모자',shortName:'라벤더 모자',icon:'💜',description:'기존 산타 모자의 곡면과 움직이는 방울을 유지한 라벤더 컬러.',price:300,color:0x9c82c8,trim:0xf5e9ff}),
 Object.freeze({id:'fashion-ivory-hat',slot:'head',name:'아이보리 산타 모자',shortName:'아이보리 모자',icon:'🤍',description:'따뜻한 아이보리 원단과 샴페인 색상의 테두리.',price:300,color:0xe7d5ae,trim:0xfff7e6})
]);
// The existing two free seasonal items are not converted to paid ownership.
export const CHARACTER_FASHION_PRICES=Object.freeze({'elsa-hair':800,'elsa-dress':600,'elsa-cape':400,'elsa-shoes':200,'pikachu-outfit':1000,'pikachu-tail':500,'mojiri-hair':500,'mojiri-marker':200,'mojiri-top':600,'mojiri-bottom':400,'mojiri-feet':300,'gamst-goggles':1000,'gamst-watergun':500,'moon-hair':500,'moon-wand':600,'moon-blouse':400,'moon-skirt':300,'moon-boots':200,'royal-hat':500,'royal-robe':800,'royal-shoes':200,'royal-fan':1000});
export const PAID_FASHION_PRICES=Object.freeze({...CHARACTER_FASHION_PRICES,...Object.fromEntries(PAID_FASHION_ITEMS.map(p=>[p.id,p.price]))});
// Moon cosmetics are now available in both public and test shops.
export const TEST_ONLY_FASHION=id=>typeof id==='string'&&id.startsWith('royal-');
export const PURCHASABLE_SETS=Object.freeze({'royal-preview-set':Object.freeze(['royal-hat','royal-robe','royal-shoes','royal-fan']),'gamst-preview-set':Object.freeze(['gamst-goggles','gamst-watergun']),'moon-preview-set':Object.freeze(['moon-hair','moon-wand','moon-blouse','moon-skirt','moon-boots']),'elsa-preview-set':Object.freeze(['elsa-hair','elsa-dress','elsa-cape','elsa-shoes']),'pikachu-preview-set':Object.freeze(['pikachu-outfit','pikachu-tail']),'mojiri-preview-set':Object.freeze(['mojiri-hair','mojiri-marker','mojiri-top','mojiri-bottom','mojiri-feet'])});
export const fashionPurchaseParts=id=>PURCHASABLE_SETS[id]||(Object.hasOwn(PAID_FASHION_PRICES,id)?[id]:null);
export const paidFashion=id=>typeof id==='string'&&Object.hasOwn(PAID_FASHION_PRICES,id);
export const fashionOwned=(id,owned)=>!paidFashion(id)||owned.has(id);

// Public shop and administrator wallet use separate existing receipt stores.
export const FASHION_PURCHASES_ENABLED=true;
