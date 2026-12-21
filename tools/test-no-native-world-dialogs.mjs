import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const root=process.cwd();
const names=execFileSync('git',['ls-files','-z','--','index.html','world','games'],{encoding:'utf8'}).split('\0').filter(n=>/\.(?:m?js|html)$/.test(n));
const knownLocal=new Map([['world/housing-placement.mjs',new Set(['confirm'])],['games/stable/abc.html',new Set(['prompt'])],['games/test/abc.html',new Set(['prompt'])]]);
const problems=[];
for(const name of names){
 const lines=fs.readFileSync(path.join(root,name),'utf8').split(/\r?\n/);
 for(const [i,line] of lines.entries()){
  const calls=/\b(?:(window|globalThis)\s*\.\s*)?(confirm|alert|prompt)\s*\(/g;
  for(const m of line.matchAll(calls)){
   if(!m[1]&&m.index>0&&/[.\w$]/.test(line[m.index-1]))continue;
   if(!m[1]&&knownLocal.get(name)?.has(m[2]))continue;
   problems.push(name+':'+(i+1)+' '+m[0]);
  }
 }
}
assert.deepEqual(problems,[],'Use confirmInGame or an in-game status, not a browser-owned popup.');
console.log('Production world and game sources contain no native alert/confirm/prompt calls.');
