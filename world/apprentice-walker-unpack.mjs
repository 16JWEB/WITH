// Lossless transport for the approved walker: only the paired boot buffers are encoded.
// Rebuild a standard GLB byte-for-byte before handing it to GLTFLoader.
export function unpackApprenticeWalker(bytes){
 const input=new Uint8Array(bytes),view=new DataView(bytes);
 if(input.length<8||view.getUint32(0,false)!==0x57504b31)throw Error("Invalid walker pack signature");
 const headerLength=view.getUint32(4,true),headerEnd=8+headerLength;
 if(headerEnd>input.length)throw Error("Invalid walker pack header");
 const h=JSON.parse(new TextDecoder().decode(input.subarray(8,headerEnd)));
 if(!Number.isSafeInteger(h.length)||h.length<12||h.length>64*1024*1024||!Array.isArray(h.segments)||!Array.isArray(h.derived))throw Error("Invalid walker pack layout");
 const spans=[...h.segments.map(s=>[s.offset,s.length]),...h.derived.map(s=>[s.target,s.length])].sort((a,b)=>a[0]-b[0]);
 let end=0;
 for(const [offset,length] of spans){
  if(!Number.isSafeInteger(offset)||!Number.isSafeInteger(length)||offset!==end||length<=0||end+length>h.length)throw Error("Walker pack has invalid ranges");
  end+=length;
 }
 if(end!==h.length)throw Error("Incomplete walker pack");
 const output=new Uint8Array(h.length),outView=new DataView(output.buffer);
 let cursor=headerEnd;
 for(const s of h.segments){
  if(cursor+s.length>input.length)throw Error("Truncated walker pack");
  const block=input.subarray(cursor,cursor+s.length);
  if(s.mode==="raw")output.set(block,s.offset);
  else {
   if(!["shuffle","xor-shuffle","delta-shuffle"].includes(s.mode)||!Number.isSafeInteger(s.stride)||s.stride<=0||s.length%s.stride)throw Error("Invalid walker stream");
   const rows=s.length/s.stride;
   for(let lane=0;lane<s.stride;lane++){
    let previous=0;
    for(let row=0;row<rows;row++){
     const encoded=block[lane*rows+row];
     const value=s.mode==="xor-shuffle"?encoded^previous:s.mode==="delta-shuffle"?(encoded+previous)&255:encoded;
     output[s.offset+row*s.stride+lane]=value;previous=value;
    }
   }
  }
  cursor+=s.length;
 }
 if(cursor!==input.length)throw Error("Unused walker pack bytes");
 for(const s of h.derived){
  if(!h.segments.some(x=>x.offset===s.source&&x.length===s.length)||!Array.isArray(s.patches))throw Error("Invalid mirrored walker stream");
  output.set(output.subarray(s.source,s.source+s.length),s.target);
  const stop=s.target+s.length;
  if(s.mode==="mirror32"){
   if(s.length%12)throw Error("Invalid mirrored float stream");
   for(let i=s.target+3;i<stop;i+=12)output[i]^=128;
  }else if(s.mode==="joints"){
   if(s.length%8)throw Error("Invalid mirrored joint stream");
   for(let i=s.target;i<stop;i+=8)for(let j=0;j<3;j++){const offset=i+j*2;outView.setUint16(offset,outView.getUint16(offset,true)+13,true);}
  }else if(s.mode==="winding"){
   if(s.length%6)throw Error("Invalid mirrored index stream");
   for(let i=s.target;i<stop;i+=6){const second=outView.getUint16(i+2,true),third=outView.getUint16(i+4,true);outView.setUint16(i+2,third,true);outView.setUint16(i+4,second,true);}
  }else if(s.mode!=="copy")throw Error("Unknown mirrored stream");
  for(const [offset,value] of s.patches){
   if(!Number.isSafeInteger(offset)||offset<0||offset>=s.length||!Number.isInteger(value)||value<0||value>255)throw Error("Invalid walker byte correction");
   output[s.target+offset]=value;
  }
 }
 if(outView.getUint32(0,false)!==0x676c5446||outView.getUint32(8,true)!==h.length)throw Error("Invalid reconstructed walker GLB");
 return output.buffer;
}
