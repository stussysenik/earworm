import { SpotifyApiError, type FetchImpl } from './auth';

export interface SpotifyProfile {
  /** Stable Spotify user id — anchors per-account provenance. */
  id: string;
  /** For humans in settings; may be empty. */
  displayName: string;
}

// One call per sync. The id — never the display name — decides whose
// library a local database belongs to.
export async function fetchProfile(
  fetchImpl: FetchImpl,
  accessToken: string,
): Promise<SpotifyProfile> {
  const res = await fetchImpl('https://api.spotify.com/v1/me', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw new SpotifyApiError(`GET /v1/me → ${res.status}`, res.status);
  }
  const body = (await res.json()) as { id?: unknown; display_name?: unknown };
  if (typeof body.id !== 'string' || body.id.length === 0) {
    throw new SpotifyApiError('GET /v1/me → missing id', 502);
  }
  return {
    id: body.id,
    displayName: typeof body.display_name === 'string' ? body.display_name : '',
  };
}
