// One visible preview per chooser; selecting the current button again turns it off.
export function createPreviewSelection({buttons,hide=()=>{}}){
 let active=null;
 const paint=()=>{for(const [id,button] of buttons())button.setAttribute('aria-pressed',String(active!==null&&active===id));};
 function clear(){active=null;hide();paint();}
 return {clear,paint,get active(){return active;},toggle(id,show){if(active===id){clear();return false;}clear();active=id;paint();try{if(show?.()===false){clear();return false;}}catch(e){clear();throw e;}return true;}};
}
