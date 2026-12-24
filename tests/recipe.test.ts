import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  calcMenu, effective, foodLine, freezeDraft, fromLegacy, newDraft, newFee, newLine, prepInfo, rateStatus, useUnitsFor,
  type Material, type Prep,
} from '../src/calc/recipe';

const food = (name: string, buyQty: string, price: string, trim: string, useQty: string) => newLine({ name, buyQty, price, trim, useQty });
const jeyuk = () => ({
  ...newDraft(), menuName: '제육볶음', price: '10,000', targetRate: '32',
  lines: [food('돼지고기', '1', '12,000', '90', '180'), food('양파', '1', '2,500', '85', '80'), food('쌀', '20', '60,000', '100', '100')],
  seasoning: newFee({ amount: '450' }),
});

describe('작업지시서 검증 데이터', () => {
  const r = calcMenu(jeyuk());
  it('판매가 분리', () => {
    expect(Math.round(r.net!)).toBe(9091);
    expect(Math.round(r.saleVat!)).toBe(909);
  });
  it('재료 원가와 합계', () => {
    expect(r.lines.map((l) => Math.round(l.cost!))).toEqual([2400, 235, 300]);
    expect(Math.round(r.seasoning)).toBe(409);
    expect(Math.round(r.food)).toBe(3344);
  });
  it('원가율·절감·권장가', () => {
    expect(r.rate!.toFixed(1)).toBe('36.8');
    expect(r.diff!.toFixed(1)).toBe('4.8');
    expect(r.status).toBe('bad');
    expect(Math.round(r.allowed!)).toBe(2909);
    expect(Math.round(r.saving!)).toBe(435);
    expect(Math.round(r.remain!)).toBe(5747);
    expect(r.recommended).toBe(11500);
    expect(r.adjust).toBe(1500);
    expect(calcMenu({ ...jeyuk(), roundUnit: '1000' }).recommended).toBe(12000);
  });
});

describe('부가세·수율·단위', () => {
  it('매입 부가세 처리', () => {
    expect(effective(1100, 'included', true)).toBeCloseTo(1000);
    expect(effective(1100, 'included', false)).toBe(1100);
    expect(effective(1000, 'excluded', true)).toBe(1000);
    expect(effective(1000, 'excluded', false)).toBeCloseTo(1100);
    expect(effective(1000, 'exempt', false)).toBe(1000);
  });
  it('선택한 기준의 수율만 한 번 적용', () => {
    const rice = newLine({ name: '쌀', buyQty: '1', price: '3,000', trim: '90', cook: '220', useQty: '200' });
    expect(foodLine({ ...rice, basis: 'raw' }, []).cost).toBeCloseTo(600);
    expect(foodLine({ ...rice, basis: 'trimmed' }, []).cost).toBeCloseTo(600 / 0.9);
    expect(foodLine({ ...rice, basis: 'cooked' }, []).cost).toBeCloseTo(600 / 0.9 / 2.2);
  });
  it('mg·kg·L, 박스 구성, 밀도', () => {
    const base = { name: 'x', price: '10,000', basis: 'raw' as const };
    expect(foodLine(newLine({ ...base, buyQty: '1', useQty: '500', useUnit: 'mg' }), []).cost).toBeCloseTo(5);
    expect(foodLine(newLine({ ...base, buyUnit: 'box', buyQty: '1', packQty: '30', packUnit: 'ea', useQty: '3', useUnit: 'ea' }), []).cost).toBeCloseTo(1000);
    expect(foodLine(newLine({ ...base, buyUnit: 'pack', buyQty: '2', packQty: '500', packUnit: 'g', useQty: '100', useUnit: 'g' }), []).cost).toBeCloseTo(1000);
    expect(foodLine(newLine({ ...base, buyUnit: 'pack', buyQty: '2', packQty: '500', useQty: '1', useUnit: 'pack' }), []).cost).toBeCloseTo(5000);
    expect(foodLine(newLine({ ...base, buyUnit: 'bottle', buyQty: '2', useQty: '1', useUnit: 'bottle' }), []).cost).toBeCloseTo(5000);
    const oil = newLine({ ...base, buyUnit: 'L', buyQty: '1', useQty: '92', useUnit: 'g' });
    expect(foodLine(oil, []).cost).toBeNull();
    expect(useUnitsFor(oil)).toEqual(['ml', 'L']);
    expect(foodLine({ ...oil, density: '0.92' }, []).cost).toBeCloseTo(1000);
  });
  it('잘못된 입력', () => {
    const d = jeyuk();
    for (const bad of [{ price: '0' }, { price: '-1' }, { targetRate: '0' }, { targetRate: '101' }, { servings: '0' }]) expect(calcMenu({ ...d, ...bad }).ok).toBe(false);
    for (const bad of [{ buyQty: '0' }, { price: '-5' }, { trim: '0' }, { trim: '101' }, { cook: '0' }, { useQty: '-1' }]) expect(foodLine({ ...d.lines[0], ...bad }, []).cost).toBeNull();
    expect(foodLine({ ...d.lines[0], basis: 'cooked', cook: '250' }, []).cost).not.toBeNull();
  });
  it('원가율 상태 경계', () => {
    expect([30, 33, 33.1].map((v) => rateStatus(v, 30))).toEqual(['good', 'warn', 'bad']);
  });
  it('양념류는 선택한 방식만, 인분으로 나눔', () => {
    const d = { ...jeyuk(), seasoningLines: [newLine({ name: '간장', buyUnit: 'L', buyQty: '1', price: '5,000', useQty: '20', useUnit: 'ml' })] };
    expect(Math.round(calcMenu(d).food)).toBe(3344);
    expect(Math.round(calcMenu({ ...d, seasoningMode: 'detail' }).seasoning)).toBe(100);
    expect(calcMenu({ ...jeyuk(), servings: '2' }).food).toBeCloseTo(calcMenu(jeyuk()).food / 2);
  });
  it('판매비용: 배달 항목은 배달일 때만, 할인은 매출에서 한 번만', () => {
    const d = jeyuk();
    d.fees.card = { amount: '1', mode: 'pct', tax: 'exempt', deductible: true };
    d.fees.platform = { amount: '10', mode: 'pct', tax: 'excluded', deductible: true };
    d.fees.packaging = newFee({ amount: '330' });
    const dine = calcMenu(d);
    expect(dine.variable).toBeCloseTo(100 + 300);
    expect(dine.contribution).toBeCloseTo(dine.net! - dine.food - 400);
    expect(calcMenu({ ...d, saleType: 'delivery' }).variable).toBeCloseTo(1400);
    d.fees.discount = newFee({ amount: '1,000', tax: 'exempt' });
    const sale = calcMenu(d);
    expect(sale.net).toBeCloseTo(9000 / 1.1);
    expect(sale.costs.card).toBeCloseTo(90);
    expect(sale.recommended).toBe(12500);
  });
});

describe('소스·육수와 단가 연동', () => {
  const stock: Prep = { id: 'p1', name: '짬뽕 육수', outQty: '20', outUnit: 'L', changedAt: 0, lines: [newLine({ name: '뼈', buyQty: '1', price: '24,000', useQty: '1', useUnit: 'kg' })] };
  it('육수 500ml = 600원', () => {
    expect(prepInfo(stock, []).total).toBeCloseTo(24000);
    const d = { ...newDraft(), lines: [newLine({ kind: 'prep', refId: 'p1', useQty: '500', useUnit: 'ml' })] };
    expect(calcMenu(d, [], [stock]).food).toBeCloseTo(600);
  });
  it('단가 변경은 연동 메뉴에 반영, 고정본은 유지', () => {
    const m: Material = { ...newLine({ name: '돼지고기', buyQty: '1', price: '12,000', trim: '90' }), id: 'm1', category: '', supplier: '', changedAt: 0, history: [] };
    const d = { ...newDraft(), price: '10,000', lines: [newLine({ refId: 'm1', useQty: '180' })] };
    const frozen = freezeDraft(d, [m], []);
    const raised = [{ ...m, price: '18,000' }];
    expect(calcMenu(d, raised).food).toBeCloseTo(3600);
    expect(calcMenu(frozen, raised).food).toBeCloseTo(2400);
  });
  it('이전 계산기록을 읽는다', () => {
    const raw = { sauce: '450', packaging: '', directTax: 'included', salePrice: '10,000', saleTax: 'included', targetRate: '32' };
    const rows = [{ name: '돼지', price: '12,000', buyWeight: '1,000', useWeight: '180', yieldPct: '90', tax: 'exempt' }];
    const before = JSON.stringify([raw, rows]);
    expect(Math.round(calcMenu(fromLegacy(raw, rows).draft).food)).toBe(2809);
    expect(JSON.stringify([raw, rows])).toBe(before);
    expect(fromLegacy({ ...raw, saleTax: 'excluded' }, rows).draft.price).toBe('11,000');
  });
});

describe('메뉴·단가 저장', () => {
  const data = new Map<string, string>();
  beforeEach(() => {
    data.clear();
    vi.resetModules();
    vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) });
  });
  it('저장·복제·삭제, 가격 이력, 식재료 삭제 후에도 원가 유지, 기존 기록 보존', async () => {
    data.set('ceo365:history', '[{"id":"old","slug":"food-cost","at":1,"raw":{},"summary":"x"}]');
    const s = await import('../src/lib/recipeStore');
    const m: Material = { ...newLine({ name: '돼지', buyQty: '1', price: '12,000' }), id: 'm1', category: '', supplier: '', changedAt: 0, history: [] };
    s.saveMaterial(m);
    s.saveMaterial({ ...m, price: '13,000' });
    expect(s.getMaterials()[0].history.map((h) => h.price)).toEqual(['12,000']);
    s.saveMenu('a', { ...newDraft(), menuName: 'A', lines: [newLine({ refId: 'm1', useQty: '100' })] }, { price: null, food: 1, rate: null, contribution: null, lines: [] });
    s.duplicateMenu('a', 'b');
    expect(s.getMenus()).toHaveLength(2);
    s.removeMaterial('m1');
    expect(calcMenu(s.getMenus()[0].draft).food).toBeCloseTo(1300);
    s.removeMenu('b');
    expect(s.getMenus().map((x) => x.id)).toEqual(['a']);
    expect(data.get('ceo365:history')).toContain('"old"');
  });
});
