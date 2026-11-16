import { z } from 'zod';

export const gradeSchema = z.enum(['again', 'hard', 'good', 'easy']);
export type Grade = z.infer<typeof gradeSchema>;

// Append-only review log: the offline queue M9 and the streak M5 both derive
// from this stream, so the shape is frozen at the schema level (design.md §M5/M9).
export const reviewEventSchema = z.object({
  id: z.string().min(1),
  trackId: z.string().min(1),
  segmentIndex: z.number().int().min(0),
  grade: gradeSchema,
  gradedAt: z.number().int().positive(),
  audioSource: z.enum(['youtube', 'preview', 'demo', 'unavailable']),
  strategy: z.enum(['one-per-song', 'all-segments']),
});

export type ReviewEvent = z.infer<typeof reviewEventSchema>;

export function parseReviewEvent(value: unknown): ReviewEvent {
  return reviewEventSchema.parse(value);
}

// tzOffsetMinutes is Date.getTimezoneOffset() semantics (UTC minus local), so
// local = utc - offset — not the sign people expect from ISO offsets.
export function dayKey(ts: number, tzOffsetMinutes: number): string {
  const local = ts - tzOffsetMinutes * 60_000;
  return new Date(local).toISOString().slice(0, 10);
}

export function shiftDayKey(key: string, deltaDays: number): string {
  const [y, m, d] = key.split('-').map(Number);
  const shifted = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return shifted.toISOString().slice(0, 10);
}
