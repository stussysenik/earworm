// The review queue's ordering rules. Pure — the db layer parses rows into
// QueueCard, this module decides order, apps/mobile maps back.

export type OrderMode = 'due' | 'random' | 'hardest' | 'newest';

export interface QueueCard {
  trackId: string;
  /** ts-fsrs due time in ms since epoch. */
  dueMs: number;
  /** Spotify added_at ISO — string-compare is chronological. */
  addedAt: string;
  /** undefined for brand-new cards (never reviewed). */
  stability: number | null;
  difficulty: number | null;
}

// Fisher–Yates on a copied array — the input order is never observed.
export function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// Back-to-back repeats must be eliminated wherever the multiset allows it.
// Reorganize by frequency (most-frequent-first, skipping the last placed),
// which is optimal: adjacency survives only in the unavoidable tail
// (maxCount > otherCount + 1). Deterministic given the input order.
export function interleave<T extends { trackId: string }>(items: readonly T[]): T[] {
  const groups = new Map<string, T[]>();
  const firstSeen: string[] = [];
  for (const item of items) {
    const group = groups.get(item.trackId);
    if (group) {
      group.push(item);
    } else {
      groups.set(item.trackId, [item]);
      firstSeen.push(item.trackId);
    }
  }

  const out: T[] = [];
  let last: string | null = null;
  while (out.length < items.length) {
    let pick: string | null = null;
    let pickSize = 0;
    for (const id of firstSeen) {
      const size = groups.get(id)?.length ?? 0;
      if (size > 0 && id !== last && size > pickSize) {
        pick = id;
        pickSize = size;
      }
    }
    // Only same-track rows remain — the adjacency floor, reached by construction.
    if (pick === null) pick = last;
    out.push(groups.get(pick!)!.shift()!);
    last = pick;
  }
  return out;
}

export function orderQueue(
  cards: readonly QueueCard[],
  order: OrderMode,
  random: () => number = Math.random,
): QueueCard[] {
  switch (order) {
    case 'due':
      return [...cards].sort((a, b) => a.dueMs - b.dueMs);
    case 'newest':
      return [...cards].sort((a, b) => b.addedAt.localeCompare(a.addedAt));
    case 'hardest': {
      // Unproven cards first (null stability), then lowest stability; ties
      // by highest difficulty — the order an FSRS-literal reviewer would pick.
      const stability = (card: QueueCard) => card.stability ?? -1;
      return [...cards].sort(
        (a, b) =>
          stability(a) - stability(b) || (b.difficulty ?? 0) - (a.difficulty ?? 0),
      );
    }
    case 'random':
      return interleave(shuffle(cards, random));
  }
}
