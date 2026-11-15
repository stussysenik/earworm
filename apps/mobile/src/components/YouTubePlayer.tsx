import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { type StyleProp, type ViewStyle } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

interface WebViewHandle {
  injectJavaScript(code: string): void;
}

// react-native-webview 14 is a class component whose JSX overloads collapse to
// `never` under React 19's types in this workspace — so a ref is impossible
// through the exported type. One cast at the boundary keeps the ref usable.
const Player = WebView as unknown as React.ComponentType<{
  ref?: React.Ref<WebViewHandle>;
  source: { html: string; baseUrl?: string };
  onMessage: (event: WebViewMessageEvent) => void;
  onError: (event: { nativeEvent: { description?: string } }) => void;
  style?: StyleProp<ViewStyle>;
  originWhitelist?: string[];
  javaScriptEnabled?: boolean;
  domStorageEnabled?: boolean;
  allowsInlineMediaPlayback?: boolean;
  mediaPlaybackRequiresUserAction?: boolean;
  allowsAirPlayForMediaPlayback?: boolean;
  setSupportMultipleWindows?: boolean;
  scrollEnabled?: boolean;
  bounces?: boolean;
  showsHorizontalScrollIndicator?: boolean;
  showsVerticalScrollIndicator?: boolean;
}>;

export interface YouTubeHandle {
  play(startSeconds?: number, endSeconds?: number): void;
  pause(): void;
  seek(seconds: number): void;
  stop(): void;
}

export interface YouTubeStatus {
  ready: boolean;
  duration: number;
  state: number;
  time: number;
  error: number | null;
}

interface Props {
  videoId: string;
  style?: StyleProp<ViewStyle>;
  onStatus?(status: YouTubeStatus): void;
}

// YouTube's plain <embed> autoplay gives no signal when it refuses to start.
// This drives the IFrame API instead: every state transition and error code is
// posted back, so a blocked player is visible instead of silent.
export const YouTubePlayer = forwardRef<YouTubeHandle, Props>(function YouTubePlayer(
  { videoId, style, onStatus },
  ref,
) {
  const web = useRef<WebViewHandle>(null);
  const status = useRef<YouTubeStatus>({
    ready: false,
    duration: 0,
    state: -1,
    time: 0,
    error: null,
  });
  const listener = useRef(onStatus);
  listener.current = onStatus;

  const push = (patch: Partial<YouTubeStatus>) => {
    status.current = { ...status.current, ...patch };
    listener.current?.(status.current);
  };

  const send = (command: Record<string, unknown>) => {
    const payload = JSON.stringify(JSON.stringify(command));
    web.current?.injectJavaScript(`window.__yt && window.__yt(${payload}); true;`);
  };

  useImperativeHandle(
    ref,
    () => ({
      play: (start = 0, end = 0) => send({ type: 'play', start, end }),
      pause: () => send({ type: 'pause' }),
      seek: (seconds: number) => send({ type: 'seek', seconds }),
      stop: () => send({ type: 'stop' }),
    }),
    [],
  );

  useEffect(() => {
    status.current = { ready: false, duration: 0, state: -1, time: 0, error: null };
    listener.current?.(status.current);
  }, [videoId]);

  const onMessage = (event: WebViewMessageEvent) => {
    try {
      const message = JSON.parse(event.nativeEvent.data) as Record<string, unknown>;
      const type = message.type;
      if (type === 'ready') push({ ready: true, duration: Number(message.duration) || 0 });
      else if (type === 'state') push({ state: Number(message.value) });
      else if (type === 'time') push({ time: Number(message.t) });
      else if (type === 'error') {
        push({ error: Number(message.code) });
        console.log('[earworm] yt error', message.code);
      } else if (type === 'log') console.log('[earworm] yt', message.message);
    } catch {
      // Non-JSON frame messages are ignored on purpose.
    }
  };

  return (
    <Player
      ref={web}
      source={{ html: buildHtml(videoId), baseUrl: 'https://www.youtube.com' }}
      onMessage={onMessage}
      style={style}
      originWhitelist={['*']}
      javaScriptEnabled
      domStorageEnabled
      allowsInlineMediaPlayback
      mediaPlaybackRequiresUserAction={false}
      allowsAirPlayForMediaPlayback={false}
      setSupportMultipleWindows={false}
      scrollEnabled={false}
      bounces={false}
      showsHorizontalScrollIndicator={false}
      showsVerticalScrollIndicator={false}
      onError={(event) => console.log('[earworm] webview error', event.nativeEvent.description)}
    />
  );
});

function buildHtml(videoId: string): string {
  const id = videoId.replace(/[^A-Za-z0-9_-]/g, '');
  return `<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<style>
  html, body { margin: 0; padding: 0; height: 100%; background: #000; overflow: hidden; }
  #player { position: absolute; inset: 0; width: 100%; height: 100%; }
</style>
</head>
<body>
<div id="player"></div>
<script src="https://www.youtube.com/iframe_api"></script>
<script>
  var player = null;
  var ready = false;
  var pending = null;
  var endAt = null;
  var tick = null;

  function send(message) {
    try { window.ReactNativeWebView.postMessage(JSON.stringify(message)); } catch (e) {}
  }

  function stopTick() {
    if (tick) { clearInterval(tick); tick = null; }
  }

  function startTick() {
    stopTick();
    tick = setInterval(function () {
      if (!ready) return;
      var t = player.getCurrentTime();
      send({ type: 'time', t: t });
      if (endAt !== null && t >= endAt) {
        endAt = null;
        player.pauseVideo();
      }
    }, 250);
  }

  function run(command) {
    if (!ready) { pending = command; return; }
    if (command.type === 'play') {
      endAt = command.end > 0 ? command.end : null;
      player.seekTo(command.start || 0, true);
      player.playVideo();
    } else if (command.type === 'pause') {
      endAt = null;
      player.pauseVideo();
    } else if (command.type === 'seek') {
      player.seekTo(command.seconds || 0, true);
    } else if (command.type === 'stop') {
      endAt = null;
      player.pauseVideo();
      player.seekTo(0, true);
    }
  }

  window.__yt = function (json) {
    try { run(JSON.parse(json)); } catch (e) { send({ type: 'log', message: String(e) }); }
  };

  function onYouTubeIframeAPIReady() {
    player = new YT.Player('player', {
      videoId: '${id}',
      playerVars: {
        autoplay: 0,
        controls: 0,
        disablekb: 1,
        playsinline: 1,
        modestbranding: 1,
        rel: 0,
        fs: 0,
        enablejsapi: 1,
        origin: 'https://www.youtube.com'
      },
      events: {
        onReady: function (event) {
          ready = true;
          send({ type: 'ready', duration: event.target.getDuration() });
          if (pending) { var next = pending; pending = null; run(next); }
        },
        onStateChange: function (event) {
          send({ type: 'state', value: event.data });
          if (event.data === 1) startTick();
          if (event.data === 0 || event.data === 2 || event.data === 5) stopTick();
        },
        onError: function (event) {
          send({ type: 'error', code: event.data });
        }
      }
    });
  }
</script>
</body>
</html>`;
}
