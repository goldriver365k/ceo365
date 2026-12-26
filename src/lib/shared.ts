// 계산기끼리 같은 자료를 함께 쓴다. '결과 저장'한 값을 매장별로 모아 두고, 다른 계산기의 빈칸을 채운다.
import { parseNumber } from '../calc/format';
import { parseItems, sumItems } from '../calc/items';
import { fixedLines, variableLines, type Statement, type StatementForm } from '../calc/statement';
import { read, subscribe, write, getStore } from './storage';
import { useSyncExternalStore } from 'react';

export type Pool = Record<string, string>;
type Raw = Record<string, string>;
type Book = Record<string, Pool>;
const empty: Book = {};
const none: Pool = {};

/** 계산기 입력칸 → 공유 자료 이름. 뜻이 같은 칸만 같은 이름을 쓴다 */
const maps: Record<string, Record<string, string>> = {
  'average-spend': { sales: 'monthlySales', receipts: 'receipts' },
  'food-cost-ratio': { begin: 'stockBegin', purchase: 'purchase', end: 'stockEnd', sales: 'monthlySales' },
  'inventory-turnover': { begin: 'stockBegin', end: 'stockEnd' },
  'selling-price': { cost: 'menuCost' },
  margin: { price: 'menuPrice', cost: 'menuCost' },
  'cost-increase': { price: 'menuPrice', cost: 'menuCost' },
  wage: { hourly: 'hourly' },
  'weekly-holiday-pay': { hourly: 'hourly' },
  'overtime-pay': { hourly: 'hourly' },
  'labor-cost': { wage: 'hourly', sales: 'monthlySales' },
  'required-customers': { sales: 'targetSales', spend: 'avgSpend', days: 'days', hours: 'openHours' },
  'hourly-sales': { sales: 'dailySales', hours: 'openHours', customers: 'dailyCustomers' },
  'seat-turnover': { sales: 'dailySales', hours: 'openHours', customers: 'dailyCustomers' },
  staffing: { open: 'openHours' },
  productivity: { sales: 'monthlySales', labor: 'labor' },
  'franchise-profit': { sales: 'monthlySales', food: 'foodRate', fee: 'feeRate', labor: 'labor', rent: 'rentTotal', royalty: 'royaltyRate', ad: 'adRate' },
  royalty: { sales: 'monthlySales', rate: 'royaltyRate', ad: 'adRate' },
  'delivery-fee': { amount: 'orderAmount', broker: 'broker', payment: 'payment', rider: 'rider' },
  'delivery-profit': { amount: 'orderAmount', food: 'orderFood', pack: 'deliveryPack', broker: 'broker', payment: 'payment', rider: 'rider' },
  'hall-vs-delivery': { food: 'orderFood', pack: 'deliveryPack', card: 'cardRate', broker: 'broker', payment: 'payment', rider: 'rider' },
  'min-order': { food: 'foodRate', pack: 'deliveryPack', broker: 'broker', payment: 'payment', rider: 'rider' },
  takeout: { food: 'orderFood', card: 'cardRate' },
  'startup-cost': { deposit: 'deposit' },
  payback: { invest: 'invest', deposit: 'deposit', profit: 'monthlyProfit' },
  rent: { sales: 'monthlySales' },
  'cash-flow': { income: 'monthlySales', expense: 'totalCost' },
  'working-capital': { fixed: 'fixedTotal', variable: 'variableRate' },
  'loan-interest': { principal: 'principal', rate: 'loanRate', months: 'loanMonths' },
  'loan-repayment': { principal: 'principal', rate: 'loanRate', months: 'loanMonths' },
};

/** 손익분기점·목표 매출: 칸 이름 → 공유 이름 */
const fixedMap: Record<string, string> = {
  rentType: 'rentType', rent: 'rent', rentRate: 'rentRate', mgmt: 'mgmt',
  electric: 'electric', water: 'water', gas: 'gas', waste: 'waste', internet: 'internet', extras: 'extras',
  laborMode: 'laborMode', labor: 'labor', openHours: 'openHours', ownerHours: 'ownerHours', ownerInclude: 'ownerInclude', ownerWage: 'ownerWage',
  ftCount: 'ftCount', ftPay: 'ftPay', ptCount: 'ptCount', ptWage: 'ptWage', ptHours: 'ptHours', ptDays: 'ptDays', burden: 'burden', accident: 'accident',
  variable: 'variableRate', days: 'days', spendMode: 'spendMode', spend: 'avgSpend', periodSales: 'monthlySales', receipts: 'receipts',
};
const isFixed = (slug: string) => slug === 'break-even' || slug === 'target-sales';
const mapOf = (slug: string): Record<string, string> =>
  isFixed(slug) ? { ...fixedMap, ...(slug === 'target-sales' ? { profit: 'targetProfit' } : {}) } : maps[slug] ?? {};

const num = (v?: string) => parseNumber(v ?? '') || 0;
const fmt = (n: number) => (Math.round(n * 100) / 100).toLocaleString('ko-KR');
const items = (list: [string, number][]) => JSON.stringify(list.filter(([, n]) => n > 0).map(([name, n]) => ({ name, amount: fmt(n) })));

const rentSum = (p: Pool) => num(p.rent) + num(p.mgmt);
const utilitySum = (p: Pool) => num(p.electric) + num(p.water) + num(p.gas);
const otherSum = (p: Pool) => num(p.waste) + num(p.internet) + sumItems(p.extras ?? '');

/** 저장한 값을 공유 자료에 반영한다. computed: 계산으로 나온 값(인건비, 객단가 등) */
export const merge = (pool: Pool, slug: string, raw: Raw, visible: string[], computed: Record<string, number | undefined> = {}): Pool => {
  const next = { ...pool };
  const set = (key: string, value: string) => { if (value) next[key] = value; else delete next[key]; };
  for (const [field, key] of Object.entries(mapOf(slug))) {
    if (!visible.includes(field)) continue;
    // 손익분기점·목표 매출은 지운 칸도 그대로 반영한다. 다른 계산기의 빈칸은 남겨 둔다
    if (isFixed(slug) || raw[field]) set(key, raw[field] ?? '');
  }
  for (const [key, n] of Object.entries(computed)) if (n !== undefined && Number.isFinite(n)) next[key] = fmt(n);
  if (isFixed(slug)) {
    // 항목별 금액이 새 기준이므로 합계로만 저장했던 값은 지운다
    ['rentTotal', 'utility', 'ads', 'depreciation', 'other', 'food', 'card', 'delivery', 'royalty'].forEach((k) => delete next[k]);
    if (raw.rentType !== 'rate') set('rentTotal', rentSum(next) ? fmt(rentSum(next)) : '');
    else set('rentTotal', next.mgmt ?? '');
  }
  if (slug === 'franchise-profit' && raw.rent && num(raw.rent) !== rentSum(next)) { next.rent = raw.rent; delete next.mgmt; next.rentType = 'fixed'; }
  if (slug === 'monthly-profit') {
    const map: Raw = { sales: 'monthlySales', days: 'days', avgSpend: 'avgSpend', labor: 'labor', rent: 'rentTotal', utility: 'utility', food: 'food', card: 'card', delivery: 'delivery', ads: 'ads', royalty: 'royalty', depreciation: 'depreciation', other: 'other', deliveryShare: 'deliveryShare' };
    for (const [field, key] of Object.entries(map)) if (raw[field]) next[key] = raw[field];
    if (raw.labor && raw.labor !== pool.labor) next.laborMode = 'direct';
    if (raw.avgSpend && raw.avgSpend !== pool.avgSpend) next.spendMode = 'direct';
    // 합계가 항목별 금액과 다르면 항목을 합계로 바꾼다. 같으면 항목을 그대로 둔다
    if (raw.rent && num(raw.rent) !== rentSum(pool)) { next.rent = raw.rent; delete next.mgmt; next.rentType = 'fixed'; }
    if (raw.utility && num(raw.utility) !== utilitySum(pool)) ['electric', 'water', 'gas'].forEach((k) => delete next[k]);
    const rest = num(raw.ads) + num(raw.depreciation) + num(raw.other);
    if ((raw.ads || raw.depreciation || raw.other) && rest !== otherSum(pool)) {
      delete next.waste; delete next.internet;
      next.extras = items([['광고비', num(raw.ads)], ['감가상각비', num(raw.depreciation)], ['기타 운영비', num(raw.other)]]);
    }
  }
  return next;
};

/** 공유 자료로 채울 수 있는 칸 */
export const fill = (pool: Pool, slug: string): Raw => {
  const out: Raw = {};
  const put = (field: string, value: string | undefined) => { if (value) out[field] = value; };
  if (slug === 'monthly-profit') {
    const map: Raw = { sales: 'monthlySales', days: 'days', avgSpend: 'avgSpend', labor: 'labor', food: 'food', card: 'card', delivery: 'delivery', royalty: 'royalty', deliveryShare: 'deliveryShare' };
    for (const [field, key] of Object.entries(map)) put(field, pool[key]);
    put('rent', pool.rentTotal ?? (rentSum(pool) ? fmt(rentSum(pool)) : ''));
    put('utility', utilitySum(pool) ? fmt(utilitySum(pool)) : pool.utility);
    if (pool.ads || pool.depreciation || pool.other) ['ads', 'depreciation', 'other'].forEach((k) => put(k, pool[k]));
    else put('other', otherSum(pool) ? fmt(otherSum(pool)) : '');
    return out;
  }
  for (const [field, key] of Object.entries(mapOf(slug))) put(field, pool[key]);
  if (isFixed(slug)) {
    // 월 순이익에서 합계로만 넣은 유틸리티는 추가 항목으로 보여 준다
    if (!utilitySum(pool) && num(pool.utility)) {
      const list = [...parseItems(pool.extras ?? ''), { name: '전기·가스·수도', amount: pool.utility }];
      out.extras = JSON.stringify(list);
      Object.assign(out, { electric: '', water: '', gas: '' });
    }
    if (out.labor && !pool.laborMode) out.laborMode = 'direct';
    if (out.spend && !out.receipts) out.spendMode = 'direct';
  }
  return out;
};

const book = () => read<Book>('shared', empty);
export const getShared = (): Pool => book()[getStore().id] ?? none;
export const saveShared = (slug: string, raw: Raw, visible: string[], computed?: Record<string, number | undefined>) =>
  write('shared', { ...book(), [getStore().id]: merge(getShared(), slug, raw, visible, computed) });
export const staffIds = ['openHours', 'ownerHours', 'ownerInclude', 'ownerWage', 'ftCount', 'ftPay', 'ptCount', 'ptWage', 'ptHours', 'ptDays', 'burden', 'accident'];
/** 첫 화면 손익계산서를 공유 자료에 반영한다. 손익계산서에서 지운 값은 함께 지운다 */
export const mergeStatement = (pool: Pool, prev: StatementForm, form: StatementForm, st: Statement | null): Pool => {
  const next = { ...pool };
  const costs = [...variableLines, ...fixedLines].map(([id]) => id as string);
  for (const id of costs) if (prev[id] && !form[id]) delete next[id];
  if (form.days) next.days = form.days;
  // 고정비: 한 달 금액 그대로
  for (const [id] of fixedLines) if (form[id]) next[id] = form[id];
  if (form.rent) next.rentType = 'fixed';
  if (form.laborMode === 'calc') {
    // 직원 정보도 함께 넘겨 손익분기점·목표 매출에서 같은 방식으로 계산한다
    next.laborMode = 'calc';
    for (const id of staffIds) if (form[id]) next[id] = form[id]; else if (prev[id]) delete next[id];
  } else if (form.labor) next.laborMode = 'direct';
  if (num(next.rent) + num(next.mgmt)) next.rentTotal = fmt(rentSum(next));
  if (form.ads || form.depreciation || form.other) next.extras = items([['광고비', num(next.ads)], ['감가상각비', num(next.depreciation)], ['기타 고정비', num(next.other)]]);
  else if (prev.ads || prev.depreciation || prev.other) delete next.extras;
  if (utilitySum(next)) delete next.utility;
  if (!st) return next;
  // 매출·영수증·변동비: 한 달 예상치
  const month = (v: number) => fmt(Math.round(v));
  next.monthlySales = month(st.month.sales);
  if (st.receipts !== null && st.avgSpend !== null) {
    next.receipts = month(st.receipts);
    next.avgSpend = month(st.avgSpend);
    next.spendMode = 'period';
  } else if (prev.receipts) { delete next.receipts; delete next.avgSpend; delete next.spendMode; }
  for (const x of st.variable) if (form[x.id]) next[x.id] = month(x.month);
  // 다른 계산기는 변동비를 %로 쓴다
  const rate = (amount: number) => fmt((amount / st.month.sales) * 100);
  const of = (id: string) => st.variable.find((x) => x.id === id)!.month;
  for (const [key, amount] of [['variableRate', st.month.variable], ['foodRate', of('food')], ['cardRate', of('card')], ['feeRate', of('card') + of('delivery')], ['royaltyRate', of('royalty')]] as const) {
    if (amount > 0) next[key] = rate(amount);
  }
  if (st.month.fixed) next.fixedTotal = month(st.month.fixed);
  next.totalCost = month(st.month.variable + st.month.fixed);
  next.monthlyProfit = month(Math.max(st.month.profit, 0));
  const perMonth = num(next.days);
  if (perMonth > 0) {
    next.dailySales = month(st.month.sales / perMonth);
    if (st.receipts !== null) next.dailyCustomers = month(st.receipts / perMonth);
  }
  return next;
};
export const saveStatement = (prev: StatementForm, form: StatementForm, st: Statement | null) =>
  write('shared', { ...book(), [getStore().id]: mergeStatement(getShared(), prev, form, st) });
export const useShared = () => useSyncExternalStore(subscribe, getShared);
