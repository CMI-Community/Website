// One unfragmented mono AAC track, preserving every encoded sample. The first
// sample's offset is independent of the exact bitrate, so byte seeks are cheap.
import {getLength} from './packing.mjs';
export function cat(...parts){
 const bytes=new Uint8Array(parts.reduce((n,x)=>n+x.byteLength,0));let p=0;
 for(const a of parts){bytes.set(a,p);p+=a.byteLength}
 return bytes;
}
const bin=(...a)=>Uint8Array.of(...a),txt=s=>new TextEncoder().encode(s);
const zeros=n=>new Uint8Array(n);
const u16=n=>bin(n>>>8,n);
const u32=(...ns)=>{let a=zeros(ns.length*4);const dv=new DataView(a.buffer);ns.forEach((v,i)=>dv.setUint32(i*4,v));return a};
const box=(name,...parts)=>cat(u32(8+parts.reduce((n,p)=>n+p.length,0)),txt(name),...parts);
const full=(name,...parts)=>box(name,u32(0),...parts);
const desc=(type,x)=>cat(bin(type,x.length),x);
const matrix=u32(65536,0,0,0,65536,0,0,0,1073741824);
export function splitADTS(b){
 let i=0,j=0;const sizes=[],payload=new Uint8Array(b.length);
 while(i<b.length){
  const len=getLength(b,i);if(!len||i+len>b.length)throw Error('bad packet');
  payload.set(b.subarray(i+7,i+len),j);sizes.push(len-7);i+=len;j+=len-7
 }
 return {bytes:payload.subarray(0,j),sizes:u32(...sizes)};
}
export function m4a(sizes,total){
 const count=sizes.byteLength/4,ticks=count*1024,scale=48000;
 const ftyp=box('ftyp',txt('M4A '),u32(512),txt('M4A isommp42'));
 const mvhd=full('mvhd',u32(0,0,scale,ticks,65536),u16(256),zeros(10),matrix,zeros(24),u32(2));
 const tkhd=box('tkhd',u32(7,0,0,1,0,ticks,0,0,0),u16(256),u16(0),matrix,u32(0,0));
 const mdhd=full('mdhd',u32(0,0,scale,ticks),u16(0x55c4),u16(0));
 const hdlr=full('hdlr',u32(0),txt('soun'),zeros(12),txt('CMI Radio\0'));
 const smhd=full('smhd',u32(0)),dinf=box('dinf',full('dref',u32(1),box('url ',u32(1))));
 const cfg=desc(4,cat(bin(64,21,0,8,0),u32(128000,96000),desc(5,bin(0x11,0x88))));
 const esds=full('esds',desc(3,cat(bin(0,1,0),cfg,desc(6,bin(2)))));
 const aac=box('mp4a',zeros(6),u16(1),zeros(8),u16(1),u16(16),zeros(4),u32(scale*65536),esds);
 const stbl=box('stbl',full('stsd',u32(1),aac),full('stts',u32(1,count,1024)),
  full('stsc',u32(1,1,count,1)),full('stsz',u32(0,count),sizes),full('stco',u32(1,0)));
 const moov=box('moov',mvhd,box('trak',tkhd,box('mdia',mdhd,hdlr,box('minf',smhd,dinf,stbl))));
 const h=cat(ftyp,moov,u32(total+8),txt('mdat'));
 new DataView(h.buffer).setUint32(h.length-12,h.length);
 return h;
}
