import { normalizeTabOrder } from '@earworm/core';
import { getSetting, setSetting } from './db';

// The four tab routes never move. Only their display order is a preference.
export const DEFAULT_TAB_ORDER = ['today', 'decks', 'library', 'stats'] as const;
export const TAB_ORDER_KEY = 'tabs.order';

// A save is a state change, not just a DB write. The bar subscribes so it can
// remount in the new order without waiting for a navigation event.
const listeners = new Set<() => void>();
let version = 0;
export function subscribeTabOrder(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
export function getTabOrderVersion(): number {
  return version;
}

export function readTabOrder(): string[] {
  const raw = getSetting(TAB_ORDER_KEY, '');
  if (!raw) return [...DEFAULT_TAB_ORDER];
  try {
    return normalizeTabOrder(JSON.parse(raw), DEFAULT_TAB_ORDER);
  } catch {
    return [...DEFAULT_TAB_ORDER];
  }
}

export function saveTabOrder(next: readonly string[]): string[] {
  const order = normalizeTabOrder(next, DEFAULT_TAB_ORDER);
  setSetting(TAB_ORDER_KEY, JSON.stringify(order));
  version += 1;
  listeners.forEach((listener) => listener());
  return order;
}

export function resetTabOrder(): string[] {
  return saveTabOrder(DEFAULT_TAB_ORDER);
}
