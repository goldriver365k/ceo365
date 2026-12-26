import { pct } from './common';

export const costItems = [
  { id: 'food', label: '식재료비', variable: true },
  { id: 'labor', label: '인건비', variable: false },
  { id: 'rent', label: '임대료', variable: false },
  { id: 'mgmt', label: '관리비', variable: false },
  { id: 'rentFee', label: '임대 수수료', variable: true },
  { id: 'utility', label: '유틸리티', variable: false },
  { id: 'card', label: '카드 수수료', variable: true },
  { id: 'delivery', label: '배달 수수료', variable: true },
  { id: 'ads', label: '광고비', variable: false },
  { id: 'royalty', label: '로열티', variable: true },
  { id: 'depreciation', label: '감가상각비', variable: false },
  { id: 'other', label: '추가 항목', variable: false },
] as const;

export type CostId = (typeof costItems)[number]['id'];
export interface Pnl { sales: number; days: number; avgSpend: number; costs: Record<CostId, number> }

export const analyzePnl = (p: Pnl) => {
  const total = costItems.reduce((s, c) => s + p.costs[c.id], 0);
  const variable = costItems.reduce((s, c) => s + (c.variable ? p.costs[c.id] : 0), 0);
  const fixed = total - variable;
  const profit = p.sales - total;
  const ratio = p.sales > 0 ? variable / p.sales : NaN;
  const bep = ratio < 1 ? fixed / (1 - ratio) : null;
  const bepDaily = bep !== null && p.days > 0 ? bep / p.days : null;
  const customers = bepDaily !== null && p.avgSpend > 0 ? Math.ceil(bepDaily / p.avgSpend - 1e-9) : null;
  return { total, variable, fixed, profit, margin: pct(profit, p.sales), bep, bepDaily, customers };
};

export interface Scenario {
  salesUpPct: number;
  priceUpPct: number;
  foodUpPct: number;
  laborUpPct: number;
  newRent: number | null;
  /** 현재·변경 배달 매출 비중(%) */
  deliveryShare: number | null;
  newDeliveryShare: number | null;
}
export const noChange: Scenario = { salesUpPct: 0, priceUpPct: 0, foodUpPct: 0, laborUpPct: 0, newRent: null, deliveryShare: null, newDeliveryShare: null };

export const simulate = (p: Pnl, s: Scenario): Pnl => {
  const volume = 1 + s.salesUpPct / 100;
  const price = 1 + s.priceUpPct / 100;
  const revenue = volume * price;
  const sales = p.sales * revenue;
  const c = { ...p.costs };
  c.food = p.costs.food * volume * (1 + s.foodUpPct / 100);
  c.card = p.costs.card * revenue;
  c.delivery = p.costs.delivery * revenue;
  c.royalty = p.costs.royalty * revenue;
  c.rentFee = p.costs.rentFee * revenue;
  c.labor = p.costs.labor * (1 + s.laborUpPct / 100);
  if (s.newRent !== null) { c.rent = s.newRent; c.rentFee = 0; }
  if (s.deliveryShare && s.newDeliveryShare !== null) c.delivery *= s.newDeliveryShare / s.deliveryShare;
  return { ...p, sales, avgSpend: p.avgSpend * price, costs: c };
};
