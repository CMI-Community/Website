// CMI Radio lab. HLS Packed Audio, RFC 8216 sections 3.4, 4 and 6.
// This test contract accepts MPEG-4 ADTS AAC-LC mono, 48 kHz, one raw data block.
export function getLength(b,i=0) {
  if(b.length-i<7) return 0;
  if(b[i]!==255 || b[i+1]!==0xf1 || (b[i+2]>>2)!==19 ||
     (((b[i+2]&1)<<2) | (b[i+3]>>6))!==1 || (b[i+6]&3)!==0)
    throw new Error('Expected MPEG-4 AAC-LC 48k mono / ADTS no CRC');
  const n=((b[i+3]&3)<<11) | (b[i+4]<<3) | (b[i+5]>>5);
  if(n<8) throw new Error('Invalid frame length');
  return n;
}
export function checkData(b,seq,tail=false) {
  if(!Number.isSafeInteger(seq)||seq<0||seq>=21600 || b.length>65536) throw new Error('Invalid segment');
  let i=0,c=0;
  while(i<b.length){
    const n=getLength(b,i);
    if(!n||i+n>b.length) throw new Error('Incomplete ADTS');
    i+=n; c++;
  }
  if(tail ? !c || c>=188-(seq%2) : c!==188-(seq%2)) throw new Error('Wrong sample count');
  return c;
}
// 188 + 187 AAC frames == 8 seconds. Timestamps are sample-based, never arrival-based.
export function packed(b,seq,tail=false){
  const count=checkData(b,seq,tail);
  const owner=new TextEncoder().encode('com.apple.streaming.transportStreamTimestamp');
  const size=owner.length+9, n=size+10, data=new Uint8Array(10+n+b.length);
  data.set([73,68,51,4,0,0,0,0,0,n,80,82,73,86,0,0,0,size,0,0]);
  data.set(owner,20);
  const pts=Math.ceil(seq*187.5)*1920 % 8589934592;
  new DataView(data.buffer).setBigUint64(10+n-8,BigInt(pts),false);
  data.set(b,10+n);
  return {data,seq,pts,duration:count*1024/48000};
}
export function playlist(list){
  const all=list.slice(-8);
  if(!all.length) throw new Error('Empty playlist');
  return ['#EXTM3U','#EXT-X-VERSION:3','#EXT-X-TARGETDURATION:4','#EXT-X-MEDIA-SEQUENCE:'+all[0].seq,
    ...all.flatMap(s=>['#EXTINF:'+s.duration.toFixed(6)+',',s.seq+'.aac']),''].join('\n');
}
