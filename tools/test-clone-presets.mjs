import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const html=readFileSync(new URL('../world/index.html',import.meta.url),'utf8');
function slice(a,b){const start=html.indexOf(a),end=html.indexOf(b,start);assert(start>=0&&end>start);return html.slice(start,end);}
const code=slice(' const cloneSettingsKey=',' let clonePresetNotice=');
const db=new Map(),flags={tier:4,dance:false,world:true,readFail:false,writeFail:false,ownership:true,reagentReady:true};
const localStorage={getItem(k){if(flags.readFail)throw Error('read');return db.get(k)??null;},setItem(k,v){if(flags.writeFail)throw Error('quota');db.set(k,v);}};
function boot(){
 return runInNewContext(`
 let clonePreviewEnabled=true,cloneFormation=0,reagentReady=flags.reagentReady,reagentStates={leni:'learned',felix:'owned'};
 const worldAccess=()=>flags.world,cloneAvailableCount=()=>flags.tier,formationDanceLocked=()=>flags.dance;
 const cloneGroup=id=>id>=9?5:id>4?id-4:id,cloneLayoutId=(g,n)=>g===5?(n===4?10:9):g+(n===4?4:0);
 const setCloneFormation=n=>{cloneFormation=n;},syncCloneSkill=()=>{};
 ${code}
 cloneAvatarRuntime={};cloneAvatarOwnershipReady=()=>flags.ownership;cloneAvatarCatalog=()=>[{id:'royal-fan',slot:'hands'},{id:'hat',slot:'head'}];
 ({read:readClonePresets,state:readClonePresetState,store:storeClonePreset,remove:deleteClonePreset,load:loadClonePreset,normalize:normalizeCloneSettings,save:saveCloneSettings,active:()=>cloneSettings,set:v=>{cloneSettings=v;},summon:n=>{cloneFormation=n;},summoned:()=>cloneFormation,allowed:cloneCharacterAllowed,supported:cloneItemSupported,filter:filterCloneAvatar,resolved:cloneResolvedCharacter,blocked:clonePresetCharacterBlocked,presetKey:clonePresetKey,activeKey:cloneSettingsKey})
 `,{flags,localStorage});
}
let api=boot(),passed=0;
function test(name,fn){fn();passed++;console.log('PASS '+name);}
test('fresh storage and invalid indexes',()=>{assert.equal(api.read().length,5);assert(api.read().every(x=>x===null));assert(!api.store(-1));assert(!api.store(5));assert(!api.store(1.5));});
test('five independent slots, overwrite and snapshot',()=>{for(let i=0;i<5;i++){const s=api.normalize({count:i%4+1,formation:3,variants:{3:i%2}});s.layouts[s.formation-1].members[0].character='leni';api.set(s);assert(api.store(i));s.layouts[s.formation-1].members[0].character='felix';}assert(api.read().every(Boolean));assert.equal(api.read()[3].settings.count,4);assert.equal(api.read()[3].settings.layouts[6].members[0].character,'leni');assert(api.store(4));assert.equal(api.read()[4].settings.count,1);});
test('reload restores original slots and active settings',()=>{assert(api.load(3).includes('완료'));api=boot();assert.equal(api.active().count,4);assert.equal(api.active().variants[3],1);assert.equal(api.read()[0].settings.count,1);});
test('tier, dance and world gates',()=>{flags.tier=2;assert(api.load(3).includes('아직'));flags.tier=4;flags.dance=true;assert(!api.store(1));assert(!api.remove(1));assert(api.load(1).includes('없습니다'));flags.dance=false;flags.world=false;assert(!api.store(1));flags.world=true;});
test('character and item support',()=>{assert(api.allowed('leni'));assert(!api.allowed('felix'));assert(api.supported('leni',{slot:'hands',id:'royal-fan'}));assert(!api.supported('felix',{slot:'head',id:'hat'}));assert(api.supported('usagi',{slot:'head',id:'hat'}));assert(api.load(4).includes('해금'));});
test('ownership readiness prevents destructive restore',()=>{const s=api.normalize({count:2,formation:1});s.layouts[0].members[0].avatarMode='custom';s.layouts[0].members[0].avatar={hands:'royal-fan',top:'missing',head:'royal-fan'};api.set(s);assert(api.store(0));const before=db.get(api.activeKey);flags.ownership=false;assert(api.load(0).includes('준비 중'));assert.equal(db.get(api.activeKey),before);flags.ownership=true;api.summon(1);assert(api.load(0).includes('2개 제외'));assert.equal(api.active().layouts[0].members[0].avatar.hands,'royal-fan');assert.equal(Object.keys(api.active().layouts[0].members[0].avatar).length,1);assert.equal(api.summoned(),2);assert.equal(api.read()[0].settings.layouts[0].members[0].avatar.top,'missing');});
test('transient read failure preserves all slots',()=>{const before=db.get(api.presetKey);flags.readFail=true;assert(!api.state().ok);assert(!api.store(2));assert(!api.remove(2));assert(api.load(2).includes('읽기 실패'));flags.readFail=false;assert.equal(db.get(api.presetKey),before);});
test('malformed data is never silently overwritten',()=>{const before=db.get(api.presetKey);for(const broken of ['{bad','null','[]','[null,null,null,null,{}]']){db.set(api.presetKey,broken);assert(!api.state().ok);assert(!api.store(2));assert(!api.remove(2));assert.equal(db.get(api.presetKey),broken);}db.set(api.presetKey,before);});
test('quota failure preserves active settings and presets',()=>{const previous=api.active(),a=db.get(api.activeKey),p=db.get(api.presetKey);flags.writeFail=true;assert(!api.store(0));assert(!api.remove(0));assert(api.load(1).includes('기기 저장 실패'));assert.equal(api.active(),previous);assert.equal(db.get(api.activeKey),a);assert.equal(db.get(api.presetKey),p);flags.writeFail=false;});
test('delete affects only selected slot and persists',()=>{assert(api.remove(2));api=boot();assert.equal(api.read()[2],null);assert(api.read()[1]);assert(api.read()[3]);});
test('locked explicit character cannot inherit unlocked main',()=>{assert.equal(api.resolved({character:'felix'},'leni'),'usagi');assert.equal(api.resolved({character:'same'},'leni'),'leni');assert.equal(api.resolved({character:'leni'},'usagi'),'leni');});
test('avatar eligibility rejects wrong slot, unknown and unsupported items',()=>{const catalog=[{id:'royal-fan',slot:'hands'},{id:'hat',slot:'head'}];const raw={hands:'royal-fan',head:'hat',top:'hat',costume:'not-owned'};assert.equal(JSON.stringify(api.filter(raw,catalog,'leni')),JSON.stringify({hands:'royal-fan'}));assert.equal(Object.keys(api.filter(raw,catalog,'usagi')).length,2);assert.equal(Object.keys(api.filter(raw,[],'usagi')).length,0);});
test('preset restore filters incompatible fixed-character clothing without altering snapshot',()=>{const s=api.normalize({count:1,formation:1});s.layouts[0].members[0]={character:'leni',avatarMode:'custom',avatar:{head:'hat',hands:'royal-fan'}};api.set(s);assert(api.store(2));assert(api.load(2).includes('1개 제외'));assert.equal(api.active().layouts[0].members[0].avatar.head,undefined);assert.equal(api.active().layouts[0].members[0].avatar.hands,'royal-fan');assert.equal(api.read()[2].settings.layouts[0].members[0].avatar.head,'hat');});
test('same-character preset retains owned clothing for later main changes',()=>{const s=api.normalize({count:1,formation:1});s.layouts[0].members[0]={character:'same',avatarMode:'custom',avatar:{head:'hat'}};api.set(s);assert(api.store(2));assert(api.load(2).includes('완료'));assert.equal(api.active().layouts[0].members[0].avatar.head,'hat');});
console.log(passed+' clone preset regression tests passed');
