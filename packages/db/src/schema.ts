import { integer, primaryKey, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

// Canonical typed mirror of the DDL in apps/mobile/src/lib/db.ts. That file
// still creates and migrates the schema; this module is the shared definition
// consumed by every workspace. A test pins parity in both directions.
export const meta = sqliteTable('meta', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});

export const tracks = sqliteTable('tracks', {
  trackId: text('track_id').primaryKey(),
  title: text('title').notNull(),
  artist: text('artist').notNull(),
  album: text('album').notNull().default(''),
  artworkUrl: text('artwork_url'),
  durationMs: integer('duration_ms').notNull().default(0),
  addedAt: text('added_at').notNull().default(''),
  source: text('source').notNull().default('spotify'),
  fetchedAt: text('fetched_at'),
  unavailableAt: text('unavailable_at'),
  releaseDate: text('release_date'),
  releaseDatePrecision: text('release_date_precision'),
  albumType: text('album_type'),
  trackNumber: integer('track_number'),
  discNumber: integer('disc_number'),
  artistIds: text('artist_ids').notNull().default('[]'),
  spotifyPreviewUrl: text('spotify_preview_url'),
  spotifyUrl: text('spotify_url'),
  isrc: text('isrc'),
});

export const fsrsCards = sqliteTable(
  'fsrs_cards',
  {
    trackId: text('track_id').notNull(),
    segmentIndex: integer('segment_index').notNull().default(0),
    due: text('due').notNull(),
    payload: text('payload').notNull(),
  },
  (table) => [primaryKey({ columns: [table.trackId, table.segmentIndex] })],
);

export const reviewLog = sqliteTable('review_log', {
  id: text('id').primaryKey(),
  trackId: text('track_id').notNull(),
  segmentIndex: integer('segment_index').notNull(),
  grade: text('grade').notNull(),
  gradedAt: integer('graded_at').notNull(),
  audioSource: text('audio_source').notNull(),
  strategy: text('strategy').notNull(),
});

export const audioMatches = sqliteTable('audio_matches', {
  trackId: text('track_id').primaryKey(),
  youtubeId: text('youtube_id').notNull(),
  confidence: real('confidence').notNull().default(0.8),
  flagged: integer('flagged').notNull().default(0),
  resolvedAt: integer('resolved_at').notNull(),
  source: text('source').notNull().default('auto'),
});

export const previews = sqliteTable('previews', {
  trackId: text('track_id').primaryKey(),
  previewUrl: text('preview_url').notNull(),
  durationS: integer('duration_s').notNull().default(0),
  provider: text('provider').notNull().default('deezer'),
  resolvedAt: integer('resolved_at').notNull(),
  flagged: integer('flagged').notNull().default(0),
});

export const decks = sqliteTable('decks', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  filterJson: text('filter_json').notNull().default('{}'),
  orderMode: text('order_mode').notNull().default('due'),
  defaultMode: text('default_mode').notNull().default('id'),
  createdAt: text('created_at').notNull(),
});

export const playlists = sqliteTable('playlists', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  ownerName: text('owner_name').notNull().default(''),
  trackCount: integer('track_count').notNull().default(0),
  syncedAt: text('synced_at'),
});

export const playlistTracks = sqliteTable(
  'playlist_tracks',
  {
    playlistId: text('playlist_id').notNull(),
    trackId: text('track_id').notNull(),
    position: integer('position').notNull().default(0),
  },
  (table) => [primaryKey({ columns: [table.playlistId, table.trackId] })],
);

export const artistGenres = sqliteTable('artist_genres', {
  artistId: text('artist_id').primaryKey(),
  artistName: text('artist_name').notNull().default(''),
  genres: text('genres').notNull().default('[]'),
  fetchedAt: text('fetched_at'),
});

export const enrichment = sqliteTable('enrichment', {
  trackId: text('track_id').primaryKey(),
  lyricsPlain: text('lyrics_plain'),
  lyricsSynced: text('lyrics_synced'),
  lyricsSource: text('lyrics_source'),
  instrumental: integer('instrumental').notNull().default(0),
  geniusId: integer('genius_id'),
  geniusImage: text('genius_image'),
  releaseDate: text('release_date'),
  writers: text('writers'),
  producers: text('producers'),
  description: text('description'),
  lyricsAt: integer('lyrics_at'),
  geniusAt: integer('genius_at'),
});
