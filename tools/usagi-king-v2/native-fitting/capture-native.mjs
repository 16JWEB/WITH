import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const base = resolve(process.argv[2]);
const response = await fetch('http://127.0.0.1:9231/json/list', {signal:AbortSignal.timeout(6000)});
const [tab] = await response.json();
const socket = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((ready,fail)=>{socket.onopen=ready;socket.onerror=fail;});
let id = 0;
const pending = new Map();
const errors = [];
socket.onmessage = ({data}) => {
  const m = JSON.parse(data);
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails);
  if (!pending.has(m.id)) return;
  const {ok,fail} = pending.get(m.id);
  pending.delete(m.id);
  if (m.error) fail(Error(m.error.message)); else ok(m.result);
};
const cdp = (method,params={}) => new Promise((ok,fail)=>{
  pending.set(++id,{ok,fail});socket.send(JSON.stringify({id,method,params}));
});
const evaluate = async expression => {
  const result = await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
  if (result.exceptionDetails) throw Error(JSON.stringify(result.exceptionDetails));
  return result.result.value;
};
const review='document.querySelector("iframe")?.contentWindow?.nativeFashionReview';
try{
  await cdp('Runtime.enable');
  await cdp('Page.navigate',{url:'http://127.0.0.1:8773/fixture'});
  for(let i=0;i<120;i++){
    if(await evaluate(`Boolean(${review})`)) break;
    if(i===119) throw Error(JSON.stringify({errors,html:await evaluate('document.body.innerText.slice(0,200)'),iframe:await evaluate('document.querySelector("iframe")?.contentDocument?.body?.innerText.slice(0,400)'),status:await evaluate('document.querySelector("iframe")?.contentDocument?.getElementById("loading")?.textContent')}));
    await new Promise(r=>setTimeout(r,350));
  }
  if(process.argv[3]==='wear'){
    console.log(await evaluate(`${review}.wear()`));
    for(const [name,angle,fan,time] of [['game-front',0,false],['game-side',-.85,false],['game-fan',-.20,true,1.35],['game-tap',-.12,true,4.30],['game-folded',0,true,.20]]){
      const png=await evaluate(`${review}.shot(${angle},${fan},${time})`);
      await writeFile(resolve(base,name+'.png'),Buffer.from(png.split(',')[1],'base64'));
      console.log(name,await evaluate(`${review}.stats`));
    }
  }else{
    const {blob,metadata}=await evaluate(`${review}.capture()`);
    const blobData=await evaluate(`fetch(${JSON.stringify(blob)}).then(r=>r.blob()).then(b=>new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(b);}))`);
    await writeFile(resolve(base,'native-usagi.glb'),Buffer.from(blobData.split(',')[1],'base64'));
    await writeFile(resolve(base,'native-usagi.json'),JSON.stringify(metadata));
    const png=await evaluate(`${review}.shot(0)`);
    await writeFile(resolve(base,'game-native.png'),Buffer.from(png.split(',')[1],'base64'));
    console.log(metadata.appearanceMode,metadata.parts.map(p=>[p.type,p.name,p.parent,p.bounds]));
  }
}finally{socket.close();}
