// A08e: conservative transition contact evidence and persistent target contact correction.
export function transitionContactEvidence(regions,weight,from={},to={},authored={}){
 const valid=["planted","released","missing"],ids=new Set(regions);
 if(!Array.isArray(regions)||ids.size!==regions.length||!Number.isFinite(weight)||weight<0||weight>1||![from,to,authored].every(o=>o&&typeof o==="object"&&!Array.isArray(o)&&Object.entries(o).every(([k,v])=>ids.has(k)&&valid.includes(v))))throw Error("invalid transition contact evidence");
 const contacts=Object.create(null),evidence=Object.create(null);
 for(const id of regions){
  const a=from[id]??"missing",b=to[id]??"missing";
  if(Object.hasOwn(authored,id)){contacts[id]=authored[id];evidence[id]="authored";}
  else if(weight===0){contacts[id]=a;evidence[id]="from";}
  else if(weight===1){contacts[id]=b;evidence[id]="to";}
  else if(a===b){contacts[id]=a;evidence[id]=a==="missing"?"unknown":"agreement";}
  else{contacts[id]="missing";evidence[id]="conflict";}
 }
 return {contacts,evidence};
}
export function createContactAwareTransition(transition,makeContact,regions){
 if(!Array.isArray(regions)||!regions.length||new Set(regions).size!==regions.length||typeof makeContact!=="function"||typeof transition?.build!=="function")throw Error("invalid contact transition dependencies");
 const ids=[...regions];
 function build(from,to,options={}){
  const plan=transition.build(from,to,options),contact=makeContact();
  if(typeof contact?.step!=="function"||typeof contact?.reset!=="function")throw Error("invalid contact engine");
  let last=null;
  function step({elapsed,fromContacts={},toContacts={},authoredContacts={},floorY=0,maxRootShift=.12,tolerance=.005,iterations=4,balance=false,cut=false}={}){
   const raw=plan.sample(elapsed);
   if(last!==null&&raw.time<=last)throw Error("nonmonotonic transition contact time");
   // Use normalized elapsed time, not the easing curve, to determine exact endpoints.
   const evidence=transitionContactEvidence(ids,raw.time/plan.duration,fromContacts,toContacts,authoredContacts);
   const corrected=contact.step({time:raw.time,pose:raw.pose,root:raw.root,contacts:evidence.contacts,floorY,maxRootShift,tolerance,iterations,balance,cut});
   last=raw.time;
   return {pose:corrected.pose,root:corrected.root,raw,time:raw.time,weight:raw.weight,complete:raw.complete,contacts:evidence.contacts,evidence:evidence.evidence,locks:corrected.locks,phases:corrected.phases,residualsM:corrected.after,rootShiftM:corrected.rootShiftM,penetrationBeforeM:corrected.penetrationBeforeM,penetrationAfterM:corrected.penetrationAfterM,allContactsReached:corrected.allContactsReached,discontinuity:corrected.discontinuity,contactAccuracyVerified:false,dynamicBalanceVerified:false,meshVerified:false};
  }
  function reset(){contact.reset();last=null;}
  return {duration:plan.duration,step,reset};
 }
 return {build};
}
