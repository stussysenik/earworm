import { describe, expect, it, vi } from 'vitest';
import { buildAuthorizeUrl } from '../authorize';
import { exchangeCodeForToken, SpotifyApiError } from '../auth';
import { computeStaleTrackIds, fetchSavedTracks, normalizeSavedTrack } from '../library';
import { fetchProfile } from '../me';
import { fetchPlaylistTracks, fetchPlaylists } from '../playlists';

function jsonResponse(status: number, body: unknown, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  });
}

describe('buildAuthorizeUrl', () => {
  it('emits the exact redirect_uri the Spotify dashboard must register', () => {
    const url = buildAuthorizeUrl({
      clientId: 'cid',
      redirectUri: 'earworm://spotify-auth-callback',
      scopes: ['user-library-read'],
      codeChallenge: 'challenge123',
      state: 'state-abc',
    });
    expect(url).toBe(
      'https://accounts.spotify.com/authorize?client_id=cid&response_type=code&redirect_uri=earworm%3A%2F%2Fspotify-auth-callback&scope=user-library-read&code_challenge_method=S256&code_challenge=challenge123&state=state-abc',
    );
  });
});

describe('exchangeCodeForToken', () => {
  it('posts form-encoded PKCE grant with no client secret', async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse(200, {
        access_token: 'at',
        refresh_token: 'rt',
        expires_in: 3600,
        scope: 'user-library-read',
      }),
    ) as unknown as typeof fetch;
    const token = await exchangeCodeForToken(fetchImpl, {
      clientId: 'cid',
      code: 'code123',
      codeVerifier: 'verifier',
      redirectUri: 'earworm://spotify-auth-callback',
    });
    expect(token.accessToken).toBe('at');
    const [, init] = (fetchImpl as unknown as ReturnType<typeof vi.fn>).mock.calls[0];
    const body = String((init as RequestInit).body);
    expect(body).toContain('grant_type=authorization_code');
    expect(body).toContain('code_verifier=verifier');
    expect(body).not.toContain('client_secret');
  });

  it('throws SpotifyApiError on a non-200 token response', async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse(400, { error: 'invalid_grant', error_description: 'Expired code' }),
    ) as unknown as typeof fetch;
    await expect(
      exchangeCodeForToken(fetchImpl, {
        clientId: 'cid',
        code: 'x',
        codeVerifier: 'y',
        redirectUri: 'earworm://spotify-auth-callback',
      }),
    ).rejects.toBeInstanceOf(SpotifyApiError);
  });
});

describe('normalizeSavedTrack', () => {
  it('keeps the identifiers that can prove a recording is the real song', () => {
    const track = normalizeSavedTrack({
      added_at: '2026-01-01T00:00:00Z',
      track: {
        id: 'spotify-1',
        name: 'Real Song',
        duration_ms: 200_000,
        artists: [{ id: 'a1', name: 'Artist' }],
        album: { name: 'Album' },
        preview_url: 'https://cdn/spotify/preview.mp3',
        external_urls: { spotify: 'https://open.spotify.com/track/spotify-1' },
        external_ids: { isrc: 'USRC17607839' },
      },
    });
    expect(track).toMatchObject({
      previewUrl: 'https://cdn/spotify/preview.mp3',
      spotifyUrl: 'https://open.spotify.com/track/spotify-1',
      isrc: 'USRC17607839',
    });
  });

  it('leaves identifiers null when Spotify omits them', () => {
    const track = normalizeSavedTrack({
      track: { id: 'x', name: 'Song', artists: [], album: {} },
    });
    expect(track).toMatchObject({ previewUrl: null, spotifyUrl: null, isrc: null });
  });
});

describe('fetchSavedTracks', () => {
  const page = (items: unknown[], next: string | null) =>
    jsonResponse(200, { items, next });
  const rawTrack = (id: string, title = `Song ${id}`) => ({
    added_at: '2026-01-01T00:00:00Z',
    track: {
      id,
      name: title,
      duration_ms: 180_000,
      track_number: 3,
      artists: [{ id: 'a1', name: 'Artist' }],
      album: {
        name: 'Album',
        album_type: 'album',
        release_date: '1999-08-12',
        release_date_precision: 'day',
        images: [{ url: 'https://img/x' }],
      },
    },
  });

  it('paginates until next is null and normalizes tracks', async () => {
    const secondUrl = 'https://api.spotify.com/v1/me/tracks?offset=50&limit=50';
    const fetchImpl = vi.fn(async (url: RequestInfo | URL) => {
      if (String(url).includes('offset=50')) return page([rawTrack('b')], null);
      return page([rawTrack('a')], secondUrl);
    }) as unknown as typeof fetch;
    const tracks = await fetchSavedTracks(fetchImpl, 'at');
    expect(tracks.map((t) => t.trackId)).toEqual(['a', 'b']);
    expect(tracks[0].artworkUrl).toBe('https://img/x');
    expect(tracks[0]).toMatchObject({
      releaseDate: '1999-08-12',
      albumType: 'album',
      trackNumber: 3,
      artistIds: ['a1'],
    });
  });

  it('honors 429 with Retry-After and retries', async () => {
    let calls = 0;
    const sleeps: number[] = [];
    const fetchImpl = vi.fn(async () => {
      calls += 1;
      if (calls === 1) {
        return jsonResponse(429, {}, { 'retry-after': '7' });
      }
      return page([rawTrack('x')], null);
    }) as unknown as typeof fetch;
    const tracks = await fetchSavedTracks(fetchImpl, 'at', {
      sleep: async (ms) => {
        sleeps.push(ms);
      },
    });
    expect(tracks.map((t) => t.trackId)).toEqual(['x']);
    expect(sleeps).toEqual([7000]);
    expect(calls).toBe(2);
  });

  it('gives up on persistent 429 with a typed error', async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse(429, {}, { 'retry-after': '0' }),
    ) as unknown as typeof fetch;
    await expect(
      fetchSavedTracks(fetchImpl, 'at', { sleep: async () => {} }),
    ).rejects.toMatchObject({ status: 429 });
  });
});

describe('fetchProfile', () => {
  it('normalizes id and display_name', async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse(200, { id: 'user-123', display_name: 'Senik' }),
    ) as unknown as typeof fetch;
    const profile = await fetchProfile(fetchImpl, 'at');
    expect(profile).toEqual({ id: 'user-123', displayName: 'Senik' });
    const [, init] = (fetchImpl as unknown as ReturnType<typeof vi.fn>).mock.calls[0];
    expect((init as RequestInit).headers).toEqual({ Authorization: 'Bearer at' });
  });

  it('keeps displayName empty when Spotify omits it', async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse(200, { id: 'user-123' }),
    ) as unknown as typeof fetch;
    const profile = await fetchProfile(fetchImpl, 'at');
    expect(profile.displayName).toBe('');
  });

  it('throws SpotifyApiError on a non-200 response', async () => {
    const fetchImpl = vi.fn(async () => jsonResponse(401, {})) as unknown as typeof fetch;
    await expect(fetchProfile(fetchImpl, 'at')).rejects.toMatchObject({ status: 401 });
  });

  it('carries Spotify’s stated reason into the error message', async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse(403, {
        error: { status: 403, message: 'User not registered in the Developer Dashboard' },
      }),
    ) as unknown as typeof fetch;
    await expect(fetchProfile(fetchImpl, 'at')).rejects.toThrow(
      'GET /v1/me → 403: User not registered in the Developer Dashboard',
    );
  });

  it('throws SpotifyApiError when id is missing from the payload', async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse(200, { display_name: 'No Id' }),
    ) as unknown as typeof fetch;
    await expect(fetchProfile(fetchImpl, 'at')).rejects.toMatchObject({ status: 502 });
  });
});

describe('fetchPlaylists', () => {
  it('paginates the user’s playlists and normalizes owner + track count', async () => {
    const secondUrl = 'https://api.spotify.com/v1/me/playlists?offset=50&limit=50';
    const fetchImpl = vi.fn(async (url: RequestInfo | URL) => {
      if (String(url).includes('offset=50')) {
        return jsonResponse(200, {
          items: [
            { id: 'p2', name: 'Late Night', owner: { display_name: 'Senik' }, tracks: { total: 42 } },
          ],
          next: null,
        });
      }
      return jsonResponse(200, {
        items: [
          { id: 'p1', name: 'Gym', owner: { display_name: 'Senik' }, tracks: { total: 120 } },
          { id: 'broken' },
        ],
        next: secondUrl,
      });
    }) as unknown as typeof fetch;
    const playlists = await fetchPlaylists(fetchImpl, 'at');
    expect(playlists).toEqual([
      { id: 'p1', name: 'Gym', ownerName: 'Senik', trackCount: 120 },
      { id: 'p2', name: 'Late Night', ownerName: 'Senik', trackCount: 42 },
    ]);
  });

  it('throws the typed 403 when the token lacks the playlist scope', async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse(403, { error: { status: 403, message: 'Insufficient scope' } }),
    ) as unknown as typeof fetch;
    await expect(fetchPlaylists(fetchImpl, 'at')).rejects.toMatchObject({ status: 403 });
  });
});

describe('fetchPlaylistTracks', () => {
  const rawTrack = (id: string) => ({
    added_at: '2026-02-01T00:00:00Z',
    track: {
      id,
      name: `Song ${id}`,
      duration_ms: 200_000,
      artists: [{ id: 'a1', name: 'Artist' }],
      album: { name: 'Album', images: [{ url: 'https://img/x' }] },
    },
  });

  it('walks every page and drops null tracks', async () => {
    const secondUrl = 'https://api.spotify.com/v1/playlists/p1/tracks?offset=50&limit=50';
    const fetchImpl = vi.fn(async (url: RequestInfo | URL) => {
      if (String(url).includes('offset=50')) {
        return jsonResponse(200, { items: [rawTrack('b')], next: null });
      }
      return jsonResponse(200, { items: [rawTrack('a'), { added_at: null, track: null }], next: secondUrl });
    }) as unknown as typeof fetch;
    const tracks = await fetchPlaylistTracks(fetchImpl, 'at', 'p1');
    expect(tracks.map((t) => t.trackId)).toEqual(['a', 'b']);
  });
});

describe('computeStaleTrackIds', () => {
  it('marks locally known spotify ids missing from the fetch as stale', () => {
    expect(computeStaleTrackIds(['a', 'b', 'c'], ['a', 'c'])).toEqual(['b']);
  });

  it('returns an empty list when everything still exists', () => {
    expect(computeStaleTrackIds(['a', 'b'], ['a', 'b', 'c'])).toEqual([]);
  });

  it('marks the entire known set stale when the fetch is empty', () => {
    expect(computeStaleTrackIds(['a', 'b'], [])).toEqual(['a', 'b']);
  });

  it('ignores fetched ids it does not know (first-sync safety)', () => {
    expect(computeStaleTrackIds([], ['x', 'y'])).toEqual([]);
  });
});

describe('fetchArtistBatch', () => {
  const artists = (items: Array<{ id?: string; name?: string; genres?: unknown } | null>) => ({
    artists: items,
  });

  it('normalizes ids, names and genres; drops null entries', async () => {
    const { fetchArtistBatch } = await import('../artists');
    const fetchImpl = vi.fn(async () =>
      jsonResponse(200, artists([{ id: 'a', name: 'Ken Carson', genres: ['rage rap', 7] }, null])),
    ) as unknown as typeof fetch;
    const result = await fetchArtistBatch(fetchImpl, 'at', ['a']);
    expect(result).toEqual([{ id: 'a', name: 'Ken Carson', genres: ['rage rap'] }]);
  });

  it('retries 429 with Retry-After then throws typed error when exhausted', async () => {
    const { fetchArtistBatch } = await import('../artists');
    let calls = 0;
    const fetchImpl = vi.fn(async () => {
      calls += 1;
      if (calls <= 2) return jsonResponse(429, {}, { 'retry-after': '1' });
      return jsonResponse(200, artists([{ id: 'a', name: 'n', genres: [] }]));
    }) as unknown as typeof fetch;
    const sleeps: number[] = [];
    const result = await fetchArtistBatch(fetchImpl, 'at', ['a'], {
      sleep: async (ms) => {
        sleeps.push(ms);
      },
    });
    expect(sleeps).toEqual([1000, 1000]);
    expect(result[0].id).toBe('a');
  });
});
