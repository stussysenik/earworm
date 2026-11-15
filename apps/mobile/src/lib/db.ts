import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';
import {
  applyGrade,
  buildSegments,
  createCard,
  parseReviewEvent,
  type Grade,
  type SegmentStrategy,
  type SerializedCard,
} from '@earworm/core';

let instance: SQLiteDatabase | null = null;

const SCHEMA = `
PRAGMA journal_mode = WAL;
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS tracks (
  track_id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  artist TEXT NOT NULL,
  album TEXT NOT NULL DEFAULT '',
  artwork_url TEXT,
  duration_ms INTEGER NOT NULL DEFAULT 0,
  added_at TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'spotify',
  fetched_at TEXT,
  unavailable_at TEXT
);
CREATE TABLE IF NOT EXISTS fsrs_cards (
  track_id TEXT NOT NULL,
  segment_index INTEGER NOT NULL DEFAULT 0,
  due TEXT NOT NULL,
  payload TEXT NOT NULL,
  PRIMARY KEY (track_id, segment_index)
);
CREATE INDEX IF NOT EXISTS idx_cards_due ON fsrs_cards (due);
CREATE TABLE IF NOT EXISTS review_log (
  id TEXT PRIMARY KEY,
  track_id TEXT NOT NULL,
  segment_index INTEGER NOT NULL,
  grade TEXT NOT NULL,
  graded_at INTEGER NOT NULL,
  audio_source TEXT NOT NULL,
  strategy TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_log_time ON review_log (graded_at);
CREATE TABLE IF NOT EXISTS audio_matches (
  track_id TEXT PRIMARY KEY,
  youtube_id TEXT NOT NULL,
  confidence REAL NOT NULL DEFAULT 0.8,
  flagged INTEGER NOT NULL DEFAULT 0,
  resolved_at INTEGER NOT NULL,
  source TEXT NOT NULL DEFAULT 'auto'
);
CREATE TABLE IF NOT EXISTS previews (
  track_id TEXT PRIMARY KEY,
  preview_url TEXT NOT NULL,
  duration_s INTEGER NOT NULL DEFAULT 0,
  provider TEXT NOT NULL DEFAULT 'deezer',
  resolved_at INTEGER NOT NULL
);
`;

// Installs before the provenance columns have empty source/unavailable_at;
// backfill in place instead of dropping user data. Column adds are
// existence-checked so fresh installs (which already have the columns) no-op.
function migrate(database: SQLiteDatabase): void {
  const trackCols = new Set(
    database.getAllSync<{ name: string }>('PRAGMA table_info(tracks)').map((c) => c.name),
  );
  if (!trackCols.has('source')) {
    database.execSync(`ALTER TABLE tracks ADD COLUMN source TEXT NOT NULL DEFAULT 'spotify'`);
    database.execSync(`UPDATE tracks SET source = 'demo' WHERE track_id LIKE 'demo-%'`);
  }
  if (!trackCols.has('fetched_at')) {
    database.execSync('ALTER TABLE tracks ADD COLUMN fetched_at TEXT');
  }
  if (!trackCols.has('unavailable_at')) {
    database.execSync('ALTER TABLE tracks ADD COLUMN unavailable_at TEXT');
  }
  const amCols = new Set(
    database.getAllSync<{ name: string }>('PRAGMA table_info(audio_matches)').map((c) => c.name),
  );
  if (!amCols.has('source')) {
    database.execSync(`ALTER TABLE audio_matches ADD COLUMN source TEXT NOT NULL DEFAULT 'auto'`);
  }
  database.execSync('PRAGMA user_version = 2');
}

export function db(): SQLiteDatabase {
  if (!instance) {
    instance = openDatabaseSync('earworm.db');
    instance.execSync(SCHEMA);
    migrate(instance);
  }
  return instance;
}

export type TrackSource = 'spotify' | 'demo';

export interface TrackRow {
  track_id: string;
  title: string;
  artist: string;
  album: string;
  artwork_url: string | null;
  duration_ms: number;
  added_at: string;
  source: string;
  fetched_at: string | null;
  unavailable_at: string | null;
}

export interface DueRow {
  track_id: string;
  title: string;
  artist: string;
  artwork_url: string | null;
  duration_ms: number;
  segment_index: number;
  due: string;
  payload: string;
}

// Settings stay key/value — one table for goal, strategy, appearance, sync state.
export function getSetting(key: string, fallback = ''): string {
  const row = db().getFirstSync<{ value: string }>(
    'SELECT value FROM meta WHERE key = ?',
    [key],
  );
  return row?.value ?? fallback;
}

export function setSetting(key: string, value: string): void {
  db().runSync('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)', [key, value]);
}

export function getSegmentStrategy(): SegmentStrategy {
  return getSetting('segmentStrategy', 'one-per-song') === 'all-segments'
    ? 'all-segments'
    : 'one-per-song';
}

export function getDailyGoal(): number {
  const goal = Number(getSetting('dailyGoal', '20'));
  return Number.isFinite(goal) && goal > 0 ? Math.floor(goal) : 20;
}

export function getSnippetSeconds(): number {
  const seconds = Number(getSetting('snippetSeconds', '15'));
  return Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 15;
}

// `source` is part of the write, not inferred: demo seeds pass 'demo',
// Spotify sync passes 'spotify'. Reappearing tracks clear unavailable_at.
export function upsertTracks(
  tracks: ReadonlyArray<{
    trackId: string;
    title: string;
    artist: string;
    album?: string;
    artworkUrl?: string | null;
    durationMs?: number;
    addedAt?: string;
  }>,
  source: TrackSource,
): number {
  const fetchedAt = new Date().toISOString();
  const database = db();
  const statement = database.prepareSync(
    `INSERT OR REPLACE INTO tracks
     (track_id, title, artist, album, artwork_url, duration_ms, added_at, source, fetched_at, unavailable_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
  );
  try {
    for (const track of tracks) {
      statement.executeSync([
        track.trackId,
        track.title,
        track.artist,
        track.album ?? '',
        track.artworkUrl ?? null,
        Math.max(0, Math.floor(track.durationMs ?? 0)),
        track.addedAt ?? '',
        source,
        fetchedAt,
      ]);
    }
  } finally {
    statement.finalizeSync();
  }
  ensureCards(getSegmentStrategy());
  setSetting('lastSyncAt', new Date().toISOString());
  return tracks.length;
}

// The demo set exists so a fresh install opens to a working deck. Once real
// Spotify saves exist it is noise — the fake rows and their cards go, and the
// review log goes with them so counts stay honest.
export function dropDemoLibrary(): number {
  const real = db().getFirstSync<{ n: number }>(
    `SELECT count(*) AS n FROM tracks WHERE source = 'spotify'`,
  );
  if (!real || real.n === 0) return 0;
  db().runSync(
    `DELETE FROM fsrs_cards WHERE track_id IN (SELECT track_id FROM tracks WHERE source = 'demo')`,
  );
  db().runSync(
    `DELETE FROM audio_matches WHERE track_id IN (SELECT track_id FROM tracks WHERE source = 'demo')`,
  );
  db().runSync(
    `DELETE FROM review_log WHERE track_id IN (SELECT track_id FROM tracks WHERE source = 'demo')`,
  );
  return db().runSync(`DELETE FROM tracks WHERE source = 'demo'`).changes;
}

// Sync reconciliation: rows below are spotify-sourced only; vanished ids get
// unavailable_at stamped, never deleted — FSRS history is per song.
export function knownSpotifyTrackIds(): string[] {
  return db()
    .getAllSync<{ track_id: string }>(`SELECT track_id FROM tracks WHERE source = 'spotify'`)
    .map((row) => row.track_id);
}

export function markSpotifyTracksUnavailable(ids: readonly string[]): number {
  if (ids.length === 0) return 0;
  const now = new Date().toISOString();
  const database = db();
  let marked = 0;
  for (let start = 0; start < ids.length; start += 200) {
    const chunk = ids.slice(start, start + 200);
    const placeholders = chunk.map(() => '?').join(',');
    const result = database.runSync(
      `UPDATE tracks SET unavailable_at = ?
        WHERE source = 'spotify' AND unavailable_at IS NULL AND track_id IN (${placeholders})`,
      [now, ...chunk],
    );
    marked += result.changes;
  }
  return marked;
}

export function countUnavailableTracks(): number {
  const row = db().getFirstSync<{ n: number }>(
    'SELECT COUNT(*) AS n FROM tracks WHERE unavailable_at IS NOT NULL',
  );
  return row?.n ?? 0;
}

export function trackCount(): number {
  const row = db().getFirstSync<{ n: number }>('SELECT COUNT(*) AS n FROM tracks');
  return row?.n ?? 0;
}

export function getTracks(): TrackRow[] {
  return db().getAllSync<TrackRow>('SELECT * FROM tracks ORDER BY artist, title');
}

// Cards are per (track, segment); FSRS identity is per song (design.md §M7).
export function ensureCards(strategy: SegmentStrategy): number {
  const tracks = getTracks();
  const existing = new Set(
    db()
      .getAllSync<{ track_id: string; segment_index: number }>(
        'SELECT track_id, segment_index FROM fsrs_cards',
      )
      .map((row) => `${row.track_id}:${row.segment_index}`),
  );
  const now = new Date();
  let created = 0;
  const statement = db().prepareSync(
    'INSERT OR IGNORE INTO fsrs_cards (track_id, segment_index, due, payload) VALUES (?, ?, ?, ?)',
  );
  try {
    for (const track of tracks) {
      for (const segment of buildSegments(
        track.track_id,
        (track.duration_ms || 0) / 1000,
        strategy,
      )) {
        const key = `${track.track_id}:${segment.segmentIndex}`;
        if (existing.has(key)) continue;
        const card = createCard(now);
        statement.executeSync([
          track.track_id,
          segment.segmentIndex,
          card.due,
          JSON.stringify(card),
        ]);
        created += 1;
      }
    }
  } finally {
    statement.finalizeSync();
  }
  return created;
}

const activeSegmentFilter = (strategy: SegmentStrategy) =>
  strategy === 'all-segments' ? '' : 'AND c.segment_index = 0';

export function countDue(now: Date, strategy: SegmentStrategy): number {
  const row = db().getFirstSync<{ n: number }>(
    `SELECT COUNT(*) AS n FROM fsrs_cards c WHERE c.due <= ? ${activeSegmentFilter(strategy)}`,
    [now.toISOString()],
  );
  return row?.n ?? 0;
}

export function countTotalCards(strategy: SegmentStrategy): number {
  const tracks = getTracks();
  let total = 0;
  for (const track of tracks) {
    total += buildSegments(track.track_id, (track.duration_ms || 0) / 1000, strategy).length;
  }
  return total;
}

export function getDueCards(
  now: Date,
  strategy: SegmentStrategy,
  limit: number,
): DueRow[] {
  return db().getAllSync<DueRow>(
    `SELECT c.track_id, t.title, t.artist, t.artwork_url, t.duration_ms,
            c.segment_index, c.due, c.payload
       FROM fsrs_cards c
       JOIN tracks t ON t.track_id = c.track_id
      WHERE c.due <= ? ${activeSegmentFilter(strategy)}
      ORDER BY c.due ASC
      LIMIT ?`,
    [now.toISOString(), limit],
  );
}

export function parseCardPayload(payload: string): SerializedCard {
  return JSON.parse(payload) as SerializedCard;
}

// Append-only grade path: one write touches review_log and the card payload.
export function recordReview(input: {
  trackId: string;
  segmentIndex: number;
  grade: Grade;
  audioSource: 'youtube' | 'preview' | 'demo';
  strategy: SegmentStrategy;
  now: Date;
}): void {
  const { trackId, segmentIndex, grade, audioSource, strategy, now } = input;
  const database = db();
  database.withTransactionSync(() => {
    const row = database.getFirstSync<{ payload: string }>(
      'SELECT payload FROM fsrs_cards WHERE track_id = ? AND segment_index = ?',
      [trackId, segmentIndex],
    );
    if (!row) throw new Error(`Card missing for ${trackId}#${segmentIndex}`);
    const next = applyGrade(parseCardPayload(row.payload), grade, now);
    database.runSync(
      'UPDATE fsrs_cards SET due = ?, payload = ? WHERE track_id = ? AND segment_index = ?',
      [next.card.due, JSON.stringify(next.card), trackId, segmentIndex],
    );
    const event = {
      id: `${trackId}:${segmentIndex}:${now.getTime()}`,
      trackId,
      segmentIndex,
      grade,
      gradedAt: now.getTime(),
      audioSource,
      strategy,
    };
    parseReviewEvent(event);
    database.runSync(
      `INSERT OR IGNORE INTO review_log
       (id, track_id, segment_index, grade, graded_at, audio_source, strategy)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        event.id,
        trackId,
        segmentIndex,
        grade,
        event.gradedAt,
        audioSource,
        strategy,
      ],
    );
  });
}

export function gradedTimestamps(): number[] {
  return db()
    .getAllSync<{ graded_at: number }>('SELECT graded_at FROM review_log ORDER BY graded_at ASC')
    .map((row) => row.graded_at);
}

export function gradedCount(): number {
  const row = db().getFirstSync<{ n: number }>('SELECT COUNT(*) AS n FROM review_log');
  return row?.n ?? 0;
}

export interface AudioMatchRow {
  track_id: string;
  youtube_id: string;
  confidence: number;
  flagged: number;
}

export interface PreviewRow {
  track_id: string;
  preview_url: string;
  duration_s: number;
  provider: string;
  resolved_at: number;
}

// A preview is a URL plus its length; it is cached like the YouTube match so a
// resolved track never re-queries Deezer during a study session.
export function getPreview(trackId: string): PreviewRow | null {
  return (
    db().getFirstSync<PreviewRow>(
      'SELECT track_id, preview_url, duration_s, provider, resolved_at FROM previews WHERE track_id = ?',
      [trackId],
    ) ?? null
  );
}

export function setPreview(
  trackId: string,
  previewUrl: string,
  durationSec: number,
  provider = 'deezer',
): void {
  db().runSync(
    `INSERT OR REPLACE INTO previews (track_id, preview_url, duration_s, provider, resolved_at)
     VALUES (?, ?, ?, ?, ?)`,
    [trackId, previewUrl, Math.max(0, Math.floor(durationSec)), provider, Date.now()],
  );
}

export function getAudioMatch(trackId: string): AudioMatchRow | null {
  return (
    db().getFirstSync<AudioMatchRow>(
      'SELECT track_id, youtube_id, confidence, flagged FROM audio_matches WHERE track_id = ?',
      [trackId],
    ) ?? null
  );
}

export function setAudioMatch(
  trackId: string,
  youtubeId: string,
  confidence: number,
  source: 'auto' | 'manual' = 'auto',
): void {
  db().runSync(
    `INSERT OR REPLACE INTO audio_matches (track_id, youtube_id, confidence, flagged, resolved_at, source)
     VALUES (?, ?, ?, 0, ?, ?)`,
    [trackId, youtubeId, confidence, Date.now(), source],
  );
}

export function flagAudioMatch(trackId: string): void {
  db().runSync('UPDATE audio_matches SET flagged = 1 WHERE track_id = ?', [trackId]);
}

// Demo re-seed path; labeled "reset" in settings with a confirm first.
export function resetAll(): void {
  db().execSync(`
    DROP TABLE IF EXISTS meta;
    DROP TABLE IF EXISTS tracks;
    DROP TABLE IF EXISTS fsrs_cards;
    DROP TABLE IF EXISTS review_log;
    DROP TABLE IF EXISTS audio_matches;
  `);
  instance = null;
  db(); // re-migrate
}
