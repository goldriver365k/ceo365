import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ingredientCost, menuCost, units } from '../src/calc/menuCost';
import { analyzePnl, noChange, simulate, type Pnl } from '../src/calc/pnl';
import { search } from '../src/lib/search';

describe('메뉴 원가', () => {
  const pork = { name: '돼지', price: 11000, buyWeight: 1000, useWeight: 180, yieldPct: 90, tax: 'included' as const };
  it('부가세를 제외한 기준으로 통일한다', () => {
    expect(ingredientCost(pork)).toBeCloseTo(2000);
    const m = menuCost({ ingredients: [pork], sauce: 500, packaging: 100, directTax: 'excluded', salePrice: 11000, saleTax: 'included', targetRate: 25 });
    expect(m.total).toBeCloseTo(2600);
    expect(m.foodRate).toBeCloseTo(25);
    expect(m.grossProfit).toBeCloseTo(7400);
    expect(m.targetPrice).toBeCloseTo(11000);
  });
  it('구매 단위 환산', () => {
    expect(units.kg.factor).toBe(1000);
    expect(units.L.use).toBe('ml');
    expect(ingredientCost({ ...pork, tax: 'exempt', price: 12000, buyWeight: 1 * units.kg.factor, yieldPct: 100 })).toBeCloseTo(2160);
    expect(ingredientCost({ ...pork, tax: 'exempt', price: 6000, buyWeight: 30, useWeight: 2, yieldPct: 100 })).toBeCloseTo(400);
  });
  it('과세유형별 판매가·원가', () => {
    const base = { ingredients: [{ ...pork, tax: 'included' as const }], sauce: 0, packaging: 0, directTax: 'included' as const, salePrice: 10000, saleTax: 'included' as const, targetRate: 32 };
    const general = menuCost(base), simple = menuCost({ ...base, biz: 'simple' }), exempt = menuCost({ ...base, biz: 'exempt' });
    expect(general.sale).toBeCloseTo(10000 / 1.1);
    expect(simple.sale).toBeCloseTo(9850);
    expect(exempt.sale).toBe(10000);
    expect(exempt.food).toBeCloseTo(general.food * 1.1);
    expect(simple.targetPrice).toBeCloseTo(exempt.targetPrice / 0.985);
  });
  it('0 중량·수율은 원가 0', () => {
    expect(ingredientCost({ ...pork, buyWeight: 0 })).toBe(0);
    expect(ingredientCost({ ...pork, yieldPct: 0 })).toBe(0);
  });
});

describe('매장 손익', () => {
  const p: Pnl = { sales: 20_000_000, days: 25, avgSpend: 10_000, costs: { food: 7_000_000, labor: 6_000_000, rent: 2_000_000, utility: 500_000, card: 200_000, delivery: 800_000, ads: 0, royalty: 0, depreciation: 500_000, other: 0 } };
  it('영업이익과 손익분기', () => {
    const a = analyzePnl(p);
    expect(a.profit).toBe(3_000_000);
    expect(a.margin).toBeCloseTo(15);
    expect(a.bep).toBeCloseTo(15_000_000);
    expect(a.customers).toBe(60);
  });
  it('변동비가 매출 이상이면 손익분기 계산 불가', () => {
    expect(analyzePnl({ ...p, costs: { ...p.costs, food: 25_000_000 } }).bep).toBeNull();
    expect(analyzePnl({ ...p, sales: 0 }).bep).toBeNull();
  });
  it('시뮬레이션', () => {
    expect(simulate(p, noChange)).toEqual(p);
    expect(analyzePnl(simulate(p, { ...noChange, salesUpPct: 10 })).profit).toBe(4_200_000);
    expect(analyzePnl(simulate(p, { ...noChange, priceUpPct: 5 })).profit).toBeCloseTo(3_950_000);
    expect(analyzePnl(simulate(p, { ...noChange, foodUpPct: 5 })).profit).toBeCloseTo(2_650_000);
    expect(analyzePnl(simulate(p, { ...noChange, laborUpPct: 10 })).profit).toBeCloseTo(2_400_000);
    expect(simulate(p, { ...noChange, newRent: 3_000_000 }).costs.rent).toBe(3_000_000);
    expect(simulate(p, { ...noChange, deliveryShare: 20, newDeliveryShare: 30 }).costs.delivery).toBe(1_200_000);
  });
});

describe('검색', () => {
  it.each(['원가', '직원', '월급', '배달', '본전', '식재료', '마진', '임대료'])('%s', (q) => expect(search(q).length).toBeGreaterThan(0));
  it('관련 없는 말은 결과 없음', () => expect(search('zzzz')).toEqual([]));
});

describe('기기 저장', () => {
  const data = new Map<string, string>();
  beforeEach(() => {
    data.clear();
    vi.resetModules();
    vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) });
  });
  const load = () => import('../src/lib/storage');

  it('즐겨찾기 등록·해제가 유지된다', async () => {
    const s = await load();
    s.toggleFavorite('yield');
    expect(data.get('ceo365:favorites')).toBe('["yield"]');
    s.toggleFavorite('yield');
    expect(s.getFavorites()).toEqual([]);
  });
  it('계산기록 저장·개별 삭제·전체 삭제', async () => {
    const s = await load();
    s.addHistory({ slug: 'a', raw: { x: '1' }, summary: '' });
    s.addHistory({ slug: 'a', raw: { x: '1' }, summary: '' });
    expect(s.getHistory()).toHaveLength(1);
    s.addHistory({ slug: 'a', raw: { x: '2' }, summary: '' });
    s.removeHistory(s.getHistory()[0].id);
    expect(s.getHistory().map((h) => h.raw.x)).toEqual(['1']);
    s.clearHistory();
    expect(s.getHistory()).toEqual([]);
  });
  it('손상된 저장값과 저장 불가 상황', async () => {
    data.set('ceo365:history', '{oops');
    const s = await load();
    expect(s.getHistory()).toEqual([]);
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => { throw new Error('quota'); } });
    expect(s.addHistory({ slug: 'a', raw: {}, summary: '' })).toBe(false);
  });
});
