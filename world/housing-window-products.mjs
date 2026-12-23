// Each SKU keeps a separate owning cycle. Prices null stay preview-only until approved.
export const SMALL_HOUSING_WINDOW='glass-window';
export const FULL_HOUSING_GLASS_WALL='glass-wall';
export const HOUSING_WINDOWS=Object.freeze([
 Object.freeze({id:SMALL_HOUSING_WINDOW,label:'통유리창 (소형)',price:500,width:2.4,height:1.8,centerY:2.45}),
 Object.freeze({id:'glass-window-medium',label:'통유리창 (중형)',price:1000,width:3.6,height:2.2,centerY:2.45}),
 Object.freeze({id:'glass-window-large',label:'통유리창 (대형)',price:1500,width:5.4,height:3,centerY:2.45}),
 Object.freeze({id:FULL_HOUSING_GLASS_WALL,label:'전면 유리벽',price:5000,fullWall:true}),
]);
export const housingWindow=id=>HOUSING_WINDOWS.find(p=>p.id===id);
// Measure from the actual interior shell, not the outdoor cottage footprint.
export function housingWindowDimensions(room,product){
 if(!product)return null;
 if(!product.fullWall)return {width:product.width,height:product.height,centerY:product.centerY};
 const half=room?.shellHalf??(Number.isFinite(room?.limit)?room.limit+1:12),height=room?.shellHeight??12;
 if(!Number.isFinite(half)||!Number.isFinite(height)||half<4||height<3)return null;
 return {width:2*half-.23,height:height-.23,centerY:height/2};
}
export const housingWindowReceipt=id=>'shop:housing-window-v1:east-south:'+id;
