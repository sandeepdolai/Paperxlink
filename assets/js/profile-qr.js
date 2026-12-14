// QR Model 2, version 5-L, byte mode, mask 0. One Reed-Solomon block:
// 108 data codewords, 26 correction codewords, seven remainder bits.
// Fixed version comfortably accommodates the hosted 30-character username.
(function(root){
'use strict';
const size=37, capacity=108, ecc=26, quiet=4, total=size+quiet*2;
function multiply(x,y){let z=0;while(y){if(y&1)z^=x;y>>>=1;x=(x<<1)^((x&128)?0x11d:0)}return z}
function codewords(text){
 const bytes=new TextEncoder().encode(text);
 if(!bytes.length||bytes.length>106)throw new RangeError('QR URL must contain 1–106 bytes.');
 const bits=[];
 const append=(value,length)=>{for(let i=length-1;i>=0;i--)bits.push((value>>>i)&1)};
 append(4,4);append(bytes.length,8);for(const b of bytes)append(b,8);
 append(0,Math.min(4,capacity*8-bits.length));while(bits.length%8)bits.push(0);
 const data=[];for(let i=0;i<bits.length;i+=8)data.push(bits.slice(i,i+8).reduce((a,b)=>(a<<1)|b,0));
 for(let i=0;data.length<capacity;i++)data.push(i%2?0x11:0xec);
 let generator=[1],r=1;
 for(let i=0;i<ecc;i++){const next=new Array(generator.length+1).fill(0);generator.forEach((v,j)=>{next[j]^=v;next[j+1]^=multiply(v,r)});generator=next;r=multiply(r,2)}
 const remainder=[...data,...Array(ecc).fill(0)];
 for(let i=0;i<data.length;i++){const factor=remainder[i];for(let j=0;j<generator.length;j++)remainder[i+j]^=multiply(generator[j],factor)}
 return [...data,...remainder.slice(capacity)];
}
function matrix(text){
 const cells=Array.from({length:size},()=>Array(size).fill(null));
 const set=(x,y,b)=>{if(x>=0&&x<size&&y>=0&&y<size)cells[y][x]=!!b};
 for(let i=0;i<size;i++){set(6,i,i%2===0);set(i,6,i%2===0)}
 for(const [cx,cy] of [[3,3],[size-4,3],[3,size-4]])for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){const d=Math.max(Math.abs(dx),Math.abs(dy));set(cx+dx,cy+dy,d!==2&&d!==4)}
 for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)set(30+dx,30+dy,Math.max(Math.abs(dx),Math.abs(dy))!==1);
 const format=0x77c4, bit=i=>(format>>>i)&1;
 for(let i=0;i<=5;i++)set(8,i,bit(i));
 set(8,7,bit(6));set(8,8,bit(7));set(7,8,bit(8));
 for(let i=9;i<15;i++)set(14-i,8,bit(i));
 for(let i=0;i<8;i++)set(size-1-i,8,bit(i));
 for(let i=8;i<15;i++)set(8,size-15+i,bit(i));
 set(8,size-8,true);
 const words=codewords(text);let k=0;
 for(let right=size-1;right>=1;right-=2){
  if(right===6)right=5;
  for(let v=0;v<size;v++){const y=((right+1)&2)===0?size-1-v:v;
   for(let j=0;j<2;j++){const x=right-j;if(cells[y][x]!==null)continue;const b=k<words.length*8?((words[k>>>3]>>>(7-(k&7)))&1):0;set(x,y,b^((x+y)%2===0));k++}
  }
 }
 if(k!==words.length*8+7)throw Error('Unexpected QR module count');
 return cells;
}
function svg(cells){
 let path='';cells.forEach((row,y)=>row.forEach((v,x)=>{if(v)path+='M'+(x+quiet)+' '+(y+quiet)+'h1v1h-1z'}));
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+total+' '+total+'" width="'+total+'" height="'+total+'" shape-rendering="crispEdges"><rect width="'+total+'" height="'+total+'" fill="#fff"/><path fill="#000" d="'+path+'"/></svg>';
}
function canvas(cells,doc=root.document){
 const scale=16,el=doc.createElement('canvas');el.width=el.height=total*scale;
 const ctx=el.getContext('2d');if(!ctx)throw Error('PNG rendering is unavailable.');
 ctx.fillStyle='#fff';ctx.fillRect(0,0,el.width,el.height);ctx.fillStyle='#000';
 cells.forEach((row,y)=>row.forEach((v,x)=>{if(v)ctx.fillRect((x+quiet)*scale,(y+quiet)*scale,scale,scale)}));return el;
}
root.PaperStishQR=Object.freeze({matrix,svg,canvas});
})(globalThis);
