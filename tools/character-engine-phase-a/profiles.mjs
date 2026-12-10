// Synthetic editable proportions, not sex-specific anatomical limits or actual character binds.
export function createProfile(id, overrides={}){
 const presets={
  male:{pelvis:.99,hip:.10,thigh:.46,shin:.45,ankle:.08,torso:.50,shoulder:.22,upperArm:.31,forearm:.27,palm:.08,digit:.041,neck:.09,head:.12,foot:.16},
  female:{pelvis:.91,hip:.105,thigh:.42,shin:.41,ankle:.08,torso:.45,shoulder:.19,upperArm:.28,forearm:.24,palm:.075,digit:.037,neck:.08,head:.11,foot:.14},
  usagi:{pelvis:.30,hip:.105,thigh:.12,shin:.13,ankle:.05,torso:.23,shoulder:.145,upperArm:.13,forearm:.105,palm:.055,digit:.025,neck:.035,head:.17,foot:.10}
 };
 if(!Object.hasOwn(presets,id))throw Error("unknown profile");
 if(!overrides||typeof overrides!=="object"||Array.isArray(overrides))throw Error("invalid overrides");
 const p={...presets[id]};
 for(const [k,v] of Object.entries(overrides)){if(!Object.hasOwn(p,k)||!Number.isFinite(v)||v<=0)throw Error("invalid proportion "+k);p[k]=v;}
 // Root height is derived rather than independently configurable.
 if(Object.hasOwn(overrides,"pelvis"))throw Error("pelvis is derived");
 p.pelvis=p.thigh+p.shin+p.ankle;
 const joints=[],add=(id,parent,offset)=>joints.push({id,parent,offset,rest:[0,0,0,1]});
 add("root",null,[0,0,0]);add("pelvis","root",[0,p.pelvis,0]);
 let prev="pelvis";
 for(const [n,f] of [["spine",.25],["spine2",.25],["chest",.25],["upperChest",.25]]){add(n,prev,[0,p.torso*f,0]);prev=n;}
 add("neck","upperChest",[0,p.neck,0]);add("head","neck",[0,p.head,0]);add("jaw","head",[0,-p.head*.3,p.head*.45]);
 for(const [s,d] of [["L",1],["R",-1]]){
  const a=(n,parent,x,y,z)=>add(n+s,parent,[d*x,y,z]);
  a("eye","head",p.head*.30,p.head*.15,p.head*.65);
  a("clavicle","upperChest",p.shoulder*.35,0,0);
  a("scapula","clavicle"+s,p.shoulder*.25,0,0);
  a("upperArm","scapula"+s,p.shoulder*.4,0,0);
  a("upperArmTwist","upperArm"+s,p.upperArm*.5,0,0);
  a("forearm","upperArm"+s,p.upperArm,0,0);
  a("forearmTwist","forearm"+s,p.forearm*.5,0,0);
  a("hand","forearm"+s,p.forearm,0,0);
  for(const [i,f] of ["thumb","index","middle","ring","pinky"].entries()){
   const len=p.digit*[.7,.95,1,.9,.72][i];
   a(f+"1","hand"+s,p.palm*(i===0?.35:1),i===0?-p.palm*.25:0,p.palm*(.48-i*.24));
   a(f+"2",f+"1"+s,len,0,i===0?p.palm*.12:0);
   a(f+"3",f+"2"+s,len*.72,0,0);
  }
  a("thigh","pelvis",p.hip,0,0);
  a("thighTwist","thigh"+s,0,-p.thigh*.5,0);
  a("shin","thigh"+s,0,-p.thigh,0);
  a("shinTwist","shin"+s,0,-p.shin*.5,0);
  a("foot","shin"+s,0,-p.shin,0);
  a("toe","foot"+s,0,-p.ankle,p.foot);
  if(id==="usagi"){a("ear1","head",p.head*.45,p.head*.65,0);a("ear2","ear1"+s,0,p.head*.85,0);a("ear3","ear2"+s,0,p.head*.85,0);}
 }
 if(id==="usagi"){add("tail1","pelvis",[0,-.035,-.10]);add("tail2","tail1",[0,.015,-.055]);}
 return {profile:id,schema:"WITH_SKELETON_V1",units:"m",axes:"RH_Y_UP_Z_FORWARD",joints,proportions:p,metadata:{synthetic:true,anatomicalLeft:"explicit L; +X in this rest pose only",handMode:id==="usagi"?"rounded_paw_with_independent_digits":"articulated_hand",extensions:id==="usagi"?["ears","tail"]:[],legacyBindingValidated:false}};
}
