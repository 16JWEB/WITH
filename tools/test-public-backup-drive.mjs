import assert from 'node:assert/strict';
import {createDriveBackup} from '../world/with-drive-backup.mjs';
import {fingerprint} from '../world/with-backup-core.mjs';
const map=new Map(),session={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
const scope='https://www.googleapis.com/auth/drive.file',clientId='123-test.apps.googleusercontent.com';
const files=new Map();let serial=0;
const response=x=>({ok:true,status:200,json:async()=>structuredClone(x)});
const fetcher=async(url,opt={})=>{
 const u=new URL(url),method=opt.method||'GET',id=u.pathname.split('/').at(-1);
 assert(opt.headers.Authorization==='Bearer fake-token');
 if(method==='GET'&&u.searchParams.has('q')){const q=u.searchParams.get('q'),kind=q.match(/value='([^']+)'/)?.[1],parent=q.match(/'([^']+)' in parents/)?.[1];return response({files:[...files.values()].filter(f=>!f.trashed&&f.appProperties.withBackup===kind&&(!parent||f.parents?.includes(parent))).map(({data,...f})=>f)});}
 if(method==='GET'&&u.searchParams.get('alt')==='media')return response(files.get(id).data);
 if(method==='POST'){let meta,data;if(u.searchParams.get('uploadType')==='multipart'){const parts=opt.body.split('\r\n\r\n');meta=JSON.parse(parts[1].split('\r\n--')[0]);data=JSON.parse(parts[2].split('\r\n--')[0]);}else meta=JSON.parse(opt.body);const key='f'+(++serial);files.set(key,{...meta,id:key,modifiedTime:new Date(1700000000000+serial*1000).toISOString(),data});return response({id:key});}
 if(method==='PATCH'){const f=files.get(id);if(u.searchParams.get('uploadType')==='media')f.data=JSON.parse(opt.body);else Object.assign(f,JSON.parse(opt.body));return response({id});}
 throw Error('Unexpected '+method+' '+url);
};
globalThis.google={accounts:{oauth2:{initTokenClient:opts=>({requestAccessToken:()=>opts.callback({access_token:'fake-token',expires_in:3600,scope})})}}};
const snapshot=n=>({format:'WITH-public-save',environment:'public',version:1,createdAt:new Date(1700000000000+n*1000).toISOString(),local:{'WITH.world.avatar.v1':String(n)},databases:{}});
let drive=createDriveBackup({clientId,fetcher,session});await drive.connect();assert(!drive.autoReady());
await drive.save(snapshot(0),{confirmOverwrite:true});assert(drive.autoReady());
drive=createDriveBackup({clientId,fetcher,session});assert(drive.autoReady());
for(let n=1;n<=12;n++)await drive.save(snapshot(n));
assert.equal((await drive.listHistory()).length,10);assert.equal([...files.values()].filter(f=>f.trashed).length,2);assert.equal(fingerprint(await drive.inspect()),fingerprint(snapshot(12)));
const current=[...files.values()].find(f=>f.appProperties.withBackup==='public-current-v1');current.data=snapshot(99);await assert.rejects(drive.save(snapshot(13)),/다른 백업/);
current.trashed=true;await assert.rejects(drive.save(snapshot(13)),/없어졌습니다/);
drive.disconnect();assert(!map.size);assert(!drive.autoReady());console.log('Drive session, archive and conflict checks passed');
