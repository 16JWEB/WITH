// Inventory set shortcuts. Only real, owned catalog items are equipped.
export const AVATAR_SETS=Object.freeze([
 {id:'royal',name:'임금님 세트',parts:['royal-hat','royal-robe','royal-shoes','royal-fan']},
 {id:'christmas',name:'크리스마스 세트',parts:['santa-hat','winter-scarf']},
 {id:'pikachu',name:'피카츄 세트',parts:['pikachu-outfit','pikachu-tail']},
 {id:'elsa',name:'엘사 세트',parts:['elsa-hair','elsa-dress','elsa-cape','elsa-shoes']},
 {id:'moon',name:'세일러문 세트',parts:['moon-hair','moon-wand','moon-blouse','moon-skirt','moon-boots']},
 {id:'gamst',name:'감스트 우사기 세트',parts:['gamst-goggles','gamst-watergun']},
 {id:'mojiri',name:'모지리 세트',parts:['mojiri-hair','mojiri-marker','mojiri-top','mojiri-bottom','mojiri-feet']}
].map(v=>Object.freeze({...v,parts:Object.freeze(v.parts)})));
const clothingSlots=['costume','head','face','face2','neck','top','bottom','back','feet'];
export function ownedSetParts(set,items,isOwned){return set.parts.map(id=>items.find(item=>item.id===id)).filter(item=>item&&(clothingSlots.includes(item.slot)||(['gamst','moon','royal'].includes(set.id)&&item.slot==='hands'))&&isOwned(item.id));}
export function equipOwnedSet(state,set,items,isOwned){
 const parts=ownedSetParts(set,items,isOwned);
 if(!parts.length)return null;
 const next={...state};
 // A set shortcut replaces clothing from other sets, without changing unrelated effects/accessories.
 for(const slot of clothingSlots){if(set.id==='gamst'&&slot==='face2'||set.id==='mojiri'&&slot==='face')continue;delete next[slot];}
 if(['gamst-watergun','moon-wand','royal-fan'].includes(next.hands)||['gamst','moon','royal'].includes(set.id))delete next.hands;
 for(const item of parts)next[item.slot]=item.id;
 return {equipped:next,count:parts.length,total:set.parts.length};
}

/** An active shortcut removes only its own equipped parts. Other slots survive. */
export function toggleOwnedSet(state,set,items,isOwned,isActive=item=>state[item.slot]===item.id){
 const parts=ownedSetParts(set,items,isOwned);
 if(!parts.length)return null;
 if(!parts.every(isActive))return {...equipOwnedSet(state,set,items,isOwned),removed:false};
 const next={...state};
 for(const item of parts)if(next[item.slot]===item.id)delete next[item.slot];
 return {equipped:next,count:parts.length,total:set.parts.length,removed:true};
}
