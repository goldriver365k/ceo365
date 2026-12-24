import { incomeTaxBrackets, type YearStandard } from '../data/standards';
import { CalcError } from './types';

export const pct = (part: number, whole: number) => (whole === 0 ? NaN : (part / whole) * 100);
/** 원 단위 아래 10원 미만 절사(보험료·세금) */
export const floor10 = (n: number) => Math.floor(n / 10 + 1e-7) * 10;
export const ceil = (n: number) => Math.ceil(n - 1e-9);

/** 손익분기 매출 = 고정비 ÷ (1 − 변동비율) */
export const breakEvenSales = (fixed: number, variableRatePct: number) => {
  if (variableRatePct >= 100) throw new CalcError('변동비율이 100% 이상이면 아무리 많이 팔아도 손익분기점에 도달할 수 없습니다. 판매가격이나 원가를 먼저 조정해 주세요.');
  return fixed / (1 - variableRatePct / 100);
};

export const incomeTax = (taxable: number) => {
  if (taxable <= 0) return { tax: 0, rate: 0 };
  const b = incomeTaxBrackets.find((x) => taxable <= x.upTo)!;
  return { tax: floor10((taxable * b.rate) / 100 - b.deduction), rate: b.rate };
};

export interface InsuranceOptions {
  unemploymentRate: number;
  stabilityRate: number;
  accidentRate: number;
  pension: boolean;
  health: boolean;
  employment: boolean;
}

/** 월 보수(비과세 제외) 기준 4대보험료 */
export const insurance = (pay: number, std: YearStandard, o: InsuranceOptions) => {
  const pensionBase = pay > 0 ? Math.min(Math.max(Math.floor(pay / 1000) * 1000, std.pension.floor), std.pension.ceiling) : 0;
  const pensionHalf = o.pension ? floor10((pensionBase * std.pension.total) / 200) : 0;
  const healthHalf = o.health ? floor10((pay * std.health.total) / 200) : 0;
  const careHalf = o.health ? floor10((pay * std.longTermCareOfIncome) / 200) : 0;
  const empHalf = o.employment ? floor10((pay * o.unemploymentRate) / 200) : 0;
  const stability = o.employment ? floor10((pay * o.stabilityRate) / 100) : 0;
  const accident = floor10((pay * o.accidentRate) / 100);
  const employee = pensionHalf + healthHalf + careHalf + empHalf;
  const employer = pensionHalf + healthHalf + careHalf + empHalf + stability + accident;
  return { pension: pensionHalf, health: healthHalf, care: careHalf, employment: empHalf, stability, accident, employee, employer };
};

export const loanAnnuity = (principal: number, annualRatePct: number, months: number) => {
  const r = annualRatePct / 1200;
  return r === 0 ? principal / months : (principal * r) / (1 - (1 + r) ** -months);
};
