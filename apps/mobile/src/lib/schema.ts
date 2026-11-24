// View, not a source of truth. The canonical table definitions live in
// @earworm/db; this re-export keeps existing relative imports working.
export {
  artistGenres,
  audioMatches,
  decks,
  enrichment,
  fsrsCards,
  meta,
  playlists,
  playlistTracks,
  previews,
  reviewLog,
  tracks,
} from '@earworm/db/src/schema';
