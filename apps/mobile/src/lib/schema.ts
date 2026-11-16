import { integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

// Typed mirror of the DDL in lib/db.ts. That file stays authoritative for
// creating and migrating the schema — Drizzle is the query layer over the same
// file, so adding it cannot drop the synced library.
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

export const fsrsCards = sqliteTable('fsrs_cards', {
  trackId: text('track_id').notNull(),
  segmentIndex: integer('segment_index').notNull().default(0),
  due: text('due').notNull(),
  payload: text('payload').notNull(),
});

export const previews = sqliteTable('previews', {
  trackId: text('track_id').primaryKey(),
  previewUrl: text('preview_url').notNull(),
  durationS: integer('duration_s').notNull().default(0),
  provider: text('provider').notNull().default('deezer'),
  resolvedAt: integer('resolved_at').notNull(),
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

export const playlists = sqliteTable('playlists', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  ownerName: text('owner_name').notNull().default(''),
  trackCount: integer('track_count').notNull().default(0),
  syncedAt: text('synced_at'),
});

export const playlistTracks = sqliteTable('playlist_tracks', {
  playlistId: text('playlist_id').notNull(),
  trackId: text('track_id').notNull(),
  position: integer('position').notNull().default(0),
});

export const audioMatches = sqliteTable('audio_matches', {
  trackId: text('track_id').primaryKey(),
  youtubeId: text('youtube_id').notNull(),
  confidence: real('confidence').notNull().default(0.8),
  flagged: integer('flagged').notNull().default(0),
  resolvedAt: integer('resolved_at').notNull(),
  source: text('source').notNull().default('auto'),
});
