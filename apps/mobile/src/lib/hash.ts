// One hash for every "stable but varied" choice: segment offsets, waveform
// seeds, artwork tiles. Same input, same output, across launches.
export function stableHash(input: string): number {
  let hash = 2166136261;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}
