export type FetchImpl = typeof fetch;

export interface TokenResponse {
  accessToken: string;
  refreshToken: string | null;
  /** Seconds from issue to expiry. */
  expiresIn: number;
  scope: string;
}

export class SpotifyApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = 'SpotifyApiError';
  }
}

async function parseTokenResponse(res: Response): Promise<TokenResponse> {
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const detail = typeof body.error_description === 'string' ? body.error_description : JSON.stringify(body);
    throw new SpotifyApiError(`token endpoint ${res.status}: ${detail}`, res.status);
  }
  return {
    accessToken: String(body.access_token),
    refreshToken: typeof body.refresh_token === 'string' ? body.refresh_token : null,
    expiresIn: Number(body.expires_in ?? 3600),
    scope: String(body.scope ?? ''),
  };
}

export async function exchangeCodeForToken(
  fetchImpl: FetchImpl,
  input: {
    clientId: string;
    code: string;
    codeVerifier: string;
    redirectUri: string;
  },
): Promise<TokenResponse> {
  // PKCE: no client secret; form-encoded body per Spotify docs.
  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    client_id: input.clientId,
    code: input.code,
    redirect_uri: input.redirectUri,
    code_verifier: input.codeVerifier,
  });
  const res = await fetchImpl('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });
  return parseTokenResponse(res);
}

export async function refreshAccessToken(
  fetchImpl: FetchImpl,
  input: { clientId: string; refreshToken: string },
): Promise<TokenResponse> {
  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    client_id: input.clientId,
    refresh_token: input.refreshToken,
  });
  const res = await fetchImpl('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });
  return parseTokenResponse(res);
}
