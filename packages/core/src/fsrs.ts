import {
  createEmptyCard,
  fsrs,
  Rating,
  type Card,
  type Grade as FsrsGrade,
} from 'ts-fsrs';
import type { Grade } from './events';

// request_retention 0.9, fuzz off — deterministic replay for tests and for the
// offline queue's monotonic flush (design.md §M2/M9).
const scheduler = fsrs({ request_retention: 0.9, enable_fuzz: false });

// JSON-safe mirror of ts-fsrs Card; dates cross the SQLite boundary as ISO strings.
export interface SerializedCard {
  due: string;
  stability: number;
  difficulty: number;
  elapsed_days: number;
  scheduled_days: number;
  learning_steps: number;
  reps: number;
  lapses: number;
  state: number;
  last_review: string | null;
}

export interface IntervalPreview {
  intervalMs: number;
  dueAt: string;
  display: string;
}

const ratingByGrade: Record<Grade, FsrsGrade> = {
  again: Rating.Again,
  hard: Rating.Hard,
  good: Rating.Good,
  easy: Rating.Easy,
};

const MS_PER_MINUTE = 60_000;
const MS_PER_DAY = 24 * MS_PER_MINUTE * 60;

export function formatInterval(ms: number): string {
  if (ms < MS_PER_MINUTE * 60) return `${Math.max(1, Math.round(ms / MS_PER_MINUTE))}M`;
  if (ms < MS_PER_DAY * 2) return `${Math.round(ms / (60 * MS_PER_MINUTE))}H`;
  const days = Math.round(ms / MS_PER_DAY);
  if (days < 14) return `${days}D`;
  if (days < 60) return `${Math.round(days / 7)}W`;
  return `${Math.round(days / 30)}MO`;
}

function serializeCard(card: Card): SerializedCard {
  return {
    due: card.due.toISOString(),
    stability: card.stability,
    difficulty: card.difficulty,
    elapsed_days: card.elapsed_days,
    scheduled_days: card.scheduled_days,
    learning_steps: card.learning_steps,
    reps: card.reps,
    lapses: card.lapses,
    state: card.state as number,
    last_review: card.last_review ? card.last_review.toISOString() : null,
  };
}

function deserializeCard(card: SerializedCard): Card {
  return {
    ...card,
    due: new Date(card.due),
    state: card.state as Card['state'],
    last_review: card.last_review ? new Date(card.last_review) : undefined,
  };
}

export function createCard(now: Date): SerializedCard {
  return serializeCard(createEmptyCard(now));
}

// A card is due once ts-fsrs's due time passes; new cards are due by construction.
export function isDue(card: SerializedCard, now: Date): boolean {
  return new Date(card.due).getTime() <= now.getTime();
}

export function previewSchedule(
  card: SerializedCard,
  now: Date,
): Record<Grade, IntervalPreview> {
  const preview = scheduler.repeat(deserializeCard(card), now);
  const out = {} as Record<Grade, IntervalPreview>;
  for (const grade of Object.keys(ratingByGrade) as Grade[]) {
    const rating = ratingByGrade[grade];
    const result = preview[rating];
    out[grade] = {
      intervalMs: result.card.due.getTime() - now.getTime(),
      dueAt: result.card.due.toISOString(),
      display: formatInterval(result.card.due.getTime() - now.getTime()),
    };
  }
  return out;
}

export interface GradeResult {
  card: SerializedCard;
  log: {
    rating: number;
    state: number;
    due: string;
    stability: number;
    difficulty: number;
    elapsed_days: number;
    scheduled_days: number;
    review: string;
  };
}

export function applyGrade(card: SerializedCard, grade: Grade, now: Date): GradeResult {
  const result = scheduler.next(deserializeCard(card), now, ratingByGrade[grade]);
  return {
    card: serializeCard(result.card),
    log: {
      rating: result.log.rating as number,
      state: result.log.state as number,
      due: result.log.due.toISOString(),
      stability: result.log.stability,
      difficulty: result.log.difficulty,
      elapsed_days: result.log.elapsed_days,
      scheduled_days: result.log.scheduled_days,
      review: result.log.review.toISOString(),
    },
  };
}
