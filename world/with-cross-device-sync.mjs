// Device-local, noncredential reconciliation marker. Never union coin ledgers.
export function decideSync({localHash,remoteHash,fileId,previous}){
 if(!remoteHash)return previous?.fileId?'missing':'first';
 if(localHash===remoteHash)return 'equal';
 if(!previous||previous.fileId!==fileId)return 'choose';
 if(localHash===previous.hash&&remoteHash!==previous.hash)return 'download';
 if(remoteHash===previous.hash&&localHash!==previous.hash)return 'upload';
 return 'choose';
}
export async function hashSave(snapshot,fingerprint){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(fingerprint(snapshot)))),b=>b.toString(16).padStart(2,'0')).join('');}
