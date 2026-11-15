import { useEffect, useState } from 'react';
import { Alert, Text, View, ScrollView, ActivityIndicator } from 'react-native';
import { router } from 'expo-router';
import {
  CodeChallengeMethod,
  useAuthRequest,
  type AuthRequestConfig,
} from 'expo-auth-session';
import { spacing, radius } from '@earworm/ui';
import { DISCOVERY, REDIRECT_URI, SCOPES, exchangeCodeForToken } from '@earworm/spotify';
import { A11yPressable } from '@/components/A11yPressable';
import { saveTokens, syncLibrary, disconnect, AccountMismatchError } from '@/lib/auth';
import { useTokens } from '@/theme';

const CLIENT_ID = process.env.EXPO_PUBLIC_SPOTIFY_CLIENT_ID ?? '';

export default function LoginScreen() {
  const t = useTokens();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const config: AuthRequestConfig = {
    clientId: CLIENT_ID,
    scopes: [...SCOPES],
    redirectUri: REDIRECT_URI,
    codeChallengeMethod: CodeChallengeMethod.S256,
  };
  const [request, response, promptAsync] = useAuthRequest(config, DISCOVERY);

  useEffect(() => {
    if (response?.type !== 'success' || !request?.codeVerifier) return;
    const code = response.params.code;
    if (!code) return;
    setBusy(true);
    console.log('[earworm] auth: code received, exchanging');
    exchangeCodeForToken(fetch, {
      clientId: CLIENT_ID,
      code,
      codeVerifier: request.codeVerifier,
      redirectUri: REDIRECT_URI,
    })
      .then((token) => {
        console.log('[earworm] auth: token ok scope=', token.scope);
        return saveTokens(token);
      })
      .then(() => {
        console.log('[earworm] auth: tokens saved, syncing library');
        return syncLibrary(CLIENT_ID);
      })
      .then((result) => {
        console.log('[earworm] auth: sync ok imported=', result.imported, 'stale=', result.stale);
        router.replace('/');
      })
      .catch((cause: unknown) => {
        console.log(
          '[earworm] auth: FAILED',
          cause instanceof Error ? `${cause.name}: ${cause.message}` : String(cause),
        );
        if (cause instanceof AccountMismatchError) {
          Alert.alert(
            'Different Spotify account',
            'Your local library belongs to another Spotify account. Switching erases its review history on this phone.',
            [
              {
                text: 'Keep current library',
                style: 'cancel',
                onPress: () => disconnect().then(() => router.replace('/')),
              },
              {
                text: 'Erase & switch',
                style: 'destructive',
                onPress: () => {
                  setBusy(true);
                  syncLibrary(CLIENT_ID, { allowAccountSwitch: true })
                    .then(() => router.replace('/'))
                    .catch((inner: unknown) => {
                      setError(
                        inner instanceof Error ? inner.message : 'Sync failed. Try again.',
                      );
                    })
                    .finally(() => setBusy(false));
                },
              },
            ],
          );
          return;
        }
        setError(
          cause instanceof Error ? cause.message : 'Spotify sign-in failed. Try again.',
        );
      })
      .finally(() => setBusy(false));
  }, [response, request?.codeVerifier]);

  const connect = async () => {
    setError(null);
    if (!CLIENT_ID) return;
    await promptAsync();
  };

  const features: Array<[string, string]> = [
    ['user-library-read', 'Reads your saved tracks — titles, artists, albums, artwork. Nothing else.'],
    ['On-device', 'Review history never leaves this phone. No analytics, no telemetry.'],
    ['Audio', 'Snippets play at study time. Nothing is downloaded or rehosted.'],
  ];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: t.bg }}
      contentContainerStyle={{ padding: spacing.lg, paddingTop: 72, paddingBottom: 48 }}
    >
      <Text
        style={{
          color: t.ink,
          fontSize: 44,
          fontWeight: '800',
          letterSpacing: -1.5,
        }}
      >
        ear·<Text style={{ color: t.accent }}>worm</Text>
      </Text>
      <Text style={{ color: t.muted, fontSize: 17, marginTop: spacing.sm, lineHeight: 24 }}>
        Your library, stuck in your head.
      </Text>

      <View style={{ marginTop: spacing.xl }}>
        {features.map(([head, body]) => (
          <View
            key={head}
            style={{
              paddingVertical: spacing.md,
              borderTopWidth: 1,
              borderTopColor: t.line,
            }}
          >
            <Text
              style={{
                color: t.accent,
                fontSize: 11,
                letterSpacing: 1.5,
                fontFamily: 'Menlo',
              }}
            >
              {head.toUpperCase()}
            </Text>
            <Text style={{ color: t.muted, fontSize: 14, lineHeight: 21, marginTop: 4 }}>
              {body}
            </Text>
          </View>
        ))}
      </View>

      {error && (
        <Text accessibilityLiveRegion="polite" style={{ color: t.again, marginTop: spacing.md }}>
          {error}
        </Text>
      )}

      {CLIENT_ID ? (
        <A11yPressable
          label="Connect Spotify account"
          onPress={connect}
          disabled={!request || busy}
          style={{
            marginTop: spacing.xl,
            height: 56,
            borderRadius: radius.md,
            backgroundColor: t.accent,
            alignItems: 'center',
            justifyContent: 'center',
            flexDirection: 'row',
            gap: spacing.sm,
          }}
        >
          {busy ? (
            <ActivityIndicator color={t.onAccent} />
          ) : (
            <Text style={{ color: t.onAccent, fontWeight: '800', fontSize: 15, letterSpacing: 2 }}>
              CONNECT SPOTIFY
            </Text>
          )}
        </A11yPressable>
      ) : (
        <View
          style={{
            marginTop: spacing.xl,
            padding: spacing.base,
            borderRadius: radius.md,
            borderWidth: 1,
            borderColor: t.line,
            backgroundColor: t.panel,
          }}
        >
          <Text style={{ color: t.ink, fontWeight: '700', fontSize: 14 }}>
            No Spotify client ID yet
          </Text>
          <Text style={{ color: t.muted, fontSize: 13, lineHeight: 20, marginTop: 6 }}>
            1. Create an app at developer.spotify.com{'\n'}
            2. Add redirect URI: {REDIRECT_URI}{'\n'}
            3. Put EXPO_PUBLIC_SPOTIFY_CLIENT_ID in .env{'\n'}
            4. Restart the dev server
          </Text>
        </View>
      )}

      <A11yPressable
        label="Continue with demo library"
        onPress={() => router.replace('/')}
        style={{ marginTop: spacing.md, height: 48, alignItems: 'center', justifyContent: 'center' }}
      >
        <Text style={{ color: t.muted, fontWeight: '600', fontSize: 14 }}>
          Continue with demo library →
        </Text>
      </A11yPressable>
    </ScrollView>
  );
}
