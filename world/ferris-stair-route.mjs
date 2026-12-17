// West-facing wheel: derive the animated path and solid footprint from the
// same station coordinates in the public and test maps.
export function ferrisStairRoute(w){
 const {x,z}=w,y=w.hub-w.r-5.15;
 const treads=Array.from({length:12},(_,i)=>({x:x-8.95+i*.29,h:(i+1)*y/12,w:.30}));
 const deck={x:x-5.32,h:y,w:.91};
 const minX=treads[0].x-treads[0].w/2,maxX=deck.x+deck.w/2,halfZ=1.4;
 const halfX=(maxX-minX)/2;
 return {
  entry:{x:x-10.40,z},exit:{x:x-10.95,z},
  climbX:minX,climbLength:3.49,thresholdX:x-5.0,platformY:y,treads,deck,width:halfZ*2,
  obstacle:{x:(minX+maxX)/2,z,r:Math.hypot(halfX,halfZ),h:y,halfX,halfZ,cameraSpheres:[],parkRideId:'wheel',ferrisStairs:true}
 };
}

export function ferrisStairsIntercept(a,b,o,padding){
 // Clip the movement segment against the stair's footprint expanded by the
 // locomotion radius. This blocks long dash/jump segments as well as walking.
 let lo=0,hi=1;
 for(const [axis,half] of [['x',o.halfX],['z',o.halfZ]]){
  const d=b[axis]-a[axis],p=a[axis]-o[axis],r=half+padding;
  if(Math.abs(d)<1e-10){if(Math.abs(p)>r)return false;continue;}
  let x=(-r-p)/d,y=(r-p)/d;
  if(x>y)[x,y]=[y,x];
  lo=Math.max(lo,x);hi=Math.min(hi,y);
  if(lo>hi)return false;
 }
 return true;
}
