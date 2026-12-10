import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {makeLimb} from './rig-v3.js';
import {reference} from './royal-usagi-reference.mjs';
import {createRoyalFanMesh,createRoyalFanIdle,stepRoyalFanIdle,ROYAL_FAN_TIMING} from './royal-fan-prototype.mjs';
const $=id=>document.getElementById(id);
const renderer=new T.WebGLRenderer({canvas:$('view'),antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=T.SRGBColorSpace;
const scene=new T.Scene();scene.background=new T.Color(0x343247);
scene.add(new T.HemisphereLight(0xfff5de,0x9e9dbc,2.4));
const light=new T.DirectionalLight(0xffe7bb,3);light.position.set(3,5,4);scene.add(light);
const camera=new T.PerspectiveCamera(36,1,.1,30);camera.position.set(3.3,2.15,5.2);
const controls=new OrbitControls(camera,renderer.domElement);controls.target.set(0,1.5,0);controls.enableDamping=true;controls.enablePan=false;controls.update();
const m=reference(T,scene,renderer),rig=m.rig;
const limbs=[-1,1].map(side=>{const arm=makeLimb(T,m.plush,{side,kind:'arm'});rig.add(arm.group);return arm;});
m.arms.forEach(a=>a.visible=false);
const robe=new T.Group();rig.add(robe);
const red=new T.MeshStandardMaterial({color:0xaa1831,roughness:.63,side:T.DoubleSide});
const gold=new T.MeshStandardMaterial({color:0xd9ad55,metalness:.55,roughness:.4});
const black=new T.MeshStandardMaterial({color:0x201c21,roughness:.8});
const jade=new T.MeshStandardMaterial({color:0x6eae83,roughness:.38});
function ell(p,mat,x,y,z,sx,sy,sz){const o=new T.Mesh(new T.SphereGeometry(1,24,16),mat);o.position.set(x,y,z);o.scale.set(sx,sy,sz);p.add(o);return o;}
function ring(p,mat,y,rx,rz,t){const o=new T.Mesh(new T.TorusGeometry(1,t,8,48),mat);o.rotation.x=Math.PI/2;o.scale.set(rx,rz,1);o.position.y=y;p.add(o);return o;}
const profile=[[.13,.74],[.22,.77],[.38,.72],[.57,.69],[.75,.77],[.89,.94],[.94,.91]].map(([y,r])=>new T.Vector2(r,y));
const gown=new T.Mesh(new T.LatheGeometry(profile,48),red);gown.scale.z=.91;robe.add(gown);
ring(robe,gold,.18,.765,.70,.018);ring(robe,black,.55,.71,.65,.065);
ell(robe,jade,0,.55,.72,.13,.07,.026);
ell(robe,gold,0,.76,.78,.22,.22,.035);
ell(robe,red,0,.76,.81,.183,.183,.021);
const hat=new T.Group();robe.add(hat);ell(hat,black,0,1.91,-.015,.65,.27,.54);
ell(hat,black,0,2.10,-.12,.40,.28,.35);
for(const side of [-1,1])ell(hat,black,side*.17,2.35,-.20,.09,.26,.12);
ring(hat,gold,1.82,.63,.53,.014);
const shoes=m.feet.map(f=>ell(f,black,0,-.025,.055,.19,.18,.245));
const sleevePairs=limbs.map(a=>{const sleeve=new T.Mesh(new T.CylinderGeometry(.17,.22,.23,20,1,true),red);sleeve.position.y=-.10;a.bones[0].add(sleeve);return sleeve;});
// Fan is attached to a real native wrist bone; artwork is a replaceable placeholder.
const fan=createRoyalFanMesh(T,{compact:true});limbs[0].bones[2].add(fan.root);fan.root.position.set(0,-.078,.04);fan.root.scale.setScalar(1.12);
const state=createRoyalFanIdle(),v=(x,y,z)=>new T.Vector3(x,y,z),down=v(0,-1,0);
const tmp=new T.Vector3(),q=new T.Quaternion();
function armIK(a,shoulder,target,bend){
 a.group.position.copy(shoulder);const delta=target.clone().sub(shoulder);
 const d=T.MathUtils.clamp(delta.length(),.05,.489),axis=delta.normalize();
 const L1=.219,L2=.281,along=(L1*L1-L2*L2+d*d)/(2*d),h=Math.sqrt(Math.max(0,L1*L1-along*along));
 const pole=bend.clone().addScaledVector(axis,-bend.dot(axis)).normalize();
 const elbow=shoulder.clone().addScaledVector(axis,along).addScaledVector(pole,h);
 const hand=shoulder.clone().addScaledVector(axis,d);
 const upper=elbow.clone().sub(shoulder).normalize(),lower=hand.clone().sub(elbow).normalize();
 a.bones[0].quaternion.setFromUnitVectors(down,upper);
 a.bones[1].quaternion.copy(a.bones[0].quaternion).invert().multiply(q.setFromUnitVectors(down,lower));
 a.bones[2].quaternion.identity();
}
function pose(p){
 const a=p.raise,b=p.opposite,w=p.wave;
 const leftShoulder=v(-.60,.72,.24).lerp(v(-.34,.75,.48),b);
 const rightShoulder=v(.60,.72,.24).lerp(v(.34,.75,.48),b);
 const leftTarget=v(-.79,.31,.30).lerp(v(-.69,1.02,.57),a).lerp(v(-.025,.83,.83),b);
 const rightTarget=v(.79,.31,.30).lerp(v(.025,.83,.83),b);
 armIK(limbs[0],leftShoulder,leftTarget,v(-1,0,0));armIK(limbs[1],rightShoulder,rightTarget,v(1,0,0));
 rig.updateMatrixWorld(true);
 // Aim the fan's upper edge toward the lower cheek while oscillating its face plane gently.
 const wrist=limbs[0].bones[2];wrist.getWorldQuaternion(q);
 const worldEuler=new T.Euler(a*(-.28+.42*w),a*(.54-.20*w),-.24*(1-a)+.18*a);
 const aim=new T.Quaternion().setFromEuler(worldEuler);
 fan.root.quaternion.copy(q.invert()).multiply(aim);
 fan.setOpen(p.open);
}
const idle={phase:'rest',open:0,raise:0,wave:0,opposite:0,stroke:0};
const floor=new T.Mesh(new T.CircleGeometry(2.3,48),new T.MeshStandardMaterial({color:0x797082,roughness:1}));floor.rotation.x=-Math.PI/2;scene.add(floor);
let last=performance.now(),blockedUntil=0;
$('move').onclick=()=>{blockedUntil=performance.now()+1500;};$('reset').onclick=()=>{state.time=-1;state.waited=0;};
$('front').onclick=()=>{camera.position.set(0,1.7,6.3);controls.update();};
$('side').onclick=()=>{camera.position.set(6.3,1.7,0);controls.update();};
$('skip').onclick=()=>{if($('equip').checked){state.waited=ROYAL_FAN_TIMING.wait;state.time=-1;}};
function frame(now){const dt=Math.min(.1,(now-last)/1000);last=now;
 const equipped=$('equip').checked,clothed=$('robe').checked,blocked=now<blockedUntil;
 robe.visible=clothed;shoes.forEach(x=>x.visible=clothed);sleevePairs.forEach(x=>x.visible=clothed);fan.root.visible=equipped;
 const p=stepRoyalFanIdle(state,dt,{equipped,stationary:!blocked,blocked});pose(equipped?p:idle);
 $('status').textContent=!equipped?'부채 미착용 — 특수 모션 없음':blocked?'이동 감지 — 취소':p.active?(p.phase==='fan'?'얼굴 부채질 '+p.stroke+'/4':p.phase):'대기 '+Math.max(0,ROYAL_FAN_TIMING.wait-state.waited).toFixed(1)+'초';
 const c=$('view'),width=c.clientWidth,height=c.clientHeight;
 if(c.width!==Math.round(width*renderer.getPixelRatio())||c.height!==Math.round(height*renderer.getPixelRatio())){renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix();}
 controls.update();renderer.render(scene,camera);requestAnimationFrame(frame);
}
document.addEventListener('visibilitychange',()=>{state.waited=0;state.time=-1;last=performance.now();});
requestAnimationFrame(frame);
