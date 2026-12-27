import type { Manifest } from "./contract";
export interface LinkOption {
 key:string; kind:string; title:string; detail?:string; image?:string; href?:string;
}
export interface Note {
 title:string; note:string; text:string; archived:boolean; refs:string[];
 review:Record<string,"keep"|"draft">;
}
export interface ClipView {
 id:string; source:string; received:string; files:Manifest["files"];
 data:Note; revision:number; original:{note:string;text:string}; usage:string[];
}
export const clipKey=(c:Pick<ClipView,"source"|"id">)=>"clip:"+c.source+":"+c.id;
export const fileURL=(c:Pick<ClipView,"source"|"id">,i:number)=>"/api/v1/admin/inbox/"+c.source+"/"+c.id+"/"+i;
export function initialRefs(m:Manifest) {
 return [...new Set([m.container&&"type:"+m.container,m.category&&"category:"+m.category,m.seriesId&&"series:"+m.seriesId,m.eventId&&"event:"+m.eventId,...m.relations??[]].filter((x):x is string=>!!x))];
}
export const displayRef=(key:string,byKey:Map<string,LinkOption>)=>byKey.get(key)?.title??(key.startsWith("informal:")?"非正式 · "+key.slice(9):key);
export function filterClips(items:ClipView[],q:string,selected:string[],byKey:Map<string,LinkOption>) {
 const needle=q.toLocaleLowerCase().trim();
 return items.filter(c=>selected.every(k=>c.data.refs.includes(k))&&(!needle||[c.data.title,c.data.note,c.data.text,c.original.text,c.original.note,...c.data.refs.map(k=>displayRef(k,byKey)),...c.files.map(x=>x.name)].join(" ").toLocaleLowerCase().includes(needle)));
}
