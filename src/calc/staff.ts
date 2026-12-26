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
  ptCount: number; ptWage: number; ptMonthHours: number; // 아르바이트 전원의 월 총 근무시간
  burden: boolean; accidentRate: number;
}

export const staffCost = (s: StaffInput, std: YearStandard) => {
  const employerCost = (pay: number) =>
    insurance(pay, std, { unemploymentRate: std.employment.unemployment, stabilityRate: 0.25, accidentRate: s.accidentRate, pension: true, health: true, employment: true }).employer + pay / 12;
  const owner = s.ownerInclude ? s.ownerHours * s.days * (s.ownerWage || std.minimumWage) : 0;
  const ft = s.ftCount * s.ftPay;
  // 월 총 근무시간을 인원으로 똑같이 나눠 1인당 주휴수당·4대보험을 판단한다 (급여 계산기의 간편 계산과 같은 식)
  const count = s.ptCount || (s.ptMonthHours > 0 ? 1 : 0);
  const hoursEach = count > 0 ? s.ptMonthHours / count : 0;
  const weekly = hoursEach / WEEKS;
  const wage = s.ptWage || std.minimumWage;
  const ptEach = Math.round(hoursEach * wage) + Math.round(holidayHours(weekly) * WEEKS * wage);
  const pt = count * ptEach;
  // 4대보험(사업주분)·퇴직금 적립. 주 15시간 미만 아르바이트는 제외
  const burden = s.burden ? (s.ftPay > 0 ? s.ftCount * employerCost(s.ftPay) : 0) + (weekly >= 15 ? count * employerCost(ptEach) : 0) : 0;
  const workedHours = s.ownerHours * s.days + s.ftCount * std.monthlyHours + s.ptMonthHours;
  const openMonthly = s.openHours * s.days;
  return { owner, ft, pt, burden, total: owner + ft + pt + burden, headcount: openMonthly > 0 ? workedHours / openMonthly : null };
};
