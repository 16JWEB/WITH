// Each SKU keeps a separate owning cycle. Prices null stay preview-only until approved.
export const SMALL_HOUSING_WINDOW='glass-window';
export const HOUSING_WINDOWS=Object.freeze([
 Object.freeze({id:SMALL_HOUSING_WINDOW,label:'통유리창 (소형)',price:500,width:2.4,height:1.8,centerY:2.45}),
 Object.freeze({id:'glass-window-medium',label:'통유리창 (중형)',price:1000,width:3.6,height:2.2,centerY:2.45}),
 Object.freeze({id:'glass-window-large',label:'통유리창 (대형)',price:1500,width:5.4,height:3,centerY:2.45}),
]);
export const housingWindow=id=>HOUSING_WINDOWS.find(p=>p.id===id);
export const housingWindowReceipt=id=>'shop:housing-window-v1:east-south:'+id;
