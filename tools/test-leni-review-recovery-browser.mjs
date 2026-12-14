import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import fs from 'node:fs/promises';
const origin='http://127.0.0.1:8765';
const key=process.env.WITH_LENI_REVIEW_KEY;
assert.match(key??'',/^[A-Za-z0-9_-]{43}$/);
const fixturePin='2031',fixtureHash=createHash('sha256').update(fixturePin).digest('hex');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const ctx=await browser.newContext({viewport:{width:412,height:820},isMobile:true,hasTouch:true});
 const html=await fs.readFile('index.html','utf8'),errors=[];
 assert.match(html,/if\(hex==='[a-f0-9]{64}'\)\{unlocked=true;/);
 // Only the loopback test substitutes a known fixture PIN. Never access live accounts.
 await ctx.route(/http:\/\/127\.0\.0\.1:8765\/(?:\?[^#]*)?$/,r=>r.fulfill({contentType:'text/html',body:html.replace(/if\(hex==='[a-f0-9]{64}'\)\{unlocked=true;/,`if(hex==='${fixtureHash}'){unlocked=true;`)}));
 await ctx.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**',async r=>{
  const f=new URL(r.request().url()).pathname.split('three@0.170.0/')[1];
  return r.fulfill({contentType:'application/javascript',body:await fs.readFile('node_modules/three/'+f)});
 });
 const p=await ctx.newPage();
 p.on('pageerror',e=>errors.push(e.message));
 const pin=async p=>{
  await p.locator('#adminPin').fill(fixturePin);
  await p.locator('#adminSubmit').click();
  const f=p.frameLocator('#adminWorldSlot iframe');
  const panel=f.locator('#localPmxPanel');
  await panel.getByRole('button',{name:'캐릭터 테스트',exact:true}).click({timeout:120000});
  return panel;
 };
 let requests=0;
 p.on('request',r=>{if(/Leni-[AB]-review-v1\.bin/.test(r.url()))requests++;});
 // User's reported case: enter normally, log in, tap a variant, and there is no fragment.
 await p.goto(origin+'/#admin-world');
 assert.equal(await p.evaluate(()=>window.withLeniReviewKey(window)), '');
 let panel=await pin(p);
 await panel.getByRole('button',{name:'부분구성',exact:true}).click({timeout:90000});
 const form=panel.locator('#leniReviewUnlock');
 await form.waitFor();
 assert.equal(requests,0);
 await form.getByLabel('레니 비교 코드',{exact:true}).fill('invalid');
 await form.getByRole('button',{name:'비교 열기'}).click();
 assert.match(await panel.getByRole('status').textContent(),/전체를 복사/);
 await form.getByLabel('레니 비교 코드',{exact:true}).fill('https://16jweb.github.io/WITH/#admin-world:leni:'+key);
 await form.getByRole('button',{name:'비교 열기'}).click();
 await panel.locator('xpath=self::*[@data-leni-variant="A"]').waitFor({timeout:100000});
 assert.equal(await form.isHidden(),true);
 assert.equal(await p.evaluate(()=>localStorage.getItem('with.admin.leni-review.v1')?.length),43);
 await p.close();
 const reopened=await ctx.newPage(); // no fragment and no sessionStorage recovery
 await reopened.goto(origin+'/#admin-world');
 panel=await pin(reopened);
 await panel.getByRole('button',{name:'전체구성',exact:true}).click({timeout:90000});
 await panel.locator('xpath=self::*[@data-leni-variant="B"]').waitFor({timeout:100000});
 assert.equal(await panel.locator('#leniReviewUnlock').isHidden(),true);
 assert.deepEqual(errors,[]);
 await reopened.close();
 const fresh=await browser.newContext({viewport:{width:412,height:820},isMobile:true,hasTouch:true});
 const entry=await fresh.newPage();
 await entry.goto(origin+'/#leni='+key);
 assert.equal(new URL(entry.url()).hash,'#admin-world');
 assert.equal(await entry.locator('#adminLoginForm').isVisible(),true);
 assert.equal(await entry.evaluate(()=>window.withLeniReviewKey(window)), '');
 console.log('PASS mobile: ordinary login → paste invalid then previous link → A; new tab ordinary login → B; fresh link lands on existing login gate');
}finally{await browser.close();}
