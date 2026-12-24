import { pct } from './common';

export type TaxType = 'exempt' | 'included' | 'excluded';
export interface Ingredient { name: string; price: number; buyWeight: number; useWeight: number; yieldPct: number; tax: TaxType }

/** 구매 단위. use = 사용량을 입력하는 단위, factor = 구매 단위 1이 몇 use 단위인지 */
export const units = {
  g: { label: 'g', use: 'g', factor: 1 },
  kg: { label: 'kg', use: 'g', factor: 1000 },
  ml: { label: 'ml', use: 'ml', factor: 1 },
  L: { label: 'L', use: 'ml', factor: 1000 },
  ea: { label: '개', use: '개', factor: 1 },
} as const;
export type Unit = keyof typeof units;

/** 모든 금액을 부가세 제외(공급가액) 기준으로 통일 */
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
}

export const menuCost = (m: MenuInput) => {
  const lines = m.ingredients.map((i) => ({ name: i.name, cost: ingredientCost(i) }));
  const food = lines.reduce((s, l) => s + l.cost, 0);
  const sauce = net(m.sauce, m.directTax);
  const packaging = net(m.packaging, m.directTax);
  const total = food + sauce + packaging;
  const sale = net(m.salePrice, m.saleTax);
  const materials = food + sauce;
  const targetNet = m.targetRate > 0 ? materials / (m.targetRate / 100) : NaN;
  return {
    lines, food, direct: sauce + packaging, total, sale,
    foodRate: sale > 0 ? pct(materials, sale) : NaN,
    totalRate: sale > 0 ? pct(total, sale) : NaN,
    grossProfit: sale - total,
    targetNet,
    targetPrice: m.saleTax === 'included' ? targetNet * 1.1 : targetNet,
  };
};
