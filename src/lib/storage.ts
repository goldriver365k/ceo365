import { useSyncExternalStore } from 'react';
import type { Raw } from '../calc/types';

export interface HistoryRecord { id: string; slug: string; at: number; raw: Raw; summary: string; extra?: unknown }
export interface StoreInfo {
  id: string;
  name: string; industry: string; businessDays: string; dailyHours: string; avgSpend: string;
  monthlyRent: string; monthlyLabor: string; foodCostRate: string; deliveryShare: string;
}
export interface StoreBook { version: 1; activeId: string; stores: StoreInfo[] }

export const emptyStore = (id = 's1'): StoreInfo => ({ id, name: '', industry: '', businessDays: '', dailyHours: '', avgSpend: '', monthlyRent: '', monthlyLabor: '', foodCostRate: '', deliveryShare: '' });

const PREFIX = 'ceo365:';
const HISTORY_LIMIT = 100;
const listeners = new Set<() => void>();
const cache = new Map<string, unknown>();

export function read<T>(key: string, fallback: T): T {
  if (cache.has(key)) return cache.get(key) as T;
  let value = fallback;
  try {
    const s = localStorage.getItem(PREFIX + key);
    if (s) {
      const parsed = JSON.parse(s);
      if (Array.isArray(fallback) === Array.isArray(parsed)) value = parsed;
    }
  } catch { /* 손상되었거나 접근할 수 없으면 기본값 */ }
  cache.set(key, value);
  return value;
}

export function write(key: string, value: unknown): boolean {
  cache.set(key, value);
  listeners.forEach((l) => l());
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => { listeners.delete(l); };
};

const noFavorites: string[] = [];
const noHistory: HistoryRecord[] = [];
const defaultBook: StoreBook = { version: 1, activeId: 's1', stores: [emptyStore()] };

export const getFavorites = () => read('favorites', noFavorites);
export const toggleFavorite = (slug: string) => {
  const f = getFavorites();
  write('favorites', f.includes(slug) ? f.filter((s) => s !== slug) : [...f, slug]);
};

export const getHistory = () => read('history', noHistory);
export const addHistory = (r: Omit<HistoryRecord, 'id' | 'at'>) => {
  const list = getHistory();
  // 같은 입력을 연속 저장하지 않는다
  const last = list.find((x) => x.slug === r.slug);
  const rest = last && JSON.stringify([last.raw, last.extra]) === JSON.stringify([r.raw, r.extra]) ? list.filter((x) => x !== last) : list;
  const at = Date.now();
  return write('history', [{ ...r, at, id: `${at}-${Math.random().toString(36).slice(2, 7)}` }, ...rest].slice(0, HISTORY_LIMIT));
};
export const removeHistory = (id: string) => write('history', getHistory().filter((x) => x.id !== id));
export const clearHistory = () => write('history', []);

export const getBook = () => read('stores', defaultBook);
export const getStore = () => {
  const b = getBook();
  return b.stores.find((s) => s.id === b.activeId) ?? b.stores[0] ?? emptyStore();
};
export const saveStore = (store: StoreInfo) => {
  const b = getBook();
  const exists = b.stores.some((s) => s.id === store.id);
  return write('stores', { ...b, activeId: store.id, stores: exists ? b.stores.map((s) => (s.id === store.id ? store : s)) : [...b.stores, store] });
};

export const clearAll = () => {
  clearHistory();
  write('favorites', []);
  write('stores', defaultBook);
  ['menus', 'ingredients', 'preps'].forEach((k) => write(k, []));
  write('shared', {});
  write('home', {});
};

export const useFavorites = () => useSyncExternalStore(subscribe, getFavorites);
export const useHistory = () => useSyncExternalStore(subscribe, getHistory);
export const useStoreInfo = () => useSyncExternalStore(subscribe, getStore);
