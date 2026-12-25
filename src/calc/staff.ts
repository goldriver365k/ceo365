// 점주·정규직·아르바이트 정보로 월 인건비를 추정한다
import type { YearStandard } from '../data/standards';
import { insurance } from './common';

export const WEEKS = 365 / 7 / 12;
/** 주 15시간 이상이면 지급 (주 40시간 한도) */
export const holidayHours = (weekly: number) => (weekly >= 15 ? (Math.min(weekly, 40) / 40) * 8 : 0);

export interface StaffInput {
  days: number; openHours: number;
  ownerHours: number; ownerInclude: boolean; ownerWage: number;
  ftCount: number; ftPay: number;
  ptCount: number; ptWage: number; ptHours: number; ptDays: number;
  burden: boolean; accidentRate: number;
}

export const staffCost = (s: StaffInput, std: YearStandard) => {
  const employerCost = (pay: number) =>
    insurance(pay, std, { unemploymentRate: std.employment.unemployment, stabilityRate: 0.25, accidentRate: s.accidentRate, pension: true, health: true, employment: true }).employer + pay / 12;
  const owner = s.ownerInclude ? s.ownerHours * s.days * (s.ownerWage || std.minimumWage) : 0;
  const ft = s.ftCount * s.ftPay;
  const weekly = s.ptHours * s.ptDays;
  const ptEach = Math.ceil((weekly + holidayHours(weekly)) * WEEKS - 1e-9) * (s.ptWage || std.minimumWage);
  const pt = s.ptCount * ptEach;
  // 4대보험(사업주분)·퇴직금 적립. 주 15시간 미만 아르바이트는 제외
  const burden = s.burden ? (s.ftPay > 0 ? s.ftCount * employerCost(s.ftPay) : 0) + (weekly >= 15 ? s.ptCount * employerCost(ptEach) : 0) : 0;
  const workedHours = s.ownerHours * s.days + s.ftCount * std.monthlyHours + s.ptCount * weekly * WEEKS;
  const openMonthly = s.openHours * s.days;
  return { owner, ft, pt, burden, total: owner + ft + pt + burden, headcount: openMonthly > 0 ? workedHours / openMonthly : null };
};
