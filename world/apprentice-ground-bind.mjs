// Bind dance floor baselines against the sole-aligned display rig, not an idle bob frame.
export function withApprenticeGroundBind(rig,bind){
 const neutral=rig?.userData.apprenticeGroundY;
 if(!Number.isFinite(neutral))return bind();
 const idle=rig.position.y;
 rig.position.y=neutral;
 try{rig.updateWorldMatrix(true,true);return bind();}
 finally{rig.position.y=idle;rig.updateWorldMatrix(true,true);}
}
