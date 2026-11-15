// One normalizer for fuzzy matching across Deezer, LRCLIB and Genius:
// comparison happens on letters and digits only.
export function normalize(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}
