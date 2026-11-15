export interface BuildAuthorizeUrlInput {
  clientId: string;
  redirectUri: string;
  scopes: readonly string[];
  codeChallenge: string;
  state: string;
}

// Pure builder — the app feeds it values from expo-auth-session's PKCE hook,
// tests feed it fixtures. Exact-byte stability of redirect_uri is Spotify's
// hard requirement, so this string is asserted in tests.
export function buildAuthorizeUrl(input: BuildAuthorizeUrlInput): string {
  const params = new URLSearchParams({
    client_id: input.clientId,
    response_type: 'code',
    redirect_uri: input.redirectUri,
    scope: input.scopes.join(' '),
    code_challenge_method: 'S256',
    code_challenge: input.codeChallenge,
    state: input.state,
  });
  return `https://accounts.spotify.com/authorize?${params.toString()}`;
}
