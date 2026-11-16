export const SCOPES = ['user-library-read', 'playlist-read-private'] as const;
export const REDIRECT_URI = 'earworm://spotify-auth-callback';

// Public PKCE client: no client secret exists on device (Spotify security,
// Feb 2025). Lives in one constants file so scope changes are one edit.
export const DISCOVERY = {
  authorizationEndpoint: 'https://accounts.spotify.com/authorize',
  tokenEndpoint: 'https://accounts.spotify.com/api/token',
  revocationEndpoint: 'https://accounts.spotify.com/api/token',
} as const;
