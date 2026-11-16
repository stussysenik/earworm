import { useMemo, useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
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

// The envelope is derived, not stored — any agent can regenerate it
// deterministically from the track id.
export function Waveform({ seed, progress, height = 96, onSeek }: Props) {
  const t = useTokens();
  const [width, setWidth] = useState(0);
  const bars = useMemo(() => seededEnvelope(seed, BAR_COUNT), [seed]);
  const barWidth = width > 0 ? (width / BAR_COUNT) * 0.62 : 0;
  const gap = width > 0 ? (width / BAR_COUNT) * 0.38 : 0;
  const clamped = Math.min(1, Math.max(0, progress));
  const scrubTo = (x: number) => {
    if (width > 0 && onSeek) onSeek(Math.min(1, Math.max(0, x / width)));
  };

  return (
    <View
      onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width)}
      {...(onSeek
        ? {
            onStartShouldSetResponder: () => true,
            onResponderGrant: (event) => scrubTo(event.nativeEvent.locationX),
            onResponderMove: (event) => scrubTo(event.nativeEvent.locationX),
            accessibilityRole: 'slider' as const,
            accessibilityLabel: 'Seek through the audio',
            accessibilityValue: { min: 0, max: 100, now: Math.round(clamped * 100) },
            accessibilityHint: 'Drag horizontally to scrub',
          }
        : {
            accessibilityRole: 'progressbar' as const,
            accessibilityValue: { min: 0, max: 100, now: Math.round(clamped * 100) },
            accessibilityLabel: 'Snippet playback progress',
          })}
      style={{ height }}
    >
      {width > 0 && (
        <Svg width={width} height={height}>
          {bars.map((value, index) => {
            const x = index * (barWidth + gap);
            const barHeight = Math.max(3, value * height);
            const played = x + barWidth <= width * clamped;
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
          })}
          {bars.map((value, index) => {
            const x = index * (barWidth + gap);
            const barHeight = Math.max(3, value * height);
            const played = x + barWidth <= width * clamped;
            if (!played) return null;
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
          })}
        </Svg>
      )}
    </View>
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
