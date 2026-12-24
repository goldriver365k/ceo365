import { pct } from './common';

export type TaxType = 'exempt' | 'included' | 'excluded';
export interface Ingredient { name: string; price: number; buyWeight: number; useWeight: number; yieldPct: number; tax: TaxType }

export type BizType = 'general' | 'simple' | 'exempt';
export const bizOptions: { value: BizType; label: string }[] = [
  { value: 'general', label: '일반과세자' },
  { value: 'simple', label: '간이과세자(음식점)' },
  { value: 'exempt', label: '면세·납부면제' },
];
/** 간이과세 음식점의 매출 부가세 실부담률: 부가가치율 15% × 세율 10% */
export const SIMPLE_VAT = 0.015;
/** 판매가에서 부가세 부담을 뺀 배율 (간이·면세) */
export const keepRate = (biz: BizType) => (biz === 'simple' ? 1 - SIMPLE_VAT : 1);

/** 구매 단위. use = 사용량을 입력하는 단위, factor = 구매 단위 1이 몇 use 단위인지 */
export const units = {
  g: { label: 'g', use: 'g', factor: 1 },
  kg: { label: 'kg', use: 'g', factor: 1000 },
  ml: { label: 'ml', use: 'ml', factor: 1 },
  L: { label: 'L', use: 'ml', factor: 1000 },
  ea: { label: '개', use: '개', factor: 1 },
} as const;
export type Unit = keyof typeof units;
/** 투입용량에 쓸 수 있는 단위: 구매 단위와 그 하위 단위 */
export const useUnits: Record<Unit, Unit[]> = { g: ['g'], kg: ['g', 'kg'], ml: ['ml'], L: ['ml', 'L'], ea: ['ea'] };

/** 부가세 포함 금액을 공급가액으로 (일반과세자) */
export const net = (amount: number, tax: TaxType) => (tax === 'included' ? amount / 1.1 : amount);

export const ingredientCost = (i: Ingredient) =>
  i.buyWeight > 0 && i.yieldPct > 0 ? (net(i.price, i.tax) * i.useWeight) / (i.buyWeight * (i.yieldPct / 100)) : 0;

export interface MenuInput {
  ingredients: Ingredient[];
  sauce: number;
  packaging: number;
  directTax: TaxType;
  salePrice: number;
  saleTax: TaxType;
  targetRate: number;
  /** 없으면 일반과세자. 간이·면세는 지불한 금액이 그대로 원가 */
  biz?: BizType;
}

export const menuCost = (m: MenuInput) => {
  const biz = m.biz ?? 'general';
  const general = biz === 'general';
  const paid = (amount: number, tax: TaxType) => (general ? net(amount, tax) : amount);
  const lines = m.ingredients.map((i) => ({ name: i.name, cost: ingredientCost(general ? i : { ...i, tax: 'exempt' }) }));
  const food = lines.reduce((s, l) => s + l.cost, 0);
  const sauce = paid(m.sauce, m.directTax);
  const packaging = paid(m.packaging, m.directTax);
  const total = food + sauce + packaging;
  const sale = general ? net(m.salePrice, m.saleTax) : m.salePrice * keepRate(biz);
  const materials = food + sauce;
  const targetNet = m.targetRate > 0 ? materials / (m.targetRate / 100) : NaN;
  return {
    lines, food, direct: sauce + packaging, total, sale,
    foodRate: sale > 0 ? pct(materials, sale) : NaN,
    totalRate: sale > 0 ? pct(total, sale) : NaN,
    grossProfit: sale - total,
    targetNet,
    targetPrice: !general ? targetNet / keepRate(biz) : m.saleTax === 'included' ? targetNet * 1.1 : targetNet,
  };
};
