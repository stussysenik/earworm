import * as SecureStore from 'expo-secure-store';
import {
  computeStaleTrackIds,
  fetchPlaylists,
  fetchPlaylistTracks,
  fetchProfile,
  fetchSavedTracks,
  refreshAccessToken,
  SpotifyApiError,
  type TokenResponse,
} from '@earworm/spotify';
import {
  ensureCards,
  getSegmentStrategy,
  getSetting,
  knownSpotifyTrackIds,
  markSpotifyTracksUnavailable,
  replacePlaylistTracks,
  resetAll,
  setSetting,
  upsertPlaylists,
  upsertTracks,
} from './db';

// Tokens live in the OS keychain (SecureStore), never in SQLite or JS memory
// beyond this module (design.md §M6). No refresh token outlives disconnect.
const ACCESS_KEY = 'earworm.accessToken';
const REFRESH_KEY = 'earworm.refreshToken';
const EXPIRES_KEY = 'earworm.expiresAt';

// Thrown by syncLibrary when the tokens belong to a different Spotify user
// than the one the local library was synced from. Callers decide: keep the
// current library (cancel) or erase and switch (confirm).
export class AccountMismatchError extends Error {
  constructor(
    readonly storedUserId: string,
    readonly newUserId: string,
    readonly displayName: string,
  ) {
    super('Spotify account mismatch');
    this.name = 'AccountMismatchError';
  }
}

export async function saveTokens(token: TokenResponse): Promise<void> {
  await SecureStore.setItemAsync(ACCESS_KEY, token.accessToken);
  if (token.refreshToken) {
    await SecureStore.setItemAsync(REFRESH_KEY, token.refreshToken);
  }
  await SecureStore.setItemAsync(EXPIRES_KEY, String(Date.now() + token.expiresIn * 1000));
}

export async function isConnected(): Promise<boolean> {
  return (await SecureStore.getItemAsync(ACCESS_KEY)) !== null;
}

export async function getSpotifyAccount(): Promise<{
  userId: string;
  displayName: string;
} | null> {
  const userId = getSetting('spotifyUserId');
  return userId ? { userId, displayName: getSetting('spotifyDisplayName') } : null;
}

export async function disconnect(): Promise<void> {
  await Promise.all([
    SecureStore.deleteItemAsync(ACCESS_KEY),
    SecureStore.deleteItemAsync(REFRESH_KEY),
    SecureStore.deleteItemAsync(EXPIRES_KEY),
  ]);
}

// Local data reset (keeps nothing user-specific except nothing) plus tokens.
// The only path that intentionally destroys both in one user action.
export async function signOutAndErase(): Promise<void> {
  await disconnect();
  resetAll();
}

export async function getValidAccessToken(clientId: string): Promise<string | null> {
  const access = await SecureStore.getItemAsync(ACCESS_KEY);
  const expiresAt = Number((await SecureStore.getItemAsync(EXPIRES_KEY)) ?? 0);
  if (access && Date.now() < expiresAt - 60_000) return access;
  const refreshToken = await SecureStore.getItemAsync(REFRESH_KEY);
  if (!refreshToken) return access;
  try {
    const token = await refreshAccessToken(fetch, { clientId, refreshToken });
    await saveTokens({ ...token, refreshToken: token.refreshToken ?? refreshToken });
    return token.accessToken;
  } catch (error) {
    if (error instanceof SpotifyApiError && error.status === 400) {
      // Refresh token is dead (revoked or rotated) — signed-out state.
      await disconnect();
      return null;
    }
    throw error;
  }
}

// Identity first, then the library walk. Same-account syncs are invisible;
// a different account requires opt-in because the switch erases local history.
export async function syncLibrary(
  clientId: string,
  opts: { allowAccountSwitch?: boolean } = {},
): Promise<{ imported: number; stale: number }> {
  const accessToken = await getValidAccessToken(clientId);
  if (!accessToken) throw new Error('Not connected');
  const profile = await fetchProfile(fetch, accessToken);
  console.log('[earworm] sync: profile', profile.id, profile.displayName);
  const storedUserId = getSetting('spotifyUserId');
  if (storedUserId && storedUserId !== profile.id && !opts.allowAccountSwitch) {
    throw new AccountMismatchError(storedUserId, profile.id, profile.displayName);
  }
  if (storedUserId !== profile.id) {
    if (storedUserId) {
      // Confirmed switch: the local database belongs to the old account.
      resetAll();
    }
    setSetting('spotifyUserId', profile.id);
    setSetting('spotifyDisplayName', profile.displayName);
  }
  const tracks = await fetchSavedTracks(fetch, accessToken);
  console.log('[earworm] sync: tracks fetched', tracks.length);
  const imported = upsertTracks(tracks, 'spotify');
  const fetchedIds = tracks.map((track) => track.trackId);
  const stale = markSpotifyTracksUnavailable(
    computeStaleTrackIds(knownSpotifyTrackIds(), fetchedIds),
  );
  return { imported, stale };
}

// Playlists are a deck source, not a second library: the ids are mirrored so
// the queue can filter locally, the tracks enter the library so cards and
// previews resolve, and library staleness never flags them.
export async function syncPlaylists(
  clientId: string,
): Promise<{ playlists: number; tracks: number }> {
  const accessToken = await getValidAccessToken(clientId);
  if (!accessToken) throw new Error('Not connected');
  const playlists = await fetchPlaylists(fetch, accessToken);
  upsertPlaylists(
    playlists.map((playlist) => ({
      id: playlist.id,
      name: playlist.name,
      ownerName: playlist.ownerName,
      trackCount: playlist.trackCount,
    })),
  );
  let tracks = 0;
  for (const playlist of playlists) {
    const items = await fetchPlaylistTracks(fetch, accessToken, playlist.id);
    if (items.length > 0) {
      // One card scan for the whole sync, not one per playlist.
      upsertTracks(items, 'spotify', { schedule: false });
      replacePlaylistTracks(playlist.id, items.map((item) => item.trackId));
      tracks += items.length;
    } else {
      replacePlaylistTracks(playlist.id, []);
    }
  }
  ensureCards(getSegmentStrategy());
  setSetting('lastSyncAt', new Date().toISOString());
  return { playlists: playlists.length, tracks };
}
