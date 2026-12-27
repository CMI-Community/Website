import { z } from "zod";

const file = z.object({
  name: z.string().min(1).max(220).refine(s => !/[\\/\r\n]/.test(s)),
  mime: z.string().regex(/^[a-z0-9.+-]+\/[a-z0-9.+-]+$/).max(110),
  bytes: z.number().int().min(1).max(16 * 1024 * 1024),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
  capturedAt: z.string().max(80).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional()
}).strict().refine(f => (f.latitude === undefined) === (f.longitude === undefined));
export const manifestSchema = z.object({
  version:z.literal(1), id:z.string().uuid(), createdAt:z.string().datetime(),
  text:z.string().max(50000), note:z.string().max(4000),
  container:z.string().max(128).optional(), category:z.string().max(240).optional(),
  seriesId:z.string().max(160).optional(), eventId:z.string().max(500).optional(),
  relations:z.array(z.string().max(600).regex(/^(?:series|event|category|type|informal):.+$/)).max(64).optional(),
  files:z.array(file).max(50)
}).strict().refine(m => m.files.length || m.text.trim() || m.note.trim())
  .refine(m => m.files.reduce((n,f) => n+f.bytes,0) <= 64 * 1024 * 1024);
export type Manifest = z.infer<typeof manifestSchema>;
