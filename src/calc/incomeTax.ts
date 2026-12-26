import { TABLE_END, tableText, taxAt10m } from '../data/withholdingTable';
import { childCredit } from '../data/standards';
import { floor10 } from './common';

const rows = tableText.split('\n').map((line) => line.split(' ').map(Number));

/** 10,000천원 초과 구간 계산식 (별표 2) */
const over10m = (pay: number) => {
  const part = (from: number) => pay - from;
  if (pay <= 14_000_000) return (part(10_000_000) * 98 * 35) / 10_000 + 25_000;
  if (pay <= 28_000_000) return 1_397_000 + (part(14_000_000) * 98 * 38) / 10_000;
  if (pay <= 30_000_000) return 6_610_600 + (part(28_000_000) * 98 * 40) / 10_000;
  if (pay <= 45_000_000) return 7_394_600 + (part(30_000_000) * 40) / 100;
  if (pay <= 87_000_000) return 13_394_600 + (part(45_000_000) * 42) / 100;
  return 31_034_600 + (part(87_000_000) * 45) / 100;
};

/** 간이세액표의 세액. pay = 비과세를 뺀 월급여(원), family = 본인 포함 공제대상가족 수(1~11) */
export const tableTax = (pay: number, family: number) => {
  const col = family - 1;
  if (pay >= TABLE_END * 1000) return taxAt10m[col] + (pay > TABLE_END * 1000 ? over10m(pay) : 0);
  const thousand = pay / 1000;
  let lo = 0, hi = rows.length - 1;
  if (thousand < rows[0][0]) return 0;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (rows[mid][0] <= thousand) lo = mid;
    else hi = mid - 1;
  }
  return rows[lo][col + 1] ?? 0;
};

/** 8~20세 자녀 공제, 선택 비율(80·100·120%), 소액부징수를 적용한 월 근로소득세와 지방소득세 */
export const monthlyIncomeTax = (pay: number, family: number, children: number, ratio: number) => {
  const credit = children <= 0 ? 0 : children === 1 ? childCredit.one : childCredit.two + (children - 2) * childCredit.more;
  let tax = floor10((Math.max(0, tableTax(pay, family) - credit) * ratio) / 100);
  if (tax < 1000) tax = 0;
  return { tax, local: floor10(tax / 10) };
};
