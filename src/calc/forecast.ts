// 1일·일주일·한 달 매출로 월 예상 매출을 낸다
import { WEEKS } from './staff';

export type Period = 'day' | 'week' | 'month';
export const periods: { value: Period; label: string }[] = [{ value: 'day', label: '1일' }, { value: 'week', label: '일주일' }, { value: 'month', label: '한 달' }];

/** 매출·고객수·객단가 중 둘을 넣으면 나머지를 계산한다. 셋 다 넣으면 매출과 고객수를 우선한다 */
export const forecast = (period: Period, sales: number, customers: number, spend: number, days: number) => {
  const s = sales > 0 ? sales : customers > 0 && spend > 0 ? customers * spend : 0;
  const c = customers > 0 ? customers : s > 0 && spend > 0 ? s / spend : 0;
  const times = period === 'day' ? days : period === 'week' ? WEEKS : 1;
  if (!(s > 0) || !(times > 0)) return null;
  return { monthlySales: s * times, monthlyCustomers: c > 0 ? c * times : null, avgSpend: c > 0 ? s / c : spend > 0 ? spend : null };
};
