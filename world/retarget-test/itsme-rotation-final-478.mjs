import {decodeRotationMaster} from './rotation-master.mjs?v=itsme-connected-467';
const dir=new URL('../assets/motion/itsme-new/',import.meta.url);
const audio=new URL('../itsme/ITSME_S.m4a?v=1d7d9923c056',dir).href;
const manifest={"A":{"hash":"62ccec670ddcac910792b2a4774b8da68117b69c05e3b4bbfee397188a2d3317","slot":[-1.0490423575985226,0.11484697505310086]},"B":{"hash":"33f050b42196962dca5a38306d975e1453925a8b2df34a1406bd3b6ddf2a5f16","slot":[-0.4984242556117233,0.44805261066390056]},"C":{"hash":"e4e2d5a230b3377da025fdf0dfae168eaccd0cb102c0ad99805a6d161d04e0c6","slot":[0.03162299951169878,-0.6190490796161673]},"D":{"hash":"52bd83ee9ad4ca78cf682dfe33bc85f4cc1667db1336276b5d4d0ccf51ccfbe3","slot":[0.44405194565846084,0.28221929232952514]},"E":{"hash":"47804b308c394a7ffb98ec4482780dfc758f19c432ca928913050eb13737a031","slot":[1.071791668040087,-0.22606979843035932]}};
const handManifest={"A":{"hash":"001e865c06c39714044d96f69ac7db726a70b4b9cd2be3fbaaa7f4f429417684","combined":"c87d7f401eeaec8b8971f4e52cf0e6438e27326101a272b231879cc75bf9dd68","records":557},"B":{"hash":"e1a96f57021c163e73b2782a894d43b7af0e73966841dfe8473dd59ecb0ec58e","combined":"b83cccf91830935cb92a6546b6081ad30b71d65bbb8362bb3ce1b1347af3e7cc","records":483},"C":{"hash":"b06dc1cb828601ba6d38abdf97e76a24839993e999a78d79cd9ea43f59831154","combined":"cb9753cf2e8e5275d80a606890d0f245bb9f6393e7407a24aa2cf3be09587ac8","records":724},"D":{"hash":"78204215233dcbcb5df47464365319ba6d129b7f9f6a036ebba3b73e28d63e82","combined":"191bcf3a8a6420add252da9adfd9af81b7e7375b8068819834b85b6cdce643a3","records":486},"E":{"hash":"66c1fd542b7398b6bb86983641ccbd62c74015760c82a6974d8411df80b89e68","combined":"bcfce35734f6fecce8838cb9ca4cac5ca86f5a148bb44f2cc4d9cd49709c0a3f","records":453}};
const names=Object.keys(manifest),handDir=new URL('../assets/motion/itsme-hands/',import.meta.url);
const connectedDir=new URL('../assets/motion/itsme-connected/',import.meta.url);
const connectedManifest={"A":{"rotation":"c4389d97c73dde77de8b3bc0e2136f3194c5d5869eaa53e92376e4a8e20de42d","clavicle":"76b9caff8c784be81d220b283a2d9c0259c3e04764bc50e2b10d43a64039415b"},"B":{"rotation":"a2845773d47573fb56b2b39fd34045dc3429cc2e66b9bb328b45b5ad7b59d3a7","clavicle":"a45d619a446f1388be0829adeff58c80ae9d1fa15a85aa73f9425b42b3256160"},"C":{"rotation":"567a406a90f137a994b45dec7c5a20203d51e29d6f775f572e48e2dc645e297a","clavicle":"a1468ea53f33e07f42932e134f1ac52bbba4a80bea158f692dd9fba8d4700228"},"D":{"rotation":"08e88c1a596b4f9c6fc2b81f68cab3c5544c343135aeff9484821402ef87b9bc","clavicle":"1fd46e5428327e38360cae60b9e48086772b23c72f73f7fd8d1b69354c7179b2"},"E":{"rotation":"cd58be206f5c7237bca9b1b089990cef84c50da12054c2546ace0a8c3c5aacb6","clavicle":"c37ae533a4738706e891a497c02bd007a73ddaae81c6b6e81841970994380825"}};
// Test-only canonical qdelta: official connected master and all non-q bytes remain immutable.
const testDir=new URL('../assets/motion/itsme-test-471/',import.meta.url);
const testManifest={"A":{"base":"c4389d97c73dde77de8b3bc0e2136f3194c5d5869eaa53e92376e4a8e20de42d","delta":"73c78c78dc42ee33956c10cdecd0aa481026d0fbe2dbd939d8ecb177ecf4eb22","combined":"1689c2a7cc2e481e23254b3b7adcf7f450d2e175edc04c3d75695d5d78b5a303","records":16557},"B":{"base":"a2845773d47573fb56b2b39fd34045dc3429cc2e66b9bb328b45b5ad7b59d3a7","delta":"6223be8d6d5e3a608cc4792ff89e2bc61d66b7dcd0302e2e2184cb0e9ff4046a","combined":"4bf87a535c7cd3e4418c0a012def82061d590b2c1958d31fbe7444f5d00f3305","records":16507},"C":{"base":"567a406a90f137a994b45dec7c5a20203d51e29d6f775f572e48e2dc645e297a","delta":"c6d6a106c6cd372056eb6b3eff2bfe961edfc9296febe1d8b56d0f34789bdff9","combined":"b6061ba1861a83a38b07bac95dc8b612f8b42212a0c4449e918c77d94943e03a","records":16623},"D":{"base":"08e88c1a596b4f9c6fc2b81f68cab3c5544c343135aeff9484821402ef87b9bc","delta":"cc46b7d48edd6b2a93af6900d94ad4be08056871ec3acd4cf063975ec517641c","combined":"84548d9c71a5c0827b2fcb376af0fb5add58d32fd223e1eea3e81fc88a50d702","records":16586},"E":{"base":"cd58be206f5c7237bca9b1b089990cef84c50da12054c2546ace0a8c3c5aacb6","delta":"450b14dec4aa0870dc5e92936506255a460d1d4e4e5855ce2cfc85c82ce7f591","combined":"7fefffcbf109172f373c9e3fb3f0684a751b8be064cd9d3f9510b38e45c61bd4","records":18834}};
export function applyCanonicalDelta(base,delta,expectedRecords){
 const h=new DataView(delta),b=new DataView(base),n=4182,header=848,stride=442,record=11;
 if(base.byteLength!==header+n*stride||b.getUint32(0)!==0x57515233||b.getUint32(4,true)!==n||b.getUint16(8,true)!==30||b.getUint16(10,true)!==52)throw Error('Invalid test base rotation master');
 if(delta.byteLength<12||h.getUint32(0)!==0x57514431||h.getUint32(4,true)!==n||h.getUint32(8,true)!==expectedRecords||delta.byteLength!==12+record*expectedRecords)throw Error('Invalid test canonical delta');
 const out=base.slice(0),target=new Uint8Array(out),source=new Uint8Array(delta);
 let last=-1;
 for(let i=0;i<expectedRecords;i++){
  const p=12+i*record,frame=h.getUint16(p,true),joint=h.getUint8(p+2),key=frame*52+joint;
  if(frame>=n||joint>=52||key<=last)throw Error('Invalid test canonical delta index');
  const q=[0,1,2,3].map(j=>h.getInt16(p+3+2*j,true)/32767);
  if(Math.abs(Math.hypot(...q)-1)>.002)throw Error('Invalid test canonical quaternion');
  target.set(source.subarray(p+3,p+11),header+frame*stride+joint*8);last=key;
 }
 return out;
}
const nextDir=new URL('../assets/motion/itsme-test-472/',import.meta.url);
const nextManifest={"A":{"base":"1689c2a7cc2e481e23254b3b7adcf7f450d2e175edc04c3d75695d5d78b5a303","delta":"909de86180faa5ff842a4bbc5b6f9bcb5d31f097687ef1052997ae2b8f8f5919","combined":"646aafa5feb9ede831649503d84b1e99b085166b50ab90ac4874ce72382a61b0","records":2555},"B":{"base":"4bf87a535c7cd3e4418c0a012def82061d590b2c1958d31fbe7444f5d00f3305","delta":"9d455e7581132df322d127407d99a418ee391e326c1cac85397e9fe7a64a9323","combined":"f9f13242a6241e91f676a65b2fcd4890ec29037c2251adc60f0085573a2f2049","records":1953},"C":{"base":"b6061ba1861a83a38b07bac95dc8b612f8b42212a0c4449e918c77d94943e03a","delta":"a33f74deaa1c25abc889b3ba1afb1008771faef8b36222ce7dde77e0f075f3a8","combined":"5460404ae1820d18c2ef825d91db02206ecc0872e491495b22a0b982529d9e51","records":3534},"D":{"base":"84548d9c71a5c0827b2fcb376af0fb5add58d32fd223e1eea3e81fc88a50d702","delta":"4a48191eb74234f52d08db172388534523cd3d569807317bc3d0bf38f61fb000","combined":"de16652fd8c71ddc714e119bd6ed050f1e23e9756c2b45222890ab20bae993e8","records":3090},"E":{"base":"7fefffcbf109172f373c9e3fb3f0684a751b8be064cd9d3f9510b38e45c61bd4","delta":"dcc3ef9816dcef7444dee55d67c1fc13b7e23d5e7c9f0b045e9c15afba23e6ff","combined":"6b34763b73a27057722d9d534bfdea68d547044643f3a05b32f2298acf1b1625","records":1860}};
const repeatDir=new URL('../assets/motion/itsme-test-473/',import.meta.url);
const repeatManifest={"A":{"base":"646aafa5feb9ede831649503d84b1e99b085166b50ab90ac4874ce72382a61b0","delta":"7b804bfc5b5ba569a860216a2f049a771c0592e41a8c2472ca64e17eff757717","combined":"35412cbf59b0a3611383860e11c4658e8c8a9f844118fc0959d39e984b1f0d37","records":8537},"B":{"base":"f9f13242a6241e91f676a65b2fcd4890ec29037c2251adc60f0085573a2f2049","delta":"2ba79008ee4dd8fdfde528263bcda930642e06cbfed013985e303180533d967d","combined":"3bccaf1a663cf1a940fe3aad108e790feff2b0426f192109b7f513c34b327451","records":8442},"C":{"base":"5460404ae1820d18c2ef825d91db02206ecc0872e491495b22a0b982529d9e51","delta":"bcb291e7ab7a0e071a6a0b0f04d3e18d034e7cf24addccb25f099e5e9b9370a1","combined":"4b76b76e8f77b44ad8b5eddc33eb8fe867d5b99dd6b54a3b49205463c4bc6dd7","records":8493},"D":{"base":"de16652fd8c71ddc714e119bd6ed050f1e23e9756c2b45222890ab20bae993e8","delta":"cb0487ed910579d9242233413e1b16f0d9585ff4e4f43fb256205ed935451c25","combined":"006ce91650f4d8491c51c0db25bad6c1775a5d98ac035c93a1c305958446fc69","records":8627},"E":{"base":"6b34763b73a27057722d9d534bfdea68d547044643f3a05b32f2298acf1b1625","delta":"136d8903a205d6208d03c349ce06a2a56b9a44f1267d39a862e14629aadf2015","combined":"2f6fa7fe31f96ddad02e9e033bccd3d8272d628bccb8253309e23e83e297e1bd","records":8417}};
// Exact source-derived airborne/rootY/flat sidecar. No quaternion, horizontal root or face bytes changed.
const jumpDir=new URL('../assets/motion/itsme-test-474/',import.meta.url);
const jumpHash='ef9c22d04d0c0aad7350db1ad243113ac605e157f21e958743b0b7db1b50da49',jumpManifest={"A":{"base":"35412cbf59b0a3611383860e11c4658e8c8a9f844118fc0959d39e984b1f0d37","combined":"06184c9048aa6327b4f86373cd64e4522642fac7788f74f213c11d8397b97a80","frames":59,"first":3483,"last":3590,"max_air":0.26495158672332764},"B":{"base":"3bccaf1a663cf1a940fe3aad108e790feff2b0426f192109b7f513c34b327451","combined":"571da080e5c6863172707f62364e0a490ae3bc31810e60e2b7c3f787e538b04b","frames":60,"first":3485,"last":3574,"max_air":0.1941942572593689},"C":{"base":"4b76b76e8f77b44ad8b5eddc33eb8fe867d5b99dd6b54a3b49205463c4bc6dd7","combined":"d18c05be4ba871638200758459fa946de5e59a23bf930214768934806e49e217","frames":62,"first":3484,"last":3592,"max_air":0.20123520493507385},"D":{"base":"006ce91650f4d8491c51c0db25bad6c1775a5d98ac035c93a1c305958446fc69","combined":"f8f28999c696bff9d6a0a24ad428006879c0e08b66f3ec4f639dba151e1e2bed","frames":48,"first":3486,"last":3586,"max_air":0.19990898668766022},"E":{"base":"2f6fa7fe31f96ddad02e9e033bccd3d8272d628bccb8253309e23e83e297e1bd","combined":"e850448c54f1412ed9adf0bae053ab5f4a52dcfdaddfc48481c9a715d405b67c","frames":74,"first":3485,"last":3592,"max_air":0.33638453483581543}};
export function validateJumpScalarPatch(value){
 if(!value||Array.isArray(value)||Object.keys(value).sort().join(',')!=='A,B,C,D,E')throw Error('Invalid jump role map');
 for(const role of ['A','B','C','D','E']){
  const records=value[role],m=jumpManifest[role];
  if(!records||Array.isArray(records)||typeof records!=='object'||Object.keys(records).length!==m.frames)throw Error('Invalid jump frame count');
  const frames=[];
  for(const [key,d] of Object.entries(records)){
   const f=Number(key);if(!Number.isInteger(f)||String(f)!==key||f<m.first||f>m.last||f<3483||f>3592)throw Error('Invalid jump frame');
   if(!d||Array.isArray(d)||Object.keys(d).sort().join(',')!=='air_f32,flat_u8,root_y_f32')throw Error('Invalid jump scalar record');
   const {air_f32:air,root_y_f32:y,flat_u8:flat}=d;
   if(typeof air!=='number'||!Number.isFinite(air)||air<0||air>.34||Math.fround(air)!==air||typeof y!=='number'||!Number.isFinite(y)||Math.fround(y)!==y)throw Error('Invalid jump scalar float');
   if(!Array.isArray(flat)||flat.length!==2||flat.some(v=>!Number.isInteger(v)||v<0||v>255)||(air>.012&&flat.some(v=>v!==0)))throw Error('Invalid source airborne foot flatten flags');
   frames.push(f);
  }
  if(Math.min(...frames)!==m.first||Math.max(...frames)!==m.last)throw Error('Invalid jump frame range');
 }
 return value;
}
export function applyJumpScalarPatch(base,role,value){
 const d=new DataView(base),n=4182,header=848,stride=442;
 if(base.byteLength!==header+n*stride||d.getUint32(0)!==0x57515233||d.getUint32(4,true)!==n||d.getUint16(8,true)!==30||d.getUint16(10,true)!==52||!Object.hasOwn(jumpManifest,role))throw Error('Invalid jump base master');
 const approved=validateJumpScalarPatch(value),out=base.slice(0),target=new DataView(out);
 for(const [key,v] of Object.entries(approved[role])){
  const p=header+Number(key)*stride;
  target.setFloat32(p+420,v.root_y_f32,true);target.setFloat32(p+428,v.air_f32,true);target.setUint8(p+432,v.flat_u8[0]);target.setUint8(p+433,v.flat_u8[1]);
 }
 return out;
}
let jumpCache=null;
function jumpData(){
 if(!jumpCache)jumpCache=get(new URL('jump-air-sparse-f32.json?v='+jumpHash.slice(0,12),jumpDir),jumpHash).then(data=>validateJumpScalarPatch(JSON.parse(new TextDecoder().decode(data)))).catch(e=>{jumpCache=null;throw e;});
 return jumpCache;
}
const finalDir=new URL('../assets/motion/itsme-final-475/',import.meta.url);
const finalManifest={"A":{"base":"06184c9048aa6327b4f86373cd64e4522642fac7788f74f213c11d8397b97a80","delta":"6b824a07a8bfc74f68799f74b78288c6282589918657c9cf5dcc6155c872d58b","combined":"4fc7064e1ba876a1ebe43e4d30808a3ea8f8bd6fdd3061ed89001a62c992314b","records":7798},"B":{"base":"571da080e5c6863172707f62364e0a490ae3bc31810e60e2b7c3f787e538b04b","delta":"2fa3e5bf5380c2d4e94daef40764f6bf271909196cb057dda7c63965943d7d59","combined":"651e78ddeb127f394094a7bd8f86b92807f3345c4b20f29d8bc13bd69a3b40a0","records":10458},"C":{"base":"d18c05be4ba871638200758459fa946de5e59a23bf930214768934806e49e217","delta":"5cc25072a97b6d2a0c93c81e18f1d066db7e4b0be4bc4a818e89a3de975a0997","combined":"e0990e66131b0b8ce0467eb4e96b930bcddbcb37ab5f5f16eedea482800c803e","records":7826},"D":{"base":"f8f28999c696bff9d6a0a24ad428006879c0e08b66f3ec4f639dba151e1e2bed","delta":"a01cbfe0a80cd7360be19b4a1dd05a5b51f4227c2a6944d97d22652319729ff4","combined":"cbc5cdb1f61527b762956f56e90a216217ef7766c29c28579a36c7360e7bb8b0","records":8050},"E":{"base":"e850448c54f1412ed9adf0bae053ab5f4a52dcfdaddfc48481c9a715d405b67c","delta":"0829c67205ff8ad3b8604dc73f20f2b02888a6b93e791bd005f04778fa068ba4","combined":"d0e540c512ff93254075446bd4c33b220c92a8c72ec47e2f6989b98b2f4e4bd6","records":7784}};
// Exact user-approved additional corrections; preserve all prior canonical layers.
const approvedDir=new URL('../assets/motion/itsme-final-478/',import.meta.url);
const approvedManifest={"A":{"base":"4fc7064e1ba876a1ebe43e4d30808a3ea8f8bd6fdd3061ed89001a62c992314b","qDelta":"fb7efeafa2103a7866d872c6fc21d551319fec69883a2b0450e973c57f2637b0","qRecords":1762,"scalarDelta":"85315e3b07870dc3a97496157b68be53267cd4b8e43fe12d188a45e6d34a60c2","scalarRecords":296,"combined":"f8ddac83071484db9ff118ae978d8318366d513474e3ed058eff146940496a2c","changedBytes":12541,"jumpFrames":55,"r6RootFrames":38,"bDriftFrames":0},"B":{"base":"651e78ddeb127f394094a7bd8f86b92807f3345c4b20f29d8bc13bd69a3b40a0","qDelta":"170791745b3d9a2e5fd5f619a665cef6d2c2af590347473ca4d4a86ba31ef117","qRecords":1782,"scalarDelta":"5da562fa1a85492ca567f3ca85b3bb36ec0b39afe637800ad052cdc435ec7852","scalarRecords":458,"combined":"9c5b89968289fe639f8cc8b1bd90f64a458a7648f1e2b865e3216c56c17ee28d","changedBytes":12873,"jumpFrames":79,"r6RootFrames":40,"bDriftFrames":62},"C":{"base":"e0990e66131b0b8ce0467eb4e96b930bcddbcb37ab5f5f16eedea482800c803e","qDelta":"bc55c6eb4d6e99c1da01c7a7dec0b7cb645f603c83288e5d535594d4458c708e","qRecords":1774,"scalarDelta":"221823c9610bf0e597ab71860838d96da248dd0bc109368058ab906a378f50b4","scalarRecords":310,"combined":"e74355d850e28ef2c2a0d039f28c2c496734542f5052e5faeb679a92ca5237ea","changedBytes":12380,"jumpFrames":58,"r6RootFrames":39,"bDriftFrames":0},"D":{"base":"cbc5cdb1f61527b762956f56e90a216217ef7766c29c28579a36c7360e7bb8b0","qDelta":"69cce32299f4632b36d6c81cd2aac461ccf76e334528b4dc82aa580aa714315e","qRecords":1732,"scalarDelta":"53f762bafd8705c4beec2ee9bc18250c28ec89590b5324a536b9392bc530998a","scalarRecords":364,"combined":"429da2dbfb6f1280d0f26dc9530b92d9b04b6bcd44f9bb9ac02206f28834bf19","changedBytes":11985,"jumpFrames":72,"r6RootFrames":38,"bDriftFrames":0},"E":{"base":"d0e540c512ff93254075446bd4c33b220c92a8c72ec47e2f6989b98b2f4e4bd6","qDelta":"172ef79c935fa0b0d80a11ea05da7fa5f16f53239b431754eb1428f74f3451f6","qRecords":1716,"scalarDelta":"182363722908df1a74cb734e57bbd51d049247d0fad9b5c78658a9d8a63514ef","scalarRecords":296,"combined":"49fdecde4d114674efe11e8bbf2a6797c5afdae09cc63e104e119c8d3ee07399","changedBytes":12289,"jumpFrames":74,"r6RootFrames":0,"bDriftFrames":0}};
export function applyApprovedScalarDelta(base,delta,role,expectedRecords){
 const n=4182,header=848,stride=442,record=7,b=new DataView(base),h=new DataView(delta);
 if(base.byteLength!==header+n*stride||b.getUint32(0)!==0x57515233||b.getUint32(4,true)!==n||b.getUint16(8,true)!==30||b.getUint16(10,true)!==52||!Object.hasOwn(approvedManifest,role))throw Error('Invalid approved scalar base');
 if(delta.byteLength!==12+expectedRecords*record||h.getUint32(0)!==0x57515331||h.getUint32(4,true)!==n||h.getUint32(8,true)!==expectedRecords)throw Error('Invalid approved scalar records');
 const out=base.slice(0),target=new DataView(out),offset=[416,420,424,428,432,433];
 let last=-1;const jumps=new Map();
 for(let i=0;i<expectedRecords;i++){
  const at=12+i*record,frame=h.getUint16(at,true),field=h.getUint8(at+2),v=h.getFloat32(at+3,true),key=frame*6+field;
  const inJump=frame>=1721&&frame<=1830&&[1,3,4,5].includes(field),inR6=frame>=3839&&frame<=3917&&role!=='E'&&[0,2].includes(field),inB=role==='B'&&frame>=2374&&frame<=2435&&field===2;
  if(frame>=n||field>5||key<=last||!(inJump||inR6||inB)||!Number.isFinite(v))throw Error('Invalid approved scalar index');
  if(field===3&&(v<0||v>.34)||field>=4&&(!Number.isInteger(v)||v<0||v>255))throw Error('Invalid approved scalar value');
  const pos=header+frame*stride+offset[field];
  if(field>=4)target.setUint8(pos,v);else target.setFloat32(pos,v,true);last=key;
  if(inJump){const fields=jumps.get(frame)??new Set();fields.add(field);jumps.set(frame,fields);}
 }
 for(const [frame,fields] of jumps){
  const p=header+frame*stride;
  if(fields.size!==4||target.getFloat32(p+428,true)>.012&&(target.getUint8(p+432)!==0||target.getUint8(p+433)!==0))throw Error('Invalid source jump scalar group');
 }
 return out;
}
export const approvedTestRevision='4.78';
function makeVariant(rowId,title,hands=false){
 const prefix=rowId+'-';
 const tracks=Object.freeze(Object.fromEntries(names.map(k=>[prefix+k,{name:title+' '+k,audio,duration:139.4}])));
 function planRoles(group){
  if(!Array.isArray(group)||group.length<2||group.length>5||new Set(group).size!==group.length||group.some(k=>!names.includes(k)))return null;
  const [x,z]=manifest[group[0]].slot;
  return {itsme:true,newItsme:true,...(hands?{itsmeLabel:title}:{}),roles:group.map(k=>prefix+k),offsets:group.slice(1).map(k=>[(manifest[k].slot[0]-x)*1.55,(manifest[k].slot[1]-z)*1.55])};
 }
 function plan(lead,partner,count){
  if(count!==1&&count!==4)return null;
  return planRoles(count===4?[lead,...names.filter(k=>k!==lead)]:[lead,partner]);
 }
 const shopDuetId=(a,b)=>prefix+'shop-duet-'+a+'-'+b;
 const shopGroupId=prefix+'shop-group';
 const shopPlans=Object.freeze(Object.fromEntries([...names.flatMap(a=>names.filter(b=>b!==a).map(b=>[shopDuetId(a,b),plan(a,b,1)])),[shopGroupId,plan('A','B',4)]]));
 const shopTracks=Object.freeze(Object.fromEntries(Object.entries(shopPlans).map(([id,p])=>[id,tracks[p.roles[0]]])));
 return Object.freeze({rowId,title,prefix,hands,tracks,planRoles,plan,shopDuetId,shopGroupId,shopPlans,shopTracks});
}
const finalVariant=makeVariant('itsme-hands','\uC787\uCE20\uBBF8',true);
const legacyAlias=makeVariant('itsme-new','\uC787\uCE20\uBBF8',true);
export const variants=Object.freeze([finalVariant]);
const [primary]=variants;
export const {planRoles,plan,shopDuetId,shopGroupId}=primary;
export const tracks=Object.freeze(Object.assign({},...[finalVariant,legacyAlias].map(v=>v.tracks)));
export const shopPlans=Object.freeze(Object.assign({},...[finalVariant,legacyAlias].map(v=>v.shopPlans)));
export const shopTracks=Object.freeze(Object.assign({},...[finalVariant,legacyAlias].map(v=>v.shopTracks)));
async function verifyHash(data,hash){
 if(globalThis.crypto?.subtle){
  const actual=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),x=>x.toString(16).padStart(2,'0')).join('');
  if(actual!==hash)throw Error('Its me rotation data checksum mismatch.');
 }
}
async function get(url,hash){
 const response=await fetch(url);
 if(!response.ok)throw Error('Its me rotation data could not be loaded.');
 const data=await response.arrayBuffer();await verifyHash(data,hash);return data;
}
const baseCache=new Map(),motionCache=new Map();
function baseMotion(k){
 if(!baseCache.has(k)){const hash=manifest[k].hash;
  baseCache.set(k,get(new URL(k+'.rotation?v='+hash.slice(0,12),dir),hash).catch(e=>{baseCache.delete(k);throw e;}));
 }
 return baseCache.get(k);
}
// WHD1: records of (uint16 frame, uint8 hand, 15 parent-local int16[4]
// quaternions), sorted uniquely by frame/hand. Only joints 22..51 may change.
// Copy-on-write guarantees that an active V2 clip is never mutated.
export function applyHandDelta(base,delta,expectedRecords){
 const h=new DataView(delta),b=new DataView(base),n=4182,header=848,stride=442,handlen=120,record=123;
 if(base.byteLength!==header+n*stride||b.getUint32(0)!==0x57515233||b.getUint32(4,true)!==n||b.getUint16(8,true)!==30||b.getUint16(10,true)!==52)throw Error('Invalid base rotation master');
 if(delta.byteLength<12||h.getUint32(0)!==0x57484431||h.getUint32(4,true)!==n||h.getUint32(8,true)!==expectedRecords||delta.byteLength!==12+record*expectedRecords)throw Error('Invalid hand rotation delta');
 const out=base.slice(0),target=new Uint8Array(out),source=new Uint8Array(delta);
 let last=-1;
 for(let i=0;i<expectedRecords;i++){
  const p=12+i*record,frame=h.getUint16(p,true),side=h.getUint8(p+2),key=frame*2+side;
  if(frame>=n||side>1||key<=last)throw Error('Invalid hand rotation delta index');
  target.set(source.subarray(p+3,p+3+handlen),header+frame*stride+22*8+handlen*side);last=key;
 }
 return out;
}
export function motion(id){
 if(!Object.hasOwn(tracks,id))throw Error('Its me rotation track not registered.');
 const k=id.slice(-1);
 if(!motionCache.has(id))motionCache.set(id,(async()=>{
  const {rotation,clavicle}=connectedManifest[k];
  const [data,extra]=await Promise.all([get(new URL(k+'.rotation?v='+rotation.slice(0,12),connectedDir),rotation),get(new URL(k+'.clavicle.json?v='+clavicle.slice(0,12),connectedDir),clavicle)]);
  const {base,delta,combined,records}=testManifest[k];
  if(base!==rotation)throw Error('Test master base mismatch');
  const changes=await get(new URL(k+'.qdelta?v='+delta.slice(0,12),testDir),delta);
  const merged=applyCanonicalDelta(data,changes,records);await verifyHash(merged,combined);
  const next=nextManifest[k];if(next.base!==combined)throw Error('Test 4.72 base mismatch');
  const nextDelta=await get(new URL(k+'.qdelta?v='+next.delta.slice(0,12),nextDir),next.delta);
  const extended=applyCanonicalDelta(merged,nextDelta,next.records);await verifyHash(extended,next.combined);
  const repeat=repeatManifest[k];if(repeat.base!==next.combined)throw Error('Test 4.73 base mismatch');
  const repeatDelta=await get(new URL(k+'.qdelta?v='+repeat.delta.slice(0,12),repeatDir),repeat.delta);
  const repeated=applyCanonicalDelta(extended,repeatDelta,repeat.records);await verifyHash(repeated,repeat.combined);
  const jump=jumpManifest[k];if(jump.base!==repeat.combined)throw Error('Test 4.74 base mismatch');
  const airborne=applyJumpScalarPatch(repeated,k,await jumpData());await verifyHash(airborne,jump.combined);
  const final=finalManifest[k];if(final.base!==jump.combined)throw Error('Final master base mismatch');
  const finalDelta=await get(new URL(k+'.qdelta?v='+final.delta.slice(0,12),finalDir),final.delta);
  const complete=applyCanonicalDelta(airborne,finalDelta,final.records);await verifyHash(complete,final.combined);
  const approved=approvedManifest[k];if(approved.base!==final.combined)throw Error('Approved final base mismatch');
  const [qdelta,sdelta]=await Promise.all([get(new URL(k+'.qdelta?v='+approved.qDelta.slice(0,12),approvedDir),approved.qDelta),get(new URL(k+'.sdelta?v='+approved.scalarDelta.slice(0,12),approvedDir),approved.scalarDelta)]);
  const withQ=applyCanonicalDelta(complete,qdelta,approved.qRecords);
  const withScalars=applyApprovedScalarDelta(withQ,sdelta,k,approved.scalarRecords);await verifyHash(withScalars,approved.combined);
  const clip=decodeRotationMaster(withScalars),swing=JSON.parse(new TextDecoder().decode(extra));
  if(!swing||Array.isArray(swing)||typeof swing!=='object'||Object.entries(swing).some(([f,q])=>!/^(0|[1-9][0-9]*)$/.test(f)||+f>=clip.n||!Array.isArray(q)||q.length!==4||q.some(v=>!Number.isFinite(v))||Math.abs(Math.hypot(...q)-1)>.001))throw Error('Invalid source clavicle rotation data');
  clip.clavicle=Object.freeze(swing);
  return clip;
 })().catch(e=>{motionCache.delete(id);throw e;}));
 return motionCache.get(id);
}
