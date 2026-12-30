import assert from 'node:assert/strict';
import {migrateFaceSlots,hasLegacyFaceSlots} from '../world/avatar-face-slots.mjs';
import {GAMST_ITEMS} from '../world/gamst-costume-admin.js';
import {MOJIRI_MARKER,MOJIRI_HAIR} from '../world/mojiri-hair-admin.js';
import {fashionCatalog,fittingVisible,fittingToggle,FASHION_CATEGORIES,fashionCategoryProducts,FASHION_PRICES} from '../world/with-fashion-shop-admin.js';
import {AVATAR_SETS,equipOwnedSet,toggleOwnedSet} from '../world/avatar-set-shortcuts.js';
const goggles=GAMST_ITEMS[0],mouth=MOJIRI_MARKER,hat={id:'santa-hat',slot:'head'},markerLegacy={head:goggles.id,face:mouth.id,neck:'winter-scarf'};
assert.equal(goggles.slot,'face');assert.equal(mouth.slot,'face2');
assert.deepEqual(migrateFaceSlots(markerLegacy),{face:goggles.id,face2:mouth.id,neck:'winter-scarf'});
assert.equal(markerLegacy.head,goggles.id);assert(hasLegacyFaceSlots(JSON.stringify(markerLegacy)));
const current={head:hat.id,face:goggles.id,face2:mouth.id};assert.equal(migrateFaceSlots(current),current);
let state=fittingToggle(fittingToggle({head:hat.id},goggles),mouth);assert.deepEqual(state,current);assert(fittingVisible(goggles,state)&&fittingVisible(mouth,state)&&fittingVisible(hat,state));
assert.deepEqual(fittingToggle(state,mouth),{head:hat.id,face:goggles.id});
assert.deepEqual(fittingToggle(state,goggles),{head:hat.id,face2:mouth.id});
const items=[...GAMST_ITEMS,MOJIRI_HAIR,mouth,{id:'mojiri-top',slot:'top'},{id:'mojiri-bottom',slot:'bottom'},{id:'mojiri-feet',slot:'feet'}];
const cat=fashionCatalog(items);assert(FASHION_CATEGORIES.some(([k,label])=>k==='face'&&label==='얼굴1'));assert(FASHION_CATEGORIES.some(([k,label])=>k==='face2'&&label==='얼굴2'));
assert.deepEqual(fashionCategoryProducts(cat,'face').map(x=>x.id),[goggles.id]);assert.deepEqual(fashionCategoryProducts(cat,'face2').map(x=>x.id),[mouth.id]);
assert.equal(FASHION_PRICES[goggles.id],1000);assert.equal(FASHION_PRICES[mouth.id],200);
for(const [id,other] of [['gamst','face2'],['mojiri','face']]){
 const set=AVATAR_SETS.find(s=>s.id===id),r=equipOwnedSet(current,set,items,()=>true);assert(r);assert.equal(r.equipped[other],current[other]);assert.equal(r.equipped.face,goggles.id);assert.equal(r.equipped.face2,mouth.id);assert.equal(toggleOwnedSet(r.equipped,set,items,()=>true).equipped[other],current[other]);assert(cat.some(x=>x.id===id+'-preview-set'));
}
console.log('PASS face-slot migration, independent fitting, category, unchanged prices, set shortcuts');
