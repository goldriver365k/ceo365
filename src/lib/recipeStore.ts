import { useSyncExternalStore } from 'react';
import { prepInfo, specOf, type Line, type Material, type MenuDraft, type Prep } from '../calc/recipe';
import { read, subscribe, write } from './storage';

export interface Snapshot { at: number; price: number | null; food: number; rate: number | null; contribution: number | null; lines: { name: string; cost: number }[] }
export interface SavedMenu { id: string; draft: MenuDraft; updatedAt: number; snapshots: Snapshot[] }

const noMenus: SavedMenu[] = [];
const noMaterials: Material[] = [];
const noPreps: Prep[] = [];

export const getMenus = () => read('menus', noMenus);
export const getMaterials = () => read('ingredients', noMaterials);
export const getPreps = () => read('preps', noPreps);
export const useMenus = () => useSyncExternalStore(subscribe, getMenus);
export const useMaterials = () => useSyncExternalStore(subscribe, getMaterials);
export const usePreps = () => useSyncExternalStore(subscribe, getPreps);

const upsert = <T extends { id: string }>(list: T[], item: T) => (list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [item, ...list]);

export const saveMenu = (id: string, draft: MenuDraft, snapshot: Omit<Snapshot, 'at'>) => {
  const old = getMenus().find((m) => m.id === id);
  const at = Date.now();
  return write('menus', upsert(getMenus(), { id, draft, updatedAt: at, snapshots: [{ ...snapshot, at }, ...(old?.snapshots ?? [])].slice(0, 20) }));
};
export const removeMenu = (id: string) => write('menus', getMenus().filter((m) => m.id !== id));
export const duplicateMenu = (id: string, newId: string) => {
  const m = getMenus().find((x) => x.id === id);
  if (!m) return false;
  return write('menus', [{ ...m, id: newId, draft: { ...m.draft, menuName: `${m.draft.menuName || '이름 없는 메뉴'} (복사본)` }, updatedAt: Date.now(), snapshots: [] }, ...getMenus()]);
};

/** 단가·과세 구분이 바뀌면 변경 전 값을 이력에 남긴다 */
export const saveMaterial = (m: Material) => {
  const old = getMaterials().find((x) => x.id === m.id);
  const changed = old && (['price', 'buyQty', 'buyUnit', 'tax', 'deductible'] as const).some((k) => old[k] !== m[k]);
  const history = changed ? [{ at: old.changedAt, price: old.price, buyQty: old.buyQty, buyUnit: old.buyUnit, tax: old.tax, deductible: old.deductible }, ...old.history].slice(0, 30) : old?.history ?? [];
  return write('ingredients', upsert(getMaterials(), { ...m, history, changedAt: !old || changed ? Date.now() : old.changedAt }));
};

/** 삭제해도 메뉴 원가가 깨지지 않도록, 사용 중인 줄에 마지막 값을 복사해 둔다 */
const detach = (refId: string, patch: (l: Line) => Line) => {
  const map = (lines: Line[]) => lines.map((l) => (l.refId === refId ? { ...patch(l), refId: undefined } : l));
  write('menus', getMenus().map((m) => ({ ...m, draft: { ...m.draft, lines: map(m.draft.lines), seasoningLines: map(m.draft.seasoningLines) } })));
  write('preps', getPreps().map((p) => ({ ...p, lines: map(p.lines) })));
};
export const removeMaterial = (id: string) => {
  const m = getMaterials().find((x) => x.id === id);
  if (m) detach(id, (l) => ({ ...l, ...specOf(m) }));
  return write('ingredients', getMaterials().filter((x) => x.id !== id));
};
export const savePrep = (p: Prep) => write('preps', upsert(getPreps(), { ...p, changedAt: Date.now() }));
export const removePrep = (id: string) => {
  const p = getPreps().find((x) => x.id === id);
  if (p) {
    const info = prepInfo(p, getMaterials());
    detach(id, (l) => ({ ...l, name: p.name, unitCost: info.unitCost ?? undefined, unitDim: info.dim }));
  }
  return write('preps', getPreps().filter((x) => x.id !== id));
};
