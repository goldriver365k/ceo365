// 계산기끼리 같은 자료를 함께 쓴다. '결과 저장'한 값을 매장별로 모아 두고, 다른 계산기의 빈칸을 채운다.
import { parseNumber } from '../calc/format';
import { legacyCosts, ptMonthly } from '../calc/legacyCosts';
import { costIds } from './costForm';
import { periodOf, utilityLines, variableLines, type Statement, type StatementForm } from '../calc/statement';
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
  'working-capital': { fixed: 'fixedTotal', variable: 'totalVariableRate' },
  'loan-interest': { principal: 'principal', rate: 'loanRate', months: 'loanMonths' },
  'loan-repayment': { principal: 'principal', rate: 'loanRate', months: 'loanMonths' },
};

/** 고정비·인건비 칸은 화면이 달라도 같은 이름 */
const costMap = Object.fromEntries(['rentType', 'rent', 'rentRate', 'mgmt', 'electric', 'water', 'gas', 'waste', 'internet', 'extras', 'laborMode', 'labor', 'openHours', 'ownerHours', 'ownerInclude', 'ownerWage', 'ftCount', 'ftPay', 'ptCount', 'ptWage', 'ptMonthHours', 'burden', 'accident'].map((k) => [k, k]));
const fixedMap: Record<string, string> = { ...costMap, variable: 'variableRate', days: 'days', spendMode: 'spendMode', spend: 'avgSpend', periodSales: 'monthlySales', receipts: 'receipts' };
const profitMap: Record<string, string> = { ...costMap, sales: 'monthlySales', days: 'days', avgSpend: 'avgSpend', food: 'food', card: 'card', delivery: 'delivery', royalty: 'royalty', deliveryShare: 'deliveryShare' };
const isFixed = (slug: string) => slug === 'break-even' || slug === 'target-sales';
const mapOf = (slug: string): Record<string, string> =>
  isFixed(slug) ? { ...fixedMap, ...(slug === 'target-sales' ? { profit: 'targetProfit' } : {}) } : slug === 'monthly-profit' ? profitMap : maps[slug] ?? {};

const num = (v?: string) => parseNumber(v ?? '') || 0;
const fmt = (n: number) => (Math.round(n * 100) / 100).toLocaleString('ko-KR');

const rentSum = (p: Pool) => (p.rentType === 'rate' ? 0 : num(p.rent)) + num(p.mgmt);

/** 저장한 값을 공유 자료에 반영한다. computed: 계산으로 나온 값(인건비, 객단가 등) */
export const merge = (pool: Pool, slug: string, raw: Raw, visible: string[], computed: Record<string, number | undefined> = {}): Pool => {
  const next = { ...ptMonthly(pool) };
  const set = (key: string, value: string) => { if (value) next[key] = value; else delete next[key]; };
  for (const [field, key] of Object.entries(mapOf(slug))) {
    if (!visible.includes(field)) continue;
    // 고정비·인건비 칸과 손익분기점·목표 매출은 지운 칸도 반영한다. 그 밖의 빈칸은 남겨 둔다
    if (isFixed(slug) || (slug === 'monthly-profit' && field in costMap) || raw[field]) set(key, raw[field] ?? '');
  }
  for (const [key, n] of Object.entries(computed)) if (n !== undefined && Number.isFinite(n)) next[key] = fmt(n);
  if (isFixed(slug) || slug === 'monthly-profit') {
    delete next.utility;
    set('rentTotal', rentSum(next) ? fmt(rentSum(next)) : '');
  }
  if (isFixed(slug)) {
    // 변동비율을 바꿨으면 예전 비율의 금액은 지운다
    if (next.variableRate !== pool.variableRate) ['food', 'card', 'delivery', 'royalty'].forEach((k) => delete next[k]);
    set('totalVariableRate', num(next.variableRate) ? fmt(num(next.variableRate) + (next.rentType === 'rate' ? num(next.rentRate) : 0)) : '');
  }
  if (slug === 'monthly-profit') {
    if (raw.avgSpend && raw.avgSpend !== pool.avgSpend) next.spendMode = 'direct';
  }
  if (slug === 'franchise-profit' && raw.rent && num(raw.rent) !== rentSum(next)) { next.rent = raw.rent; delete next.mgmt; next.rentType = 'fixed'; next.rentTotal = raw.rent; }
  return next;
};

/** 공유 자료로 채울 수 있는 칸 */
export const fill = (saved: Pool, slug: string): Raw => {
  const pool = ptMonthly(saved);
  const out: Raw = {};
  const put = (field: string, value: string | undefined) => { if (value) out[field] = value; };
  for (const [field, key] of Object.entries(mapOf(slug))) put(field, pool[key]);
  if (isFixed(slug) || slug === 'monthly-profit') {
    // 예전에 합계로만 저장한 유틸리티는 추가 항목으로 보여 준다
    if (num(pool.utility) && !(num(pool.electric) + num(pool.water) + num(pool.gas))) out.extras = legacyCosts({ extras: pool.extras ?? '', utility: pool.utility }).extras;
    if (out.labor && !pool.laborMode) out.laborMode = 'direct';
    if (out.spend && !out.receipts) out.spendMode = 'direct';
  }
  return out;
};

const book = () => read<Book>('shared', empty);
export const getShared = (): Pool => book()[getStore().id] ?? none;
export const saveShared = (slug: string, raw: Raw, visible: string[], computed?: Record<string, number | undefined>) =>
  write('shared', { ...book(), [getStore().id]: merge(getShared(), slug, raw, visible, computed) });
/** 손익계산서의 유틸리티(기간 금액)와 계산기의 유틸리티(한 달 금액)를 서로 바꾼다.
 * 반올림 때문에 값이 조금씩 밀리지 않게, 같은 값을 가리키면 원래 값을 그대로 둔다 */
export const utilityToMonth = (form: StatementForm, pool: Pool): Pool => {
  const next = { ...pool };
  const period = periodOf(form.start, form.end);
  if (!period) return next;
  const factor = period.monthDays / period.days;
  for (const [id] of utilityLines) {
    if (!form[id]) delete next[id];
    else if (Math.round(num(next[id]) / factor) !== num(form[id])) next[id] = fmt(Math.round(num(form[id]) * factor));
  }
  return next;
};
/** 저장해 둔 손익계산서 값이 한 달 금액과 맞으면 그대로, 계산기에서 바뀌었으면 기간 금액으로 바꿔 가져온다 */
export const utilityToPeriod = (saved: string | undefined, monthly: string | undefined, factor: number): string => {
  if (!monthly) return '';
  if (saved && (saved === monthly || Math.round(num(saved) * factor) === num(monthly))) return saved;
  return fmt(Math.round(num(monthly) / factor));
};
/** 첫 화면 손익계산서를 공유 자료에 반영한다. 손익계산서에서 지운 값은 함께 지운다 */
export const mergeStatement = (pool: Pool, prev: StatementForm, form: StatementForm, st: Statement | null): Pool => {
  const next = { ...ptMonthly(pool) };
  const set = (key: string, value: string | undefined) => { if (value) next[key] = value; else delete next[key]; };
  // 고정비·인건비: 첫 화면은 공유 자료를 불러와 보여 주므로 그대로 덮어쓴다
  for (const id of costIds) if (!utilityLines.some(([u]) => u === id)) set(id, form[id]);
  const utilities = utilityToMonth(form, next);
  for (const [id] of utilityLines) set(id, utilities[id]);
  delete next.utility;
  for (const [id] of variableLines) if (prev[id] && !form[id]) delete next[id];
  if (form.days) next.days = form.days;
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
  // 다른 계산기는 변동비를 %로 쓴다. 임대 수수료는 손익분기점에서 따로 더한다
  const rate = (amount: number) => fmt((amount / st.month.sales) * 100);
  const of = (id: string) => st.variable.find((x) => x.id === id)!.month;
  const goods = st.month.variable - of('rentFee');
  for (const [key, amount] of [['variableRate', goods], ['totalVariableRate', st.month.variable], ['foodRate', of('food')], ['cardRate', of('card')], ['feeRate', of('card') + of('delivery')], ['royaltyRate', of('royalty')]] as const) {
    if (amount > 0) next[key] = rate(amount);
  }
  const rentTotal = st.fixed.filter((x) => x.id === 'rent' || x.id === 'mgmt').reduce((s, x) => s + x.month, of('rentFee'));
  set('rentTotal', rentTotal ? month(rentTotal) : '');
  set('fixedTotal', st.month.fixed ? month(st.month.fixed) : '');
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
/** 손익계산서가 넘긴 자료를 모두 뺀다. 시급·메뉴 가격처럼 손익계산서와 무관한 값은 남긴다 */
export const clearFromPool = (pool: Pool): Pool => {
  const mine = new Set<string>([
    ...costIds, ...variableLines.map((l) => l[0]), 'utility', 'days', 'monthlySales', 'receipts', 'avgSpend', 'spendMode',
    'variableRate', 'totalVariableRate', 'foodRate', 'cardRate', 'feeRate', 'royaltyRate',
    'rentTotal', 'fixedTotal', 'totalCost', 'monthlyProfit', 'dailySales', 'dailyCustomers',
  ]);
  return Object.fromEntries(Object.entries(pool).filter(([k]) => !mine.has(k)));
};
export const clearStatement = () => {
  const home = { ...read<Record<string, unknown>>('home', {}) };
  delete home[getStore().id];
  return write('home', home) && write('shared', { ...book(), [getStore().id]: clearFromPool(getShared()) });
};
export const useShared = () => useSyncExternalStore(subscribe, getShared);
/** 예전에 저장한 손익계산서를 열면 유틸리티를 한 번만 한 달 금액으로 바꿔 넘긴다 */
export const saveUtilities = (form: StatementForm) =>
  write('shared', { ...book(), [getStore().id]: utilityToMonth(form, getShared()) });
