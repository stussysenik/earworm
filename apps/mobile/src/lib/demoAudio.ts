import { File, Paths } from 'expo-file-system';
import { writeAsStringAsync } from 'expo-file-system/legacy';

// Demo tones: a deterministic 30s sketch per track, generated on-device, so the
// prototype is testable by ear without Spotify or YouTube keys. Not music;
// just enough contour to make "same song?" answerable. 16kHz keeps the file
// near 1MB while the sines stay well inside Nyquist.
const SAMPLE_RATE = 16000;
const SECONDS = 30;
const NOTE_COUNT = 52;
const VERSION = 'v2';
const ROOTS = [110, 123.47, 130.81, 146.83, 164.81];
const PENTA = [0, 3, 5, 7, 10, 12, 15];

export async function getDemoAudioUri(seedKey: string): Promise<string> {
  const file = new File(Paths.cache, `demo-${fnvHex(seedKey)}-${VERSION}.wav`);
  if (!Paths.info(file.uri).exists) {
    const wav = buildDemoWav(seedKey);
    await writeAsStringAsync(file.uri, wav, { encoding: 'base64' });
  }
  return file.uri;
}

function buildDemoWav(seedKey: string): string {
  const random = mulberry32(fnv(seedKey));
  const root = ROOTS[Math.floor(random() * ROOTS.length)];
  const notes = Array.from({ length: NOTE_COUNT }, () => {
    const degree = PENTA[Math.floor(random() * PENTA.length)];
    const octave = random() < 0.22 ? 2 : 1;
    return root * 2 ** ((degree * octave) / 12) * (octave === 2 ? 0.5 : 1);
  });
  const startTimes = Array.from({ length: NOTE_COUNT }, (_, i) =>
    0.35 + (i * (SECONDS - 2.4)) / (NOTE_COUNT - 1) + (random() - 0.5) * 0.08,
  );
  const total = SAMPLE_RATE * SECONDS;
  const samples = new Float32Array(total);
  for (let i = 0; i < NOTE_COUNT; i += 1) {
    const freq = notes[i];
    const start = Math.floor(startTimes[i] * SAMPLE_RATE);
    const length = Math.floor(1.1 * SAMPLE_RATE);
    for (let j = 0; j < length && start + j < total; j += 1) {
      const t = j / SAMPLE_RATE;
      const envelope = Math.exp(-3.2 * t) * 0.5;
      samples[start + j] += Math.sin(2 * Math.PI * freq * t) * envelope;
    }
  }
  // Low drone under the pattern — gives every demo tone a stable floor.
  for (let i = 0; i < total; i += 1) {
    const t = i / SAMPLE_RATE;
    const tremolo = 0.85 + 0.15 * Math.sin(2 * Math.PI * 0.7 * t);
    samples[i] += Math.sin(2 * Math.PI * (root / 2) * t) * 0.16 * tremolo;
  }
  const fade = Math.floor(0.6 * SAMPLE_RATE);
  for (let i = 0; i < fade; i += 1) {
    const gain = i / fade;
    samples[i] *= gain;
    samples[total - 1 - i] *= gain;
  }
  return base64Encode(wavBytes(samples));
}

function wavBytes(samples: Float32Array): Uint8Array {
  const dataBytes = samples.length * 2;
  const out = new Uint8Array(44 + dataBytes);
  const view = new DataView(out.buffer);
  const writeString = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i += 1) out[offset + i] = text.charCodeAt(i);
  };
  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, dataBytes, true);
  for (let i = 0; i < samples.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, Math.round(clamped * 32767), true);
  }
  return out;
}

function base64Encode(bytes: Uint8Array): string {
  let binary = '';
  const CHUNK = 8192;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    const slice = bytes.subarray(i, Math.min(i + CHUNK, bytes.length));
    binary += String.fromCharCode(...slice);
  }
  return globalThis.btoa(binary);
}

function fnv(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function fnvHex(input: string): string {
  return fnv(input).toString(16).padStart(8, '0');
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
