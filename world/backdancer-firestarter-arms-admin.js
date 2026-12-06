// Read-only Usagi timing reference, human-specific bounded asymmetric accents.
export function refineHumanFirestarterArms(T,frames,referencePose){
 const rad=Math.PI/180,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
 const windows=[{a:30,b:84,passive:0},{a:90,b:132,passive:1},{a:216,b:270,passive:0}];
 const axisX=new T.Vector3(1,0,0),Q=a=>new T.Quaternion().fromArray(a),rot=(x,y,z)=>new T.Quaternion().setFromEuler(new T.Euler(x*rad,y*rad,z*rad,'XYZ'));
 const channels=frames.map((_,i)=>{const p=referencePose(i/30);return [0,1].map(i=>[...p.arms[i],p.armYaw[i],p.upperArmTwist[i],p.forearmTwist[i],p.wristSide[i],p.wristTwist[i]]);});
 for(const f of frames){
  const win=windows.find(w=>f.frame>=w.a&&f.frame<=w.b);if(!win)continue;
  const n=f.frame,w=smooth((n-win.a)/6)*smooth((win.b-n)/6);if(!w)continue;
  for(const [i,s] of ['R','L'].entries()){
   const d=s==='R'?1:-1,p=channels[n][i],passive=i===win.passive,lo=Math.floor(n/6)*6,hi=Math.min(480,lo+6),t=(n-lo)/6;
   const mid=channels[Math.round((win.a+win.b)/2)][i],coarse=channels[lo][i].map((v,j)=>v+(channels[hi][i][j]-v)*t);
   const delta=p.map((v,j)=>v-(passive?mid[j]:coarse[j]));
   const upper=Q(f.joints['upperArm'+s]);
   upper.premultiply(rot(clamp(delta[4]*.20,-8,8)*w,clamp(delta[1]*.32,-12,12)*w,clamp(d*delta[0]*.32,-14,14)*w)).multiply(new T.Quaternion().setFromAxisAngle(axisX,clamp(p[5]*.22,-12,12)*rad*w)).normalize();
   f.joints['upperArm'+s]=upper.toArray();
   const elbow=Q(f.joints['forearm'+s]),bend=2*Math.atan2(-d*elbow.y,elbow.w)/rad;
   const target=clamp(bend+(passive?clamp(delta[2]*.7,-15,15):clamp((p[2]-bend)*.42+delta[2]*.22,-32,32))*w,0,145);
   f.joints['forearm'+s]=rot(0,-d*target,0).multiply(new T.Quaternion().setFromAxisAngle(axisX,clamp(p[6]*.30,-22,22)*rad*w)).normalize().toArray();
   const wrist=Q(f.joints['hand'+s]);wrist.multiply(rot(clamp(p[8]*.25,-12,12)*w,clamp(p[7]*.42,-20,20)*w,clamp(-d*p[3]*.5,-24,24)*w)).normalize();f.joints['hand'+s]=wrist.toArray();
   const clav=Q(f.joints['clavicle'+s]);clav.multiply(rot(0,clamp(delta[4]*.10,-4,4)*w,clamp(d*delta[0]*.08,-5,5)*w)).normalize();f.joints['clavicle'+s]=clav.toArray();
  }
 }
 return frames;
}
