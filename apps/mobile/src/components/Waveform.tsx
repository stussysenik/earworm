import { useCallback, useEffect, useMemo, useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useTokens } from '@/theme';

interface Props {
  /** Any stable id of the underlying track — seeds the envelope shape. */
  seed: string;
  /** 0–1 played fraction of the snippet. */
  progress: number;
  height?: number;
  /** Drag/tap horizontally across the wave to scrub; absent = progress only. */
  onSeek?: (fraction: number) => void;
}

const BAR_COUNT = 84;
const clamp = (value: number) => Math.min(1, Math.max(0, value));

// The envelope is derived, not stored — any agent can regenerate it
// deterministically from the track id.
export function Waveform({ seed, progress, height = 96, onSeek }: Props) {
  const t = useTokens();
  const [width, setWidth] = useState(0);
  const bars = useMemo(() => seededEnvelope(seed, BAR_COUNT), [seed]);
  const barWidth = width > 0 ? (width / BAR_COUNT) * 0.62 : 0;
  const gap = width > 0 ? (width / BAR_COUNT) * 0.38 : 0;
  const clamped = clamp(progress);

  // Motion lives on the UI runtime. One RN call per four move frames gives a
  // live audio preview without a render or a native seek on every pointer event.
  const widthSv = useSharedValue(0);
  const fraction = useSharedValue(clamped);
  const dragging = useSharedValue(false);
  const ticks = useSharedValue(0);
  const commit = useCallback((value: number) => onSeek?.(value), [onSeek]);

  useEffect(() => {
    if (!dragging.get()) fraction.set(clamped);
  }, [clamped, dragging, fraction]);

  const onLayout = (event: LayoutChangeEvent) => {
    const next = event.nativeEvent.layout.width;
    setWidth(next);
    widthSv.set(next);
  };

  const pan = Gesture.Pan()
    .onStart((event) => {
      dragging.set(true);
      fraction.set(clamp(event.x / Math.max(1, widthSv.get())));
    })
    .onUpdate((event) => {
      const value = clamp(event.x / Math.max(1, widthSv.get()));
      fraction.set(value);
      ticks.set((count) => count + 1);
      if (ticks.get() % 4 === 0) scheduleOnRN(commit, value);
    })
    .onEnd((event) => {
      dragging.set(false);
      const value = clamp(event.x / Math.max(1, widthSv.get()));
      fraction.set(value);
      scheduleOnRN(commit, value);
    })
    .onFinalize(() => {
      dragging.set(false);
    });

  const headStyle = useAnimatedStyle(() => ({
    opacity: widthSv.get() > 0 ? 1 : 0,
    transform: [{ translateX: widthSv.get() * fraction.get() }],
  }));

  const ghosts = useMemo(
    () =>
      bars.map((value, index) => {
        const x = index * (barWidth + gap);
        const barHeight = Math.max(3, value * height);
        return (
          <Rect
            key={`ghost-${index}`}
            x={x}
            y={(height - barHeight) / 2}
            width={barWidth}
            height={barHeight}
            rx={barWidth / 2}
            fill={t.ink}
            fillOpacity={0.14}
          />
        );
      }),
    [bars, barWidth, gap, height, t.ink],
  );

  const live = bars.map((value, index) => {
    const x = index * (barWidth + gap);
    if (x + barWidth > width * clamped) return null;
    const barHeight = Math.max(3, value * height);
    return (
      <Rect
        key={`live-${index}`}
        x={x}
        y={(height - barHeight) / 2}
        width={barWidth}
        height={barHeight}
        rx={barWidth / 2}
        fill={t.accent}
      />
    );
  });

  const a11yProps = onSeek
    ? {
        accessibilityRole: 'slider' as const,
        accessibilityLabel: 'Seek through the audio',
        accessibilityValue: { min: 0, max: 100, now: Math.round(clamped * 100) },
        accessibilityHint: 'Drag horizontally, or use increment and decrement, to scrub',
        accessibilityActions: [
          { name: 'increment' },
          { name: 'decrement' },
        ],
        onAccessibilityAction: (event: { nativeEvent: { actionName: string } }) => {
          const step = event.nativeEvent.actionName === 'increment' ? 0.05 : -0.05;
          if (event.nativeEvent.actionName === 'increment' || event.nativeEvent.actionName === 'decrement') {
            commit(clamp(clamped + step));
          }
        },
      }
    : {
        accessibilityRole: 'progressbar' as const,
        accessibilityLabel: 'Snippet playback progress',
        accessibilityValue: { min: 0, max: 100, now: Math.round(clamped * 100) },
      };

  return (
    <GestureDetector gesture={onSeek ? pan : Gesture.Pan().enabled(false)}>
      <View onLayout={onLayout} {...a11yProps} style={{ height }}>
        {width > 0 && (
          <Svg width={width} height={height}>
            {ghosts}
            {live}
          </Svg>
        )}
        {onSeek ? (
          <Animated.View
            pointerEvents="none"
            style={[
              {
                position: 'absolute',
                left: 0,
                top: 0,
                width: 2,
                height,
                backgroundColor: t.accent,
              },
              headStyle,
            ]}
          />
        ) : null}
      </View>
    </GestureDetector>
  );
}

function seededEnvelope(seed: string, count: number): number[] {
  const random = mulberry32(hashString(seed));
  const raw = Array.from({ length: count }, () => 0.18 + random() * 0.82);
  // A slow arc makes the envelope read as "music", not noise.
  return raw.map((value, index) => {
    const arc = Math.sin((Math.PI * index) / (count - 1));
    return Math.min(1, Math.max(0.12, value * 0.55 + arc * 0.45));
  });
}

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function mulberry32(seed: number): () => number {
  let state = seed;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
