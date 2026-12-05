import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';

const [source, current, output] = process.argv.slice(2);
assert(source && current && output, 'usage: node sync-jini-vocabulary.mjs SOURCE CURRENT OUTPUT');
const levels = [['elementary','초등',1236],['middle','중등',1119],['high','고등',805]];
const read = file => fs.readFileSync(path.join(source,file),'utf8');
const nonempty = v => typeof v === 'string' && v.trim().length > 0;
const identity = v => v.word.trim().toLowerCase();
const hash = b => createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const page = read('english/index.html');
const match = page.match(/<script id="jini-study-script-manifest" type="application\/json">([\s\S]*?)<\/script>/);
assert(match,'JINI study manifest missing');
const manifest = JSON.parse(match[1]);
assert(Array.isArray(manifest));
const end = manifest.findIndex(s=>s.split('?')[0]==='app.js');
assert(end>0,'app.js boundary missing');
const paths = manifest.slice(0,end).map(s=>s.split('?')[0]).filter(s=>/^(?:words(?:-[\w-]+)?|korean-words(?:-[\w-]+)?|korean-expressions(?:-[\w-]+)?|content-[\w-]+)\.js$/.test(s));
assert(paths.includes('words.js') && paths.includes('content-curated.js'),'essential source missing');
assert.equal(new Set(paths).size,paths.length,'duplicate source scripts');
assert(!manifest.slice(end).some(s=>/^(?:words(?:-[\w-]+)?|content-[\w-]+)\.js(?:\?|$)/.test(s)),'vocabulary script after app boundary');
const context=vm.createContext({window:{}},{codeGeneration:{strings:false,wasm:false}});
for(const file of paths) vm.runInContext(read(file),context,{filename:file,timeout:10000});
const words=JSON.parse(JSON.stringify(context.window.WORDS));
assert(Array.isArray(words),'WORDS missing');
const seen=new Set();
let examples=0;
for(const w of words){
  for(const field of ['word','level','partOfSpeech','ipa','meaning','example','exampleKo']) assert(nonempty(w[field]),'missing '+field+': '+w.word);
  assert(levels.some(l=>l[1]===w.level),'unknown level '+w.level);
  const k=identity(w); assert(!seen.has(k),'duplicate '+k); seen.add(k);
  assert.equal(w.exampleReviewed,true,'unreviewed example '+k);
  assert(Array.isArray(w.otherSenses),'missing senses '+k);
  examples++;
  for(const s of w.otherSenses){
    for(const f of ['meaning','example','exampleKo']) assert(nonempty(s[f]),'missing sense '+f+': '+k);
    assert.equal(s.exampleReviewed,true,'unreviewed sense '+k); examples++;
  }
}
const old=JSON.parse(fs.readFileSync(path.join(current,'manifest.json'),'utf8'));
assert.equal(old.schemaVersion,1,'unsupported mirror schema');
const files=[]; const payloads=[];
for(const [name,level,min] of levels){
  const rows=words.filter(w=>w.level===level);
  assert(rows.length>=min,'count below initial floor: '+level);
  const filename=name+'.json';
  const prev=fs.readFileSync(path.join(current,filename));
  const oldFile=old.files.find(f=>f.name===filename);
  assert(oldFile && hash(prev)===oldFile.gitBlobSha,'previous snapshot corrupt: '+filename);
  const oldRows=JSON.parse(prev);
  for(const w of oldRows) assert(seen.has(identity(w)),'existing word removed: '+w.word);
  const bytes=Buffer.from(JSON.stringify(rows)+'\n');
  assert.deepEqual(JSON.parse(bytes.toString('utf8')),rows,'round trip mismatch');
  files.push({name:filename,level,count:rows.length,examples:rows.reduce((n,w)=>n+1+w.otherSenses.length,0),gitBlobSha:hash(bytes),bytes:bytes.length});
  payloads.push([filename,bytes]);
}
assert.equal(files.reduce((n,f)=>n+f.count,0),words.length);
assert.equal(files.reduce((n,f)=>n+f.examples,0),examples);
const version=files.map(f=>f.gitBlobSha).join('.');
fs.mkdirSync(output,{recursive:true});
if(version===old.version){
  console.log('Unchanged:',words.length,'words; no update.');
  for(const f of [...files.map(f=>f.name),'manifest.json']) fs.copyFileSync(path.join(current,f),path.join(output,f));
}else{
  const sourceCommit=execFileSync('git',['-C',source,'rev-parse','HEAD'],{encoding:'utf8'}).trim();
  assert(/^[0-9a-f]{40}$/.test(sourceCommit));
  for(const [file,bytes] of payloads) fs.writeFileSync(path.join(output,file),bytes);
  fs.writeFileSync(path.join(output,'manifest.json'),JSON.stringify({schemaVersion:1,sourceRepository:'16JWEB/JINI',sourceCommit,version,total:words.length,examples,files},null,2)+'\n');
  console.log('Validated new snapshot:',words.length,'words,',examples,'examples.');
}
