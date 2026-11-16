import type { FetchImpl } from './auth';
import {
  fetchJsonWith429Backoff,
  normalizeSavedTrack,
  type SavedTrack,
} from './library';

export interface SpotifyPlaylist {
  id: string;
  name: string;
  ownerName: string;
  trackCount: number;
}

// Both calls need the `playlist-read-private` scope. A token granted before the
// scope existed answers 403 Insufficient scope — the caller surfaces that as a
// reconnect prompt, never as an empty list.
export async function fetchPlaylists(
  fetchImpl: FetchImpl,
  accessToken: string,
): Promise<SpotifyPlaylist[]> {
  const out: SpotifyPlaylist[] = [];
  let url: string | null = 'https://api.spotify.com/v1/me/playlists?limit=50';
  while (url) {
    const page = await fetchJsonWith429Backoff(fetchImpl, url, accessToken);
    for (const item of page.items) {
      const playlist = normalizePlaylist(item);
      if (playlist) out.push(playlist);
    }
    url = page.next;
  }
  return out;
}

export async function fetchPlaylistTracks(
  fetchImpl: FetchImpl,
  accessToken: string,
  playlistId: string,
): Promise<SavedTrack[]> {
  const out: SavedTrack[] = [];
  let url: string | null = `https://api.spotify.com/v1/playlists/${playlistId}/tracks?limit=50`;
  while (url) {
    const page = await fetchJsonWith429Backoff(fetchImpl, url, accessToken);
    for (const item of page.items) {
      const track = normalizeSavedTrack(item);
      if (track) out.push(track);
    }
    url = page.next;
  }
  return out;
}

function normalizePlaylist(item: unknown): SpotifyPlaylist | null {
  const row = item as {
    id?: unknown;
    name?: unknown;
    owner?: { display_name?: unknown };
    tracks?: { total?: unknown };
  } | null;
  if (!row || typeof row.id !== 'string' || typeof row.name !== 'string') return null;
  const total = row.tracks?.total;
  return {
    id: row.id,
    name: row.name,
    ownerName: typeof row.owner?.display_name === 'string' ? row.owner.display_name : '',
    trackCount: typeof total === 'number' && Number.isFinite(total) ? total : 0,
  };
}
