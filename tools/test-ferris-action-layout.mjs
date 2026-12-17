import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {chromium} from 'playwright';
const world=await fs.readFile(new URL('../world/index.html',import.meta.url),'utf8');
function cut(first,last){const a=world.indexOf(first),b=world.indexOf(last,a+first.length);assert.ok(a>=0&&b>a,first);return world.slice(a,b);}
const css=world.match(/<style>([\s\S]*?)<\/style>/)[1];
const buttons=cut("  parkRideButton=document.createElement('button');","\n }\n function tryParkKioskTap");
const camera=cut('function parkCameraAvailable(){','\n');
const ride=cut(' function parkRideAction(){',' function requestParkRide(id)');
const exit=cut(' function requestParkExit(){',' function finishParkExit(){');
const touch=cut(' function getTouchInteraction(){','\nfunction tryBenchTap(e)');
const html=`<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}</style><main><div id="stage"><div id="touchControls"><button id="joystick">이동</button><button id="touchInteract" hidden>상호작용</button><button id="touchJump">점프</button><button id="touchDash">대시</button></div><canvas></canvas></div></main>
<script>
const stage=document.querySelector('#stage'),canvas=document.querySelector('canvas'),touchInteract=document.querySelector('#touchInteract'),touchInteractionMedia=matchMedia('(any-pointer:coarse)');
let parkRideButton,parkViewButton,rideState={id:'wheel',phase:'riding',index:2,age:9,cameraBefore:{distance:7}},distance=7,viewDistance=7,yaw=0,viewYaw=0,pitch=0,viewPitch=0,actualCameraDistance=7,towerMode="ground",doorTransition=false,pendingRide=null,canUseDoor=()=>false;
const parkRides={requestDock:(...args)=>(window.dockArgs=args,true),release:(id)=>window.released=id,cabinView:true},worldAccess=()=>true,loading={hidden:true},arcadeUI={isOpen:false},CAMERA_MIN_PITCH=-1,CAMERA_MAX_PITCH=1,T={MathUtils:{clamp:(x,a,b)=>Math.min(Math.max(x,a),b)}};
const interactionCopy=(label,title=label)=>({label,title}),paintInteraction=(el,x)=>el.textContent=x.label;
${buttons}
${camera}
${ride}
${exit}
${touch}
window.refreshControls=()=>{refreshParkRideButton();refreshTouchInteraction();return {distance,phase:rideState.phase}};
window.hideRiders=()=>{rideState=null;refreshParkRideButton();};
window.refreshControls();
</script>`;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox']});
try{
 for(const [width,height,mobile] of [[320,690,true],[412,915,true],[915,412,true],[1280,800,false]]){
  const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.setContent(html);
  const camera=page.locator('#parkViewButton'),disembark=page.locator(mobile?'#touchInteract':'#stage>button:not(#parkViewButton)');
  const checkLayout=async()=>{
   const [c,d]=await Promise.all([camera.boundingBox(),disembark.boundingBox()]);
   assert.ok(c&&d&&c.y+c.height<=d.y-7,JSON.stringify({width,height,c,d}));
   assert.ok(c.x>=0&&c.x+c.width<=width&&d.x>=0&&d.x+d.width<=width);
   if(mobile){assert.ok(c.height>=44&&d.height>=44);assert.equal(c.x,d.x);}
   assert.equal(await camera.evaluate(el=>{const r=el.getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===el;}),true);
   assert.equal(await disembark.evaluate(el=>{const r=el.getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===el;}),true);
   return (d.y-c.y-c.height).toFixed(0);
  };
  const activate=async el=>mobile?el.tap():el.click();
  assert.equal(await camera.innerText(),'객실 내부 보기');assert.equal(await disembark.innerText(),'하차하기');
  const gap=await checkLayout();
  await activate(camera);
  assert.deepEqual(await page.evaluate(()=>window.refreshControls()),{distance:.25,phase:'riding'});
  assert.equal(await camera.innerText(),'외부 시점 보기');await checkLayout();
  await activate(camera);assert.deepEqual(await page.evaluate(()=>window.refreshControls()),{distance:7,phase:'riding'});
  await activate(disembark);assert.deepEqual(await page.evaluate(()=>window.refreshControls()),{distance:7,phase:'exitWait'});assert.deepEqual(await page.evaluate(()=>window.dockArgs),['wheel',2]);
  assert.equal(await disembark.innerText(),'대기 취소');await checkLayout();
  await activate(disembark);assert.equal((await page.evaluate(()=>window.refreshControls())).phase,'riding');
  await page.evaluate(()=>window.hideRiders());assert.equal(await camera.isHidden(),true);
  assert.deepEqual(errors,[]);console.log(width+'x'+height,mobile?'touch':'desktop',gap+'px gap; camera toggle, dock request, wait cancel and hide passed');
  await page.close();
 }
}finally{await browser.close();}
