// Original stylized gold landing seal, reference-inspired, cosmetic only.
export function createLeniGoldLeap(T,group){
 const parent=group.parent?.parent||group.parent||group,root=new T.Group();root.name='Leni gold landing seal';parent.add(root);root.visible=false;
 const canvas=document.createElement('canvas');canvas.width=canvas.height=512;const c=canvas.getContext('2d');
 c.translate(256,256);c.lineWidth=3;c.strokeStyle='#ffe5a1';c.fillStyle='rgba(160,112,20,.17)';c.beginPath();c.arc(0,0,235,0,Math.PI*2);c.fill();c.stroke();
 for(const r of [224,144]){c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.stroke();}
 c.fillStyle='#ffd66d';
 function star(x,y,r){c.beginPath();for(let k=0;k<10;k++){const a=k*Math.PI/5-Math.PI/2,d=k%2?r*.42:r;c.lineTo(x+Math.cos(a)*d,y+Math.sin(a)*d);}c.closePath();c.fill();}
 for(let i=0;i<12;i++){const a=i*Math.PI/6,x=Math.cos(a)*184,y=Math.sin(a)*184;if(i%3===0){for(let k=0;k<5;k++){const b=k*Math.PI*2/5;c.beginPath();c.ellipse(x+Math.cos(b)*12,y+Math.sin(b)*12,10,7,b,0,Math.PI*2);c.fill();}}else star(x,y,10+i%2*5);}
 // Original rounded puppy emblem, not an extracted game texture.
 c.beginPath();c.ellipse(-78,-12,36,58,-.55,0,Math.PI*2);c.ellipse(78,-12,36,58,.55,0,Math.PI*2);c.fill();c.beginPath();c.ellipse(0,7,81,65,0,0,Math.PI*2);c.fill();
 c.fillStyle='#825723';star(-30,0,13);star(30,0,13);c.beginPath();c.ellipse(0,24,9,6,0,0,Math.PI*2);c.fill();c.strokeStyle='#825723';c.lineWidth=4;c.beginPath();c.arc(-9,33,9,0,Math.PI);c.arc(9,33,9,0,Math.PI);c.stroke();
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
 const material=new T.MeshBasicMaterial({map:tex,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
 const seal=new T.Mesh(new T.PlaneGeometry(3.6,3.6),material);seal.rotation.x=-Math.PI/2;seal.position.y=.035;root.add(seal);
 const beamMat=new T.MeshBasicMaterial({color:0xffe09a,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending});
 const beam=new T.Mesh(new T.CylinderGeometry(.13,.45,2.7,12,1,true),beamMat);beam.position.y=1.35;root.add(beam);
 const ringMat=new T.MeshBasicMaterial({color:0xffdf81,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending});
 const ring=new T.Mesh(new T.RingGeometry(.83,1,48),ringMat);ring.rotation.x=-Math.PI/2;ring.position.y=.06;root.add(ring);
 const sparkGeo=new T.OctahedronGeometry(.09),sparkMat=new T.MeshBasicMaterial({color:0xffe9a2,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending});
 const sparks=Array.from({length:24},(_,i)=>{const s=new T.Mesh(sparkGeo,sparkMat);root.add(s);return s;});
 const pos=new T.Vector3();let state='idle',age=0;
 function place(target){if(target&&[target.x,target.y,target.z].every(Number.isFinite))pos.set(target.x,target.y,target.z);else group.parent.getWorldPosition(pos);parent.worldToLocal(pos);root.position.copy(pos);}
 function reset(){root.visible=false;state='idle';age=0;material.opacity=beamMat.opacity=ringMat.opacity=sparkMat.opacity=0;}
 function update(dt,kind,p,target){
  if(kind==='prep'){reset();return;}
  if(kind==='flight'){
   if(state!=='flight'){
    state='flight';age=0;
    // A missing forecast must never fall back to a moving foot decal.
    root.visible=!!target&&[target.x,target.y,target.z].every(Number.isFinite);
    if(root.visible)place(target);
   }
   material.opacity=.80+.12*Math.min(1,p*3);seal.scale.setScalar(1);beamMat.opacity=ringMat.opacity=sparkMat.opacity=0;return;
  }
  if(kind==='land'&&state!=='land'&&state!=='spent'){state='land';age=0;place(target);root.visible=true;seal.scale.setScalar(1);}
  if(state==='land'){
   age+=dt;const u=Math.min(1,age/.68),burst=Math.max(0,1-age/.36);
   material.opacity=.92*(1-u);beamMat.opacity=.85*burst;ringMat.opacity=.9*burst;sparkMat.opacity=.95*(1-u);beam.scale.set(.8+u*.65,1+u*.4,.8+u*.65);ring.scale.setScalar(.35+2.1*u);
   for(let i=0;i<sparks.length;i++){const a=i*Math.PI*2/sparks.length,r=.18+(1.1+(i%4)*.25)*u;sparks[i].position.set(Math.cos(a)*r,.15+Math.sin(Math.PI*u)*(1+(i%5)*.19),Math.sin(a)*r);sparks[i].rotation.set(u*5+i,u*4,0);sparks[i].scale.setScalar(1-u*.7);}
   if(u>=1){reset();state='spent';}
  }else if(kind!=='land')reset();
 }
 return {update,reset,dispose(){reset();parent.remove(root);tex.dispose();for(const o of [seal,beam,ring]){o.geometry.dispose();o.material.dispose();}sparkGeo.dispose();sparkMat.dispose();}};
}
