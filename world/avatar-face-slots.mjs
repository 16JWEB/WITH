// Preserve the original face key for glasses and migrate the mouth to face2.
// Item ids and receipts never change; only the saved equipment location changes.
export function migrateFaceSlots(value){
 if(!value||typeof value!=='object'||Array.isArray(value))return value;
 const oldMouth=value.face==='mojiri-marker',oldGoggles=value.head==='gamst-goggles';
 if(!oldMouth&&!oldGoggles)return value;
 const next={...value};
 if(oldMouth){delete next.face;if(!next.face2)next.face2='mojiri-marker';}
 if(oldGoggles){delete next.head;if(!next.face)next.face='gamst-goggles';}
 return next;
}
export const hasLegacyFaceSlots=raw=>/"face"\s*:\s*"mojiri-marker"|"head"\s*:\s*"gamst-goggles"/.test(raw);
