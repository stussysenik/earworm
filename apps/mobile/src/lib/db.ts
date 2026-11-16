import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';
import {
  applyGrade,
  buildSegments,
  createCard,
  orderQueue,
  parseReviewEvent,
  type Grade,
  type SegmentStrategy,
  type SerializedCard,
} from '@earworm/core';
import { releaseYear } from './format';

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
  unavailable_at TEXT,
  release_date TEXT,
  release_date_precision TEXT,
  album_type TEXT,
  track_number INTEGER,
  disc_number INTEGER,
  artist_ids TEXT NOT NULL DEFAULT '[]',
  spotify_preview_url TEXT,
  spotify_url TEXT,
  isrc TEXT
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
  resolved_at INTEGER NOT NULL,
  flagged INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS decks (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  filter_json TEXT NOT NULL DEFAULT '{}',
  order_mode TEXT NOT NULL DEFAULT 'due',
  default_mode TEXT NOT NULL DEFAULT 'id',
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS playlists (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  owner_name TEXT NOT NULL DEFAULT '',
  track_count INTEGER NOT NULL DEFAULT 0,
  synced_at TEXT
);
CREATE TABLE IF NOT EXISTS playlist_tracks (
  playlist_id TEXT NOT NULL,
  track_id TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (playlist_id, track_id)
);
CREATE INDEX IF NOT EXISTS idx_playlist_tracks_track ON playlist_tracks(track_id);
CREATE TABLE IF NOT EXISTS artist_genres (
  artist_id TEXT PRIMARY KEY,
  artist_name TEXT NOT NULL DEFAULT '',
  genres TEXT NOT NULL DEFAULT '[]',
  fetched_at TEXT
);
CREATE TABLE IF NOT EXISTS enrichment (
  track_id TEXT PRIMARY KEY,
  lyrics_plain TEXT,
  lyrics_synced TEXT,
  lyrics_source TEXT,
  instrumental INTEGER NOT NULL DEFAULT 0,
  genius_id INTEGER,
  genius_image TEXT,
  release_date TEXT,
  writers TEXT,
  producers TEXT,
  description TEXT,
  lyrics_at INTEGER,
  genius_at INTEGER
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
  for (const [column, ddl] of [
    ['release_date', 'ALTER TABLE tracks ADD COLUMN release_date TEXT'],
    ['release_date_precision', 'ALTER TABLE tracks ADD COLUMN release_date_precision TEXT'],
    ['album_type', 'ALTER TABLE tracks ADD COLUMN album_type TEXT'],
    ['track_number', 'ALTER TABLE tracks ADD COLUMN track_number INTEGER'],
    ['disc_number', 'ALTER TABLE tracks ADD COLUMN disc_number INTEGER'],
    ['artist_ids', `ALTER TABLE tracks ADD COLUMN artist_ids TEXT NOT NULL DEFAULT '[]'`],
    ['spotify_preview_url', 'ALTER TABLE tracks ADD COLUMN spotify_preview_url TEXT'],
    ['spotify_url', 'ALTER TABLE tracks ADD COLUMN spotify_url TEXT'],
    ['isrc', 'ALTER TABLE tracks ADD COLUMN isrc TEXT'],
  ] as Array<[string, string]>) {
    if (!trackCols.has(column)) database.execSync(ddl);
  }
  const enrCols = new Set(
    database.getAllSync<{ name: string }>('PRAGMA table_info(enrichment)').map((c) => c.name),
  );
  if (!enrCols.has('lyrics_at')) {
    database.execSync('ALTER TABLE enrichment ADD COLUMN lyrics_at INTEGER');
  }
  if (!enrCols.has('genius_at')) {
    database.execSync('ALTER TABLE enrichment ADD COLUMN genius_at INTEGER');
  }
  // Deezer previews start at an unknown song offset; the sync cursor needs it
  // to karaoke the 30s excerpt. Persisted per track so it stays calibrated.
  if (!enrCols.has('offset_ms')) {
    database.execSync('ALTER TABLE enrichment ADD COLUMN offset_ms INTEGER');
  }
  if (enrCols.has('fetched_at')) {
    database.execSync('UPDATE enrichment SET lyrics_at = fetched_at, genius_at = fetched_at');
  }
  const amCols = new Set(
    database.getAllSync<{ name: string }>('PRAGMA table_info(audio_matches)').map((c) => c.name),
  );
  if (!amCols.has('source')) {
    database.execSync(`ALTER TABLE audio_matches ADD COLUMN source TEXT NOT NULL DEFAULT 'auto'`);
  }
  // A preview the owner marked as the wrong recording stays blocked on this
  // device; re-resolving would only cache the same wrong clip again.
  const previewCols = new Set(
    database.getAllSync<{ name: string }>('PRAGMA table_info(previews)').map((c) => c.name),
  );
  if (!previewCols.has('flagged')) {
    database.execSync('ALTER TABLE previews ADD COLUMN flagged INTEGER NOT NULL DEFAULT 0');
  }
  database.execSync('PRAGMA user_version = 4');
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
  album: string;
  segment_index: number;
  due: string;
  payload: string;
  release_date: string | null;
  added_at: string;
  artist_ids: string;
}

export interface DeckFilter {
  artist?: string;
  album?: string;
  decade?: number;
  releaseFrom?: number;
  releaseTo?: number;
  genre?: string;
  /** Cards whose stability is below this many days (built-in "weak spots"). */
  weak?: boolean;
  /** A Spotify playlist as the deck source. */
  playlistId?: string;
}

export interface QueueOptions {
  order?: import('@earworm/core').OrderMode;
  filter?: DeckFilter | null;
  genreMatch?: (artistIds: string[]) => boolean;
}

export interface TrackFacet {
  track_id: string;
  artist: string;
  album: string;
  release_date: string | null;
  artist_ids: string;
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
  return Number.isFinite(seconds) && seconds > 0
    ? Math.min(30, Math.max(5, Math.floor(seconds)))
    : 15;
}

// How many adjacent lyric lines make one prompt bar. Two is the default:
// one line is a coin flip, four is most of a verse.
export function getLyricLineCount(): number {
  const lines = Number(getSetting('lyrics.lines', '2'));
  return Number.isFinite(lines) && lines >= 1 ? Math.min(6, Math.floor(lines)) : 2;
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
    releaseDate?: string | null;
    releaseDatePrecision?: string | null;
    albumType?: string | null;
    trackNumber?: number | null;
    discNumber?: number | null;
    artistIds?: string[];
    previewUrl?: string | null;
    spotifyUrl?: string | null;
    isrc?: string | null;
  }>,
  source: TrackSource,
  opts: { schedule?: boolean } = {},
): number {
  const schedule = opts.schedule !== false;
  const fetchedAt = new Date().toISOString();
  const database = db();
  const statement = database.prepareSync(
    `INSERT OR REPLACE INTO tracks
     (track_id, title, artist, album, artwork_url, duration_ms, added_at, source, fetched_at,
      unavailable_at, release_date, release_date_precision, album_type, track_number, disc_number,
      artist_ids, spotify_preview_url, spotify_url, isrc)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
        track.releaseDate ?? null,
        track.releaseDatePrecision ?? null,
        track.albumType ?? null,
        track.trackNumber ?? null,
        track.discNumber ?? null,
        JSON.stringify(track.artistIds ?? []),
        track.previewUrl ?? null,
        track.spotifyUrl ?? null,
        track.isrc ?? null,
      ]);
    }
  } finally {
    statement.finalizeSync();
  }
  if (schedule) {
    ensureCards(getSegmentStrategy());
    setSetting('lastSyncAt', new Date().toISOString());
  }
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
// Playlist-only tracks are exempt: they are not the saved library, so a
// library sync must not mark them gone.
export function knownSpotifyTrackIds(): string[] {
  return db()
    .getAllSync<{ track_id: string }>(
      `SELECT track_id FROM tracks
        WHERE source = 'spotify'
          AND track_id NOT IN (SELECT track_id FROM playlist_tracks)`,
    )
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

// Identity captured at import. Only these identifiers can prove which real
// recording a card is about; a fuzzy title match cannot.
export interface AudioIdentity {
  source: string;
  spotifyPreviewUrl: string | null;
  spotifyUrl: string | null;
  isrc: string | null;
}

export function getAudioIdentity(trackId: string): AudioIdentity | null {
  const row = db().getFirstSync<{
    source: string;
    spotify_preview_url: string | null;
    spotify_url: string | null;
    isrc: string | null;
  }>(
    `SELECT source, spotify_preview_url, spotify_url, isrc FROM tracks WHERE track_id = ?`,
    [trackId],
  );
  return row
    ? {
        source: row.source,
        spotifyPreviewUrl: row.spotify_preview_url,
        spotifyUrl: row.spotify_url,
        isrc: row.isrc,
      }
    : null;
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

// One path: widen to all due rows for the strategy, apply the deck filter in
// JS, order through the core queue rules, slice to the limit. Widening to
// every due row is right for a 2k-track library — session queues stay small.
export function getDueCards(
  now: Date,
  strategy: SegmentStrategy,
  limit: number,
  opts: QueueOptions = {},
): DueRow[] {
  const order = opts.order ?? 'due';
  const filter = opts.filter ?? null;
  let rows = db().getAllSync<DueRow>(
    `SELECT c.track_id, t.title, t.artist, t.artwork_url, t.duration_ms, t.album,
            c.segment_index, c.due, c.payload,
            t.release_date, t.added_at, t.artist_ids
       FROM fsrs_cards c
       JOIN tracks t ON t.track_id = c.track_id
      WHERE c.due <= ? ${activeSegmentFilter(strategy)}`,
    [now.toISOString()],
  );

  if (filter) {
    const playlistIds = filter.playlistId ? new Set(listPlaylistTrackIds(filter.playlistId)) : null;
    rows = rows.filter((row) =>
      matchesDeckFilter(row, filter, opts.genreMatch, playlistIds ? (id) => playlistIds.has(id) : undefined),
    );
    if (filter.weak) {
      rows = rows.filter((row) => {
        const card = parseCardPayload(row.payload);
        return (card.stability ?? 0) < 7;
      });
    }
  }

  const queue = rows.map((row) => {
    const card = parseCardPayload(row.payload);
    return {
      trackId: row.track_id,
      dueMs: new Date(row.due).getTime(),
      addedAt: row.added_at,
      stability: card.stability ?? null,
      difficulty: card.difficulty ?? null,
      row,
    };
  });
  const ordered = orderQueue(queue, order);
  return ordered.map((item) => item.row).slice(0, limit);
}

// Deck predicates — one place, shared by the queue and the deck-builder counts.
// A playlist deck filters by track id; the set is built once by the caller.
export function matchesDeckFilter(
  row: {
    track_id?: string;
    artist: string;
    album: string;
    release_date: string | null;
    artist_ids: string;
  },
  filter: DeckFilter,
  genreMatch?: (artistIds: string[]) => boolean,
  playlistMatch?: (trackId: string) => boolean,
): boolean {
  if (filter.playlistId) {
    if (!playlistMatch || row.track_id === undefined || !playlistMatch(row.track_id)) {
      return false;
    }
  }
  if (filter.artist && !row.artist.toLowerCase().includes(filter.artist.trim().toLowerCase())) {
    return false;
  }
  if (filter.album && !row.album.toLowerCase().includes(filter.album.trim().toLowerCase())) {
    return false;
  }
  if (filter.decade !== undefined || filter.releaseFrom !== undefined || filter.releaseTo !== undefined) {
    const year = releaseYear(row.release_date);
    if (year === null) return false;
    if (filter.decade !== undefined && (year < filter.decade || year > filter.decade + 9)) {
      return false;
    }
    if (filter.releaseFrom !== undefined && year < filter.releaseFrom) return false;
    if (filter.releaseTo !== undefined && year > filter.releaseTo) return false;
  }
  if (filter.genre) {
    if (!genreMatch) return false;
    return genreMatch(parseArtistIds(row.artist_ids));
  }
  return true;
}

export function parseArtistIds(raw: string | null | undefined): string[] {
  try {
    const parsed = JSON.parse(raw ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export function listTrackFacets(): TrackFacet[] {
  return db().getAllSync<TrackFacet>(
    'SELECT track_id, artist, album, release_date, artist_ids FROM tracks',
  );
}

// The deck builder counts weak decks before any session exists, so it needs
// the same stability threshold the queue uses.
export function listWeakTrackIds(maxStability = 7): Set<string> {
  return new Set(
    db()
      .getAllSync<{ track_id: string }>(
        `SELECT track_id FROM fsrs_cards
          WHERE CAST(json_extract(payload, '$.stability') AS REAL) < ?`,
        [maxStability],
      )
      .map((row) => row.track_id),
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
  audioSource: 'youtube' | 'preview' | 'demo' | 'unavailable';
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
  flagged: number;
}

// A preview is a URL plus its length; it is cached like the YouTube match so a
// resolved track never re-queries Deezer during a study session.
export function getPreview(trackId: string): PreviewRow | null {
  return (
    db().getFirstSync<PreviewRow>(
      `SELECT track_id, preview_url, duration_s, provider, resolved_at, flagged
         FROM previews WHERE track_id = ?`,
      [trackId],
    ) ?? null
  );
}

// A flag survives a later resolve: the owner said this recording is wrong, and
// the demo tone is the honest fallback.
export function setPreview(
  trackId: string,
  previewUrl: string,
  durationSec: number,
  provider = 'deezer',
): void {
  db().runSync(
    `INSERT INTO previews (track_id, preview_url, duration_s, provider, resolved_at, flagged)
     VALUES (?, ?, ?, ?, ?, 0)
     ON CONFLICT(track_id) DO UPDATE SET
       preview_url = excluded.preview_url,
       duration_s = excluded.duration_s,
       provider = excluded.provider,
       resolved_at = excluded.resolved_at`,
    [trackId, previewUrl, Math.max(0, Math.floor(durationSec)), provider, Date.now()],
  );
}

export function deletePreview(trackId: string): void {
  db().runSync('DELETE FROM previews WHERE track_id = ? AND flagged = 0', [trackId]);
}

export function flagPreview(trackId: string): void {
  db().runSync(
    `INSERT INTO previews (track_id, preview_url, duration_s, provider, resolved_at, flagged)
     VALUES (?, '', 0, 'deezer', ?, 1)
     ON CONFLICT(track_id) DO UPDATE SET flagged = 1`,
    [trackId, Date.now()],
  );
}

export interface EnrichmentRow {
  track_id: string;
  lyrics_plain: string | null;
  lyrics_synced: string | null;
  lyrics_source: string | null;
  instrumental: number;
  genius_id: number | null;
  genius_image: string | null;
  release_date: string | null;
  writers: string | null;
  producers: string | null;
  description: string | null;
  lyrics_at: number | null;
  genius_at: number | null;
  offset_ms: number | null;
}

export function getEnrichment(trackId: string): EnrichmentRow | null {
  return (
    db().getFirstSync<EnrichmentRow>('SELECT * FROM enrichment WHERE track_id = ?', [trackId]) ?? null
  );
}

// Two writers, two column sets — lyrics and Genius facts are fetched lazily and
// on different schedules, so neither may clobber the other's data.
export function setLyrics(
  trackId: string,
  plain: string | null,
  synced: string | null,
  source: string,
  instrumental: boolean,
): void {
  db().runSync(
    `INSERT INTO enrichment (track_id, lyrics_plain, lyrics_synced, lyrics_source, instrumental, lyrics_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(track_id) DO UPDATE SET
       lyrics_plain = excluded.lyrics_plain,
       lyrics_synced = excluded.lyrics_synced,
       lyrics_source = excluded.lyrics_source,
       instrumental = excluded.instrumental,
       lyrics_at = excluded.lyrics_at`,
    [trackId, plain, synced, source, instrumental ? 1 : 0, Date.now()],
  );
}

export function setGenius(
  trackId: string,
  fields: {
    geniusId: number;
    geniusImage: string | null;
    releaseDate: string | null;
    writers: string | null;
    producers: string | null;
    description: string | null;
  },
): void {
  db().runSync(
    `INSERT INTO enrichment (track_id, genius_id, genius_image, release_date, writers, producers, description, genius_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(track_id) DO UPDATE SET
       genius_id = excluded.genius_id,
       genius_image = excluded.genius_image,
       release_date = excluded.release_date,
       writers = excluded.writers,
       producers = excluded.producers,
       description = excluded.description,
       genius_at = excluded.genius_at`,
    [
      trackId,
      fields.geniusId,
      fields.geniusImage,
      fields.releaseDate,
      fields.writers,
      fields.producers,
      fields.description,
      Date.now(),
    ],
  );
}

export function setEnrichmentMiss(trackId: string, which: 'lyrics' | 'genius'): void {
  const col = which === 'lyrics' ? 'lyrics_at' : 'genius_at';
  db().runSync(
    `INSERT INTO enrichment (track_id, ${col}) VALUES (?, ?)
     ON CONFLICT(track_id) DO UPDATE SET ${col} = excluded.${col}`,
    [trackId, Date.now()],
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

export interface GenreArtist {
  artistId: string;
  artistName: string;
  genres: string[];
}

export function upsertArtistGenres(
  rows: ReadonlyArray<{ id: string; name: string; genres: string[] }>,
): number {
  const database = db();
  const statement = database.prepareSync(
    `INSERT OR REPLACE INTO artist_genres (artist_id, artist_name, genres, fetched_at)
     VALUES (?, ?, ?, ?)`,
  );
  const stamp = new Date().toISOString();
  try {
    for (const row of rows) {
      statement.executeSync([row.id, row.name, JSON.stringify(row.genres), stamp]);
    }
  } finally {
    statement.finalizeSync();
  }
  return rows.length;
}

// Bad rows degrade to empty genres, never crash the library UI.
export function listGenreArtists(): GenreArtist[] {
  return db().getAllSync<{ artist_id: string; artist_name: string; genres: string }>(
    'SELECT artist_id, artist_name, genres FROM artist_genres',
  ).map((row) => ({
    artistId: row.artist_id,
    artistName: row.artist_name,
    genres: (() => {
      try {
        const parsed = JSON.parse(row.genres);
        return Array.isArray(parsed) ? parsed.filter((g): g is string => typeof g === 'string') : [];
      } catch {
        return [];
      }
    })(),
  }));
}

export function genreArtistCount(): number {
  const row = db().getFirstSync<{ n: number }>('SELECT COUNT(*) AS n FROM artist_genres');
  return row?.n ?? 0;
}

export function listTrackArtistIds(): string[][] {
  return db().getAllSync<{ artist_ids: string }>('SELECT artist_ids FROM tracks').map((row) => {
    try {
      const parsed = JSON.parse(row.artist_ids);
      return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
    } catch {
      return [];
    }
  });
}

// --- Decks -----------------------------------------------------------------

export interface DeckRow {
  id: string;
  name: string;
  filter_json: string;
  order_mode: string;
  default_mode: string;
  created_at: string;
}

export function createDeckRow(name: string, filterJson: string, orderMode: string, defaultMode: string): DeckRow {
  const id = `deck_${Date.now().toString(36)}_${Math.floor(Math.random() * 1e6).toString(36)}`;
  const createdAt = new Date().toISOString();
  db().runSync(
    `INSERT INTO decks (id, name, filter_json, order_mode, default_mode, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [id, name, filterJson, orderMode, defaultMode, createdAt],
  );
  return { id, name, filter_json: filterJson, order_mode: orderMode, default_mode: defaultMode, created_at: createdAt };
}

export function listDeckRows(): DeckRow[] {
  return db().getAllSync<DeckRow>('SELECT * FROM decks ORDER BY created_at DESC');
}

export function deleteDeckRow(id: string): void {
  db().runSync('DELETE FROM decks WHERE id = ?', [id]);
}

// --- Stats -----------------------------------------------------------------

export function weakCardCount(): number {
  const row = db().getFirstSync<{ n: number }>(
    `SELECT COUNT(*) AS n FROM fsrs_cards
      WHERE CAST(json_extract(payload, '$.stability') AS REAL) < 7`,
  );
  return row?.n ?? 0;
}

export function reviewedCardCount(): number {
  const row = db().getFirstSync<{ n: number }>(
    `SELECT COUNT(*) AS n FROM fsrs_cards
      WHERE CAST(json_extract(payload, '$.reps') AS INTEGER) > 0`,
  );
  return row?.n ?? 0;
}

export function retention30d(): { total: number; failed: number } {
  const row = db().getFirstSync<{ total: number; failed: number }>(
    `SELECT COUNT(*) AS total,
            SUM(CASE WHEN grade = 'again' THEN 1 ELSE 0 END) AS failed
       FROM review_log
      WHERE graded_at > ?`,
    [Date.now() - 30 * 86_400_000],
  );
  return { total: row?.total ?? 0, failed: row?.failed ?? 0 };
}

export function weakestCards(limit: number): Array<{
  track_id: string;
  title: string;
  stability: number;
  difficulty: number;
  reps: number;
  lapses: number;
}> {
  const rows = db().getAllSync<{ track_id: string; title: string; payload: string }>(
    `SELECT c.track_id, t.title, c.payload
       FROM fsrs_cards c JOIN tracks t ON t.track_id = c.track_id`,
  );
  return rows
    .map((row) => ({
      track_id: row.track_id,
      title: row.title,
      card: parseCardPayload(row.payload),
    }))
    .map(({ card, ...rest }) => ({
      ...rest,
      stability: card.stability ?? 0,
      difficulty: card.difficulty ?? 0,
      reps: card.reps ?? 0,
      lapses: card.lapses ?? 0,
    }))
    .sort((a, b) => a.stability - b.stability)
    .slice(0, limit);
}

// Same album > same artist > same decade — pure SQL, one pass.
export function listSimilarTracks(trackId: string, limit = 8): Array<{
  track_id: string;
  title: string;
  artist: string;
  artwork_url: string | null;
  sameAlbum: number;
  sameDecade: number;
}> {
  return db().getAllSync(
    `SELECT t2.track_id, t2.title, t2.artist, t2.artwork_url,
            CASE WHEN t2.album = t.album AND t.album <> '' THEN 1 ELSE 0 END AS sameAlbum,
            CASE WHEN substr(t2.release_date, 1, 3) = substr(t.release_date, 1, 3)
                  AND t.release_date IS NOT NULL THEN 1 ELSE 0 END AS sameDecade
       FROM tracks t
       JOIN tracks t2
         ON t2.track_id <> t.track_id
        AND (t2.album = t.album OR t2.artist = t.artist OR substr(t2.release_date, 1, 3) = substr(t.release_date, 1, 3))
      WHERE t.track_id = ? AND t2.unavailable_at IS NULL AND t.release_date IS NOT NULL
      ORDER BY sameAlbum DESC, t2.added_at DESC
      LIMIT ?`,
    [trackId, limit],
  );
}

// ---- Spotify playlists ----------------------------------------------------

export interface PlaylistRow {
  id: string;
  name: string;
  owner_name: string;
  track_count: number;
  synced_at: string | null;
}

// The list is mirrored, not derived — the deck builder and the queue read it
// without touching the network. Sync replaces the whole row set each run.
export function upsertPlaylists(
  playlists: ReadonlyArray<{
    id: string;
    name: string;
    ownerName: string;
    trackCount: number;
  }>,
): void {
  const syncedAt = new Date().toISOString();
  const database = db();
  const statement = database.prepareSync(
    `INSERT OR REPLACE INTO playlists (id, name, owner_name, track_count, synced_at)
     VALUES (?, ?, ?, ?, ?)`,
  );
  try {
    for (const playlist of playlists) {
      statement.executeSync([
        playlist.id,
        playlist.name,
        playlist.ownerName,
        Math.max(0, Math.floor(playlist.trackCount)),
        syncedAt,
      ]);
    }
  } finally {
    statement.finalizeSync();
  }
}

export function replacePlaylistTracks(playlistId: string, trackIds: readonly string[]): void {
  const database = db();
  database.runSync('DELETE FROM playlist_tracks WHERE playlist_id = ?', [playlistId]);
  const statement = database.prepareSync(
    'INSERT OR REPLACE INTO playlist_tracks (playlist_id, track_id, position) VALUES (?, ?, ?)',
  );
  try {
    trackIds.forEach((trackId, position) => {
      statement.executeSync([playlistId, trackId, position]);
    });
  } finally {
    statement.finalizeSync();
  }
}

export function listPlaylists(): PlaylistRow[] {
  return db().getAllSync<PlaylistRow>(
    'SELECT id, name, owner_name, track_count, synced_at FROM playlists ORDER BY name COLLATE NOCASE',
  );
}

export function listPlaylistTrackIds(playlistId: string): string[] {
  return db()
    .getAllSync<{ track_id: string }>(
      'SELECT track_id FROM playlist_tracks WHERE playlist_id = ?',
      [playlistId],
    )
    .map((row) => row.track_id);
}

// Excerpt offset calibration: the Deezer preview starts at an unknown point in
// the song, so the karaoke cursor needs the offset to line up with what the
// user hears. One write per calibration tap; kept forever like the lyrics.
export function setLyricsOffset(trackId: string, offsetMs: number): void {
  const clamped = Math.max(0, Math.trunc(offsetMs));
  db().runSync(
    `INSERT INTO enrichment (track_id, offset_ms) VALUES (?, ?)
     ON CONFLICT(track_id) DO UPDATE SET offset_ms = excluded.offset_ms`,
    [trackId, clamped],
  );
}
