// One session size for the count shown in setup and the queue used in review.
export const SESSION_LIMIT = 5000;

// Segments render labels ("10s", "2 lines"); settings store numbers. Parse at
// the boundary so a display string can never become NaN in a setting.
export function parseNumericChoice(label: string): number | null {
  const match = label.match(/\d+/);
  if (!match) return null;
  const value = Number(match[0]);
  return Number.isFinite(value) ? value : null;
}
