// 첫 화면의 이번 달 손익계산서. 기간 실적을 입력하면 한 달 예상치로 바꾼다
import { costsOf } from '../lib/costForm';
import { parseNumber } from './format';
import { parseItems } from './items';

/** 기간 동안의 금액을 넣는 칸(매출에 따라 변하는 값) */
export const variableLines = [['food', '식재료비'], ['card', '카드 수수료'], ['delivery', '배달 수수료'], ['royalty', '로열티']] as const;
/** 손익계산서에서 '입력 기간에 쓴 금액'으로 받는 유틸리티 칸.
 * 1일 비용(금액 ÷ 기간 중 영업일수) × 월 영업일수 = 금액 × (그 달 일수 ÷ 입력 일수) */
export const utilityLines = [['electric', '전기요금'], ['water', '수도요금'], ['gas', '가스요금'], ['waste', '음식물쓰레기 처리비'], ['internet', '인터넷요금']] as const;
export type StatementForm = Record<string, string> & { start: string; end: string; days: string };

const DAY = 86_400_000;
const utc = (d: string) => Date.parse(`${d}T00:00:00Z`);

/** 입력 기간의 일수와 그 달의 일수. 날짜가 잘못되면 null */
export const periodOf = (start: string, end: string) => {
  const a = utc(start), b = utc(end);
  if (!Number.isFinite(a) || !Number.isFinite(b) || b < a) return null;
  const d = new Date(a);
  const monthDays = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  return { days: Math.round((b - a) / DAY) + 1, monthDays };
};

export const supplyOf = (sales: number, vat?: string) => (vat === 'incl' ? sales / 1.1 : sales);

export const statement = (form: StatementForm) => {
  const period = periodOf(form.start, form.end);
  const n = (k: string) => parseNumber(form[k] ?? '') || 0;
  // 부가세 포함 금액이면 1/11을 뺀 공급가액으로 손익을 계산한다
  const sales = supplyOf(n('sales'), form.vat);
  if (!period || !(sales > 0)) return null;
  // 한 달 예상 = 기간 값 × (그 달 일수 ÷ 입력 일수)
  const factor = period.monthDays / period.days;
  const monthSales = sales * factor;
  const costs = costsOf(form);
  const variable = [
    ...variableLines.map(([id, label]) => ({ id: id as string, label: label as string, period: n(id), month: n(id) * factor })),
    // 수수료 방식 임대료는 매출에 비례하는 변동비
    { id: 'rentFee', label: '임대 수수료', period: (sales * costs.rentRate) / 100, month: (monthSales * costs.rentRate) / 100 },
  ];
  const monthly = (id: string, label: string, month: number) => ({ id, label, period: month / factor, month });
  const fixed = [
    monthly('rent', '임대료', costs.rent), monthly('mgmt', '관리비', costs.mgmt),
    ...utilityLines.map(([id, label]) => monthly(id, label, n(id) * factor)),
    ...parseItems(form.extras).map((x, i) => monthly(`extra${i}`, x.name || '추가 항목', parseNumber(x.amount) || 0)),
    monthly('labor', '인건비', costs.labor),
  ];
  const sum = (list: { period: number; month: number }[], k: 'period' | 'month') => list.reduce((s, x) => s + x[k], 0);
  const total = (k: 'period' | 'month') => {
    const revenue = k === 'period' ? sales : sales * factor;
    const v = sum(variable, k), f = sum(fixed, k);
    return { sales: revenue, variable: v, gross: revenue - v, fixed: f, profit: revenue - v - f };
  };
  const receipts = n('receipts'), month = total('month');
  const rate = month.variable / month.sales;
  const bep = rate < 1 ? month.fixed / (1 - rate) : null;
  return {
    ...period, factor, variable, fixed, actual: total('period'), month,
    receipts: receipts > 0 ? receipts * factor : null,
    avgSpend: receipts > 0 ? sales / receipts : null,
    margin: (month.profit / month.sales) * 100,
    bep,
  };
};
export type Statement = NonNullable<ReturnType<typeof statement>>;
