import assert from 'node:assert/strict';
import {ROYAL_FAN_ITEM,ROYAL_FAN_DEFAULT_STYLE,ROYAL_FAN_STYLES,royalFanStyle,styleRoyalFan,migrateRoyalFanState} from '../world/royal-fan-selection.mjs';
import {fashionCatalog,FASHION_PRICES,fashionSetQuote,fittingToggle,fittingVisible} from '../world/with-fashion-shop-admin.js';
import {ROYAL_FAN_DESIGNS} from '../world/royal-fan-designs.mjs';
import {itemColorOptions} from '../world/avatar-item-options.mjs';

assert.deepEqual(Object.keys(ROYAL_FAN_STYLES),['black_lacquer','jade_nacre']);
assert.deepEqual(Object.keys(ROYAL_FAN_DESIGNS),['black_lacquer','jade_nacre']);
for(const unknown of [undefined,'','classic','toString','__proto__','other',{},[],0,null])assert.equal(royalFanStyle(unknown),ROYAL_FAN_DEFAULT_STYLE);
assert.deepEqual(itemColorOptions(ROYAL_FAN_ITEM).choices.map(({id})=>id),['black_lacquer','jade_nacre']);
const legacy=Object.freeze({hands:ROYAL_FAN_ITEM,royalFanStyle:'classic',head:'old-hat',custom:7});
assert.deepEqual(migrateRoyalFanState(legacy),{...legacy,royalFanStyle:'black_lacquer'});
assert.equal(legacy.royalFanStyle,'classic');
assert.deepEqual(migrateRoyalFanState({hands:ROYAL_FAN_ITEM}),{hands:ROYAL_FAN_ITEM,royalFanStyle:'black_lacquer'});
assert.deepEqual(migrateRoyalFanState({royalFanStyle:'classic'}),{royalFanStyle:'black_lacquer'});
for(const absent of [{},{hands:'gamst-watergun'},{royalFanStyle:'jade_nacre'},undefined,null,[]])assert.equal(migrateRoyalFanState(absent),absent);
const item={id:ROYAL_FAN_ITEM,slot:'hands',name:'황금 사군자 접부채'},prior=Object.freeze({costume:'royal-robe',hands:ROYAL_FAN_ITEM});
for(const design of Object.keys(ROYAL_FAN_STYLES)){
 const fit=styleRoyalFan(prior,design);assert.equal(fit.hands,ROYAL_FAN_ITEM);assert.equal(fit.royalFanStyle,design);assert.equal(fit.costume,prior.costume);
 assert.equal(fittingVisible(item,fit),true);
 const removed=fittingToggle(fit,item);assert.equal(removed.hands,undefined);assert.equal(removed.royalFanStyle,design);
 const restored=fittingToggle(removed,item);assert.equal(restored.hands,ROYAL_FAN_ITEM);assert.equal(restored.royalFanStyle,design);
}
assert.equal(prior.royalFanStyle,undefined);
assert.equal(FASHION_PRICES[ROYAL_FAN_ITEM],900);
assert.equal(FASHION_PRICES.black_lacquer,undefined);
assert.equal(FASHION_PRICES.jade_nacre,undefined);
const catalog=fashionCatalog([item],{allowRoyal:true});assert.equal(catalog.length,1);assert.equal(catalog[0].price,900);
assert.equal(fashionSetQuote('royal-preview-set',id=>id===ROYAL_FAN_ITEM).deduction,900);
console.log('Royal fan styles preserve one 900-WC product; strict fallback, existing bundle and retained style verified');
