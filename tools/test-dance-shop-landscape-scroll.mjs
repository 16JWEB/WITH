import assert from 'node:assert/strict';
import fs from 'node:fs';
const source=fs.readFileSync('world/index.html','utf8');
const start=source.indexOf('  function bindLandscapeCatalogScroll(catalog,isActive){');
const end=source.indexOf(' function mountMotion(){',start);
assert(start>=0&&end>start);
let landscape=true;
const bind=new Function('matchMedia',source.slice(start,end)+';return bindLandscapeCatalogScroll;')(()=>({get matches(){return landscape;}}));
class List extends EventTarget {
  scrollHeight=420;clientHeight=150;scrollTop=0;
}
const list=new List();let active=true;bind(list,()=>active);
function touch(type,x,y,touches=1) {
  const e=new Event(type,{cancelable:true,bubbles:true});const t={identifier:1,clientX:x,clientY:y};
  Object.defineProperties(e,{touches:{value:touches?[t]:[]},changedTouches:{value:[t]}});
  list.dispatchEvent(e);return e;
}
touch('touchstart',30,140);assert.equal(touch('touchmove',30,65).defaultPrevented,true);assert.equal(list.scrollTop,75);
assert.equal(touch('touchend',30,65,0).defaultPrevented,true);
touch('touchstart',30,65);touch('touchmove',30,90);touch('touchend',30,90,0);assert.equal(list.scrollTop,50);
touch('touchstart',30,100);assert.equal(touch('touchend',30,100,0).defaultPrevented,false,'tap remains usable');
touch('touchstart',30,100);touch('touchmove',90,90);assert.equal(list.scrollTop,50,'horizontal gesture not a vertical scroll');
landscape=false;touch('touchstart',30,140);assert.equal(touch('touchmove',30,65).defaultPrevented,false);assert.equal(list.scrollTop,50,'portrait untouched');
landscape=true;active=false;touch('touchstart',30,140);touch('touchmove',30,65);assert.equal(list.scrollTop,50,'inactive tab untouched');
assert(source.includes("if(!adminWorld){motionDialog.classList.add('public-dance-scroll');bindLandscapeCatalogScroll"));
assert(source.includes('public-dance-scroll[data-motion-tab=dance] .with-motion-panel>[data-list] *{touch-action:none!important}'));
console.log('PASS shared touch scrolling, swipe suppression, tap, portrait, inactive tab, official shop wiring');
