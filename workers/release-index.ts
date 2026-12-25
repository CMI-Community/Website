import { z } from "zod";

export const prefix = "website-history/v1/";
const index = prefix + "releases.json";
export const filename = z.string().regex(/^[a-f0-9]{32}\.webp$/);
const key = z.string().regex(/^[a-z0-9-]{1,115}$/);
const line = z.string().trim().min(1).max(280);
const notes = z.tuple([line],line).refine(v => v.length <= 30);
export const record = z.strictObject({
  stamp: z.string().regex(/^d\d{1,20}$/),
  date: z.iso.date(),
  version: z.string().regex(/^(v\d+\.\d+\.\d+(?:-[\w.-]+)?|#\d{1,20})$/).max(55),
  focus: key,
  zh: notes, en: notes,
  pictures: z.array(z.strictObject({
    key, title: z.string().min(1).max(110), file: filename,
    w: z.literal([390,1080]), h: z.number().int().positive().max(1200),
  })).min(2).max(6000),
});
type Release = z.infer<typeof record>;

export async function readPublished(bucket: R2Bucket): Promise<Release[]> {
  const obj = await bucket.get(index);
  return obj ? await obj.json<Release[]>() : [];
}

// Single object replacement makes a complete new release visible without
// exposing a half-written gallery. Repeating a deployment never rewrites it.
export async function prepend(bucket: R2Bucket, entry: Release) {
  const current = await bucket.get(index);
  const past = current ? await current.json<Release[]>() : [];
  if (past.some(item => item.stamp === entry.stamp)) return "already-published";
  const result = await bucket.put(index, JSON.stringify([entry,...past]), {
    httpMetadata: {contentType:"application/json", cacheControl:"no-store"},
    onlyIf: current ? {etagMatches:current.etag} : {etagDoesNotMatch:"*"},
  });
  if (!result) throw Error("Concurrent publication");
  return "published";
}
