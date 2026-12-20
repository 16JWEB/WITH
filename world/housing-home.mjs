export const HOUSING_HOME_NAME='별빛운하 주택';
export const isCanalHome=(id,winter)=>winter&&id==='east-south';
export const HOME_TIERS=Object.freeze([100,150,200,300]);
export const DEFAULT_HOME_LAYOUT=Object.freeze({
 schemaVersion:1, tier:100, manager:Object.freeze({x:-10.25,z:10,yaw:3*Math.PI/4}), interiorDoor:Object.freeze({wall:'south',offset:0})
});

export function buildHousingEntranceIcon(T,door){
 const canvas=document.createElement('canvas');canvas.width=128;canvas.height=128;
 const c=canvas.getContext('2d');c.beginPath();c.arc(64,64,54,0,2*Math.PI);
 c.fillStyle='#382c24';c.fill();c.strokeStyle='#f6c46d';c.lineWidth=6;c.stroke();
 c.beginPath();c.moveTo(33,64);c.lineTo(64,37);c.lineTo(95,64);c.moveTo(42,58);c.lineTo(42,89);c.lineTo(86,89);c.lineTo(86,58);c.moveTo(57,89);c.lineTo(57,72);c.lineTo(71,72);c.lineTo(71,89);
 c.strokeStyle='#fff2c9';c.lineWidth=6;c.lineCap='round';c.lineJoin='round';c.stroke();
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
 const icon=new T.Sprite(new T.SpriteMaterial({map,depthWrite:false,toneMapped:false,fog:false}));
 icon.name='Canal Housing Entrance';icon.position.set(door.x,3.18,door.z+door.side*.28);icon.scale.set(.78,.78,1);return icon;
}
export function buildHousingManager(T,room,layout=DEFAULT_HOME_LAYOUT){
 const {x,z,yaw=0}=layout.manager,root=new T.Group();root.name='Housing Manager';root.position.set(x,0,z);root.rotation.y=yaw;room.root.add(root);
 const material=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.55,...extra});
 const brass=material(0xcf9b55,{metalness:.42}),blue=material(0x25445c),trim=material(0x23303c),lamp=material(0xffd990,{emissive:0xe5a448,emissiveIntensity:.75});
 const add=(geometry,mat,x,y,z)=>{const mesh=new T.Mesh(geometry,mat);mesh.position.set(x,y,z);root.add(mesh);return mesh;};
 add(new T.CylinderGeometry(.46,.51,.13,16),trim,0,.065,0);
 add(new T.CylinderGeometry(.31,.37,.43,14),brass,0,.33,0);
 add(new T.BoxGeometry(.7,.63,.46),blue,0,.88,0);
 add(new T.BoxGeometry(.49,.32,.045),brass,0,.92,.25);
 add(new T.BoxGeometry(.41,.25,.042),trim,0,.92,.274);
 for(const x of [-.115,.115])add(new T.SphereGeometry(.046,10,8),lamp,x,.96,.30);
 add(new T.BoxGeometry(.12,.026,.04),lamp,0,.85,.30);
 add(new T.CylinderGeometry(.025,.028,.2,8),brass,0,1.28,0);
 add(new T.SphereGeometry(.073,10,8),lamp,0,1.43,0);
 room.obstacles.push({x,z,r:.49});
 return {root,x,z,near:p=>(p.x-x)**2+(p.z-z)**2<=2.2**2};
}
export function mountHousingManager({stage,canvas,onOpen}){
 const doc=stage.ownerDocument,button=doc.createElement('button'),dialog=doc.createElement('dialog');
 button.id='housingManagerAction';button.type='button';button.hidden=true;button.textContent='집안 관리';button.title='하우징 관리봇 [F]';button.setAttribute('aria-keyshortcuts','F');button.setAttribute('aria-haspopup','dialog');
 button.style.cssText='position:absolute;z-index:3;transform:translate(-50%,-100%);padding:8px 12px;white-space:nowrap;background:#263c34;color:#fff;border:1px solid #d5b06e;border-radius:9px;font-weight:800';
 dialog.id='housingManagerDialog';dialog.setAttribute('aria-labelledby','housingManagerTitle');
 dialog.style.cssText='width:min(390px,calc(100vw - 28px));max-height:calc(100dvh - 28px);overflow:auto;box-sizing:border-box;padding:20px;border:1px solid #e5bd78;border-radius:16px;background:#243447;color:#fff1d9';
 dialog.innerHTML='<h2 id="housingManagerTitle" style="margin:0 0 8px">집안 관리</h2><p style="margin:0 0 14px">별빛운하 주택 · 기본 100%</p><ul style="padding-left:20px;line-height:1.7"><li>관리봇 위치 변경 · 준비 중</li><li>실내 출입문 위치 변경 · 준비 중</li><li>집 확장 · 준비 중</li></ul><button type="button" style="width:100%;min-height:42px">닫기</button>';
 dialog.querySelector('button').addEventListener('click',()=>dialog.close());
 dialog.addEventListener('close',()=>canvas.focus({preventScroll:true}));
 stage.append(button);doc.body.append(dialog);
 return {button,open(){if(dialog.open)return false;onOpen?.();dialog.showModal();button.hidden=true;return true;}};
}
