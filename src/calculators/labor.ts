import { floor10, insurance, pct } from '../calc/common';
import { monthlyIncomeTax } from '../calc/incomeTax';
import { holidayHours, WEEKS } from '../calc/staff';
import { CalcError, type Calculator, type Field, type Values, type Ctx, type Raw, type Result } from '../calc/types';
import { businessWithholding, employerStabilityRates } from '../data/standards';
import { f1, main, num, pc, r, rn, rp, select, w, won } from './fields';

const hourly = () => won('hourly', '시급', 10700, { positive: true, help: '최저임금 이상인지 함께 확인해 드립니다.' });
const minNote = (wage: number, { std }: Ctx) =>
  wage < std.minimumWage ? [`⚠ 입력한 시급이 ${std.year}년 최저임금 ${w(std.minimumWage)}보다 낮습니다.`] : [];
const isMonthly = (raw: Raw) => raw.payType === 'monthly';
const isHourly = (raw: Raw) => raw.payType !== 'monthly';
const isByWeeks = (raw: Raw) => isHourly(raw) && raw.mode === 'weeks';
const isInsured = (raw: Raw) => raw.deduction !== 'withholding';
const size = () => select('size', '사업장 규모(상시근로자)', [{ value: '5', label: '5인 이상' }, { value: '4', label: '5인 미만' }]);

const override = (id: string, label: string, example: string): Field =>
  pc(id, label, 0, { optional: true, example, help: '비워두면 선택한 연도의 기준을 적용합니다.' });
const rate = (v: Values, id: string, fallback: number) => (v.has(id) ? v.n(id) : fallback);

export const laborCalculators: Record<string, Calculator> = {
  wage: {
    usesYear: true,
    fields: [
      { ...select('payType', '급여 형태', [{ value: 'monthly', label: '월급제 (직원)' }, { value: 'hourly', label: '시간제 (알바)' }]), buttons: true, initial: 'hourly', example: 'hourly' },
      won('salary', '월급여(세전)', 2500000, { positive: true, showIf: isMonthly }),
      { ...hourly(), showIf: isHourly },
      num('hours', '하루 근로시간', '시간', 8, { positive: true, max: 24, showIf: (raw) => isHourly(raw) && raw.mode !== 'weeks', help: '휴게시간은 빼고 입력하세요.' }),
      select('mode', '근무일 입력 방식', [{ value: 'week', label: '주 근무일수' }, { value: 'month', label: '월 근무일수' }, { value: 'weeks', label: '주별 근무시간 (매주 다를 때)' }], { showIf: isHourly }),
      num('days', '주 근무일수', '일', 5, { positive: true, max: 7, showIf: (raw) => isHourly(raw) && raw.mode !== 'month' && raw.mode !== 'weeks' }),
      num('workDays', '월 근무일수', '일', 22, { positive: true, max: 31, showIf: (raw) => isHourly(raw) && raw.mode === 'month', help: '이번 달에 실제 일한 날수' }),
      ...[1, 2, 3, 4].map((n) => num(`week${n}`, `${n}주차 소정근로시간`, '시간', [12, 18, 10, 20][n - 1], { max: 80, showIf: isByWeeks, ...(n === 1 ? { help: '근로계약상 정한 시간. 휴게·연장근로시간은 뺍니다. 일한 지 4주가 안 되면 남은 칸은 비워 두세요.' } : { optional: true }) })),
      num('week5', '5주차 소정근로시간', '시간', 0, { optional: true, example: '', max: 80, showIf: isByWeeks, help: '이번 달 급여에 5주차가 있을 때만 입력하세요. 4주 평균에는 넣지 않습니다.' }),
      select('holidayPay', '주휴수당', [{ value: 'include', label: '포함' }, { value: 'exclude', label: '불포함' }], { showIf: isHourly }),
      num('holidayWeeks', '개근한 주 수', '주', 4, { optional: true, max: 5, showIf: (raw) => isHourly(raw) && (raw.mode === 'month' || raw.mode === 'weeks') && raw.holidayPay !== 'exclude', help: '주휴수당은 개근한 주에만 줍니다. 비워두면 모두 개근한 것으로 봅니다.' }),
      select('deduction', '공제 방식', [{ value: 'insurance', label: '4대보험' }, { value: 'withholding', label: '3.3% 원천징수' }]),
      won('nonTaxable', '비과세 금액(식대 등)', 0, { optional: true, example: '', showIf: isInsured, help: '월급에 들어 있는 비과세 금액. 보험료 계산에서 뺍니다.' }),
      num('family', '공제대상가족 수(본인 포함)', '명', 1, { positive: true, optional: true, initial: '1', max: 11, showIf: isInsured, help: '본인·배우자 포함. 혼자면 1명' }),
      num('children', '그중 8~20세 자녀 수', '명', 0, { optional: true, max: 10, showIf: isInsured }),
      select('taxRatio', '소득세 원천징수 비율', [{ value: '100', label: '100% (기본)' }, { value: '80', label: '80%' }, { value: '120', label: '120%' }], { showIf: isInsured }),
    ],
    compute: (v, ctx) => {
      const { std } = ctx;
      const monthlyPaid = v.s('payType') === 'monthly';
      const withHoliday = v.s('holidayPay') !== 'exclude';
      const insights: string[] = [];
      const before: Result[] = [];
      let holidayResult: Result | undefined;
      let gross: number, weekly = 40;

      if (monthlyPaid) {
        gross = v.n('salary');
        before.push(r('연봉 환산', gross * 12));
        insights.push('월급에는 주휴수당이 이미 포함된 것으로 봅니다.');
        if (gross < std.minimumWage * std.monthlyHours) insights.push(`⚠ 주 40시간 근무라면 ${std.year}년 최저임금 월 환산액 ${w(std.minimumWage * std.monthlyHours)}보다 낮습니다.`);
      } else {
        const wage = v.n('hourly'), byWeeks = v.s('mode') === 'weeks', h = byWeeks ? 0 : v.n('hours');
        insights.push(...minNote(wage, ctx));
        const overtimeNote = '1일 8시간 또는 주 40시간 초과분의 가산수당은 연장근로수당 계산기로 따로 확인하세요.';
        let holiday: number;
        let longWeek = false;
        if (byWeeks) {
          // 지급 대상은 4주 평균 주 15시간 이상(근로기준법 제18조), 주휴시간도 그 평균으로 계산한다
          const list = [1, 2, 3, 4, 5].map((n) => v.n(`week${n}`));
          const total = list.reduce((a, b) => a + b, 0);
          if (total <= 0) throw new CalcError('주별 근로시간을 입력하세요.');
          // 4주 미만이면 일한 기간의 평균(제18조③). 빈 칸은 아직 일하지 않은 주, 0은 근무 없는 주
          const period = [1, 2, 3, 4].filter((n) => v.has(`week${n}`)).length;
          weekly = (total - list[4]) / period;
          longWeek = list.some((x) => x > 40);
          const worked = list.filter((x) => x > 0).length;
          const weeks = v.has('holidayWeeks') ? v.n('holidayWeeks') : worked;
          if (weeks > worked) throw new CalcError('개근한 주 수가 근무한 주 수보다 많습니다.');
          holiday = withHoliday ? holidayHours(weekly) * weeks * wage : 0;
          const base = total * wage;
          gross = base + holiday;
          if (holiday > 0) insights.push(`${period}주 평균 주 ${f1(weekly)}시간이라 개근한 1주마다 ${w(holidayHours(weekly) * wage)}, ${f1(weeks)}주분을 더했습니다.`);
          holidayResult = r('주휴수당', holiday);
          before.push(r('근무한 시간분', base), rn('4주 평균 주 근로시간', weekly, '시간'), rn('총 근무시간', total, '시간'));
        } else if (v.s('mode') === 'month') {
          // 실제 근무일 기준. 달력의 한 달은 4주보다 길어, 주 평균은 (365÷7÷12)주로 나눠 추정한다
          const workDays = v.n('workDays');
          weekly = (h * workDays) / WEEKS;
          const weeks = v.has('holidayWeeks') ? v.n('holidayWeeks') : 4;
          holiday = withHoliday ? holidayHours(weekly) * weeks * wage : 0;
          const base = workDays * h * wage;
          gross = base + holiday;
          if (holiday > 0) insights.push(`주휴수당 ${f1(weeks)}주분을 포함했습니다. 개근한 주에만 지급하므로 실제 주 수를 확인하세요.`);
          insights.push('지급 대상은 4주 평균 주 15시간 이상인지로 판단합니다. 주마다 시간이 다르면 "주별 근무시간"으로 입력하세요.');
          holidayResult = r('주휴수당', holiday);
          before.push(r('근무한 시간분', base), r('일급', wage * h), rn('총 근무시간', workDays * h, '시간'));
        } else {
          weekly = h * v.n('days');
          const hoursOf = (perWeek: number) => Math.ceil(perWeek * WEEKS - 1e-9);
          const paidWeekly = weekly + (withHoliday ? holidayHours(weekly) : 0);
          const monthlyHours = hoursOf(paidWeekly);
          gross = monthlyHours * wage;
          holiday = gross - hoursOf(weekly) * wage;
          if (holiday > 0) insights.push(`주휴시간 ${f1(holidayHours(weekly))}시간을 포함해 월 ${monthlyHours}시간분입니다.`);
          holidayResult = r('주휴수당', holiday);
          before.push(r('일급', wage * h), r(withHoliday ? '주급(주휴 포함)' : '주급', paidWeekly * wage), r('연봉 환산', gross * 12), rn('월 유급시간', monthlyHours, '시간'));
        }
        if (weekly < 15) insights.push('주 15시간 미만이라 주휴수당은 없습니다.');
        else if (!withHoliday) insights.push('⚠ 주 15시간 이상 일하고 개근하면 주휴수당을 지급해야 합니다.');
        if (h > 8 || weekly > 40 || longWeek) insights.push(overtimeNote);
      }

      const deductions: Result[] = [];
      let total: number;
      if (v.s('deduction') === 'withholding') {
        const tax = floor10((gross * businessWithholding.incomeRate) / 100);
        const local = floor10((tax * businessWithholding.localOfIncomeTax) / 100);
        total = tax + local;
        deductions.push(r('사업소득세(3%)', tax), r('지방소득세(0.3%)', local));
        insights.push('3.3%는 사업소득(프리랜서)에 적용합니다. 지시를 받아 일하는 직원은 근로자로 보아 4대보험 대상이 될 수 있으니 계약 형태를 확인하세요.');
      } else {
        // 시급제 주 15시간 미만은 국민연금·건강보험 가입 제외로 본다
        const short = !monthlyPaid && weekly < 15;
        const base = Math.max(0, gross - v.n('nonTaxable'));
        const i = insurance(base, std, { unemploymentRate: std.employment.unemployment, stabilityRate: 0, accidentRate: 0, pension: !short, health: !short, employment: true });
        const family = v.has('family') ? v.n('family') : 1;
        const children = v.n('children');
        if (!Number.isInteger(family) || !Number.isInteger(children)) throw new CalcError('가족 수와 자녀 수는 정수로 입력하세요.');
        if (children >= family) throw new CalcError('자녀 수는 본인을 포함한 공제대상가족 수보다 적어야 합니다.');
        const t = monthlyIncomeTax(base, family, children, Number(v.s('taxRatio')) || 100);
        total = i.employee + t.tax + t.local;
        deductions.push(r('국민연금', i.pension), r('건강보험', i.health), r('장기요양', i.care), r('고용보험', i.employment), r('근로소득세', t.tax), r('지방소득세', t.local));
        if (short) insights.push('주 15시간 미만은 국민연금·건강보험을 빼고 계산했습니다. 고용보험은 3개월 미만으로 일하면 제외될 수 있습니다.');
        insights.push('근로소득세는 간이세액표 기준의 매달 원천징수액입니다. 최종 세금은 연말정산에서 정산합니다.');
        if (std.employment.note) insights.push(std.employment.note);
      }

      return {
        results: [main('실지급액', gross - total), r('세전 지급액', gross), ...(holidayResult ? [holidayResult] : []), r('공제 합계', total), ...deductions, ...before],
        insights,
      };
    },
    formula: [
      '실지급액 = 세전 지급액 − 공제 합계',
      '주 근무일수: 세전 = 시급 × 월 유급시간(주 근로+주휴시간 × 365÷7÷12, 올림)',
      '월 근무일수: 세전 = 시급 × (근무일수 × 하루 근로시간 + 주휴시간 × 개근한 주 수), 주 평균 = 월 근로시간 ÷ (365÷7÷12)',
      '주별 근무시간: 세전 = 시급 × (주별 시간 합계 + 주휴시간 × 개근한 주 수), 주 평균 = 1~4주 합계 ÷ 4 (4주 미만이면 일한 주 수)',
      '1주 주휴수당 = 주 소정근로시간(4주 평균, 40시간 한도) ÷ 40 × 8 × 시급, 15시간 이상일 때',
      '4대보험: 근로자 부담분(국민연금·건강·장기요양·고용보험), 항목별 10원 미만 절사',
      '근로소득세: 간이세액표(비과세를 뺀 월급여·공제대상가족 수) − 8~20세 자녀 공제, 선택 비율 적용, 1천원 미만은 0원',
      '지방소득세 = 근로소득세의 10%',
      '3.3%: 소득세 3% + 지방소득세(소득세의 10%)',
    ],
    basis: ['주 40시간이면 월 209시간입니다.', '주휴수당은 월 근무시간이 아니라 4주 평균 주 소정근로시간으로 판단합니다(근로기준법 제18조, 시행령 제30조).', '휴게시간은 근로시간에서 뺍니다.', '단시간근로자의 1일 소정근로시간 = 4주 소정근로시간 ÷ 통상근로자의 4주 소정근로일수(시행령 별표 2). 통상근로자가 주 5일·40시간인 사업장 기준입니다.', '산재보험료는 사업주가 부담하므로 직원 급여에서 빼지 않습니다.'],
    sources: ['minimumWage', 'labor', 'pension', 'health', 'employment', 'earnedTax', 'withholding'],
  },
  'weekly-holiday-pay': {
    usesYear: true,
    fields: [hourly(), num('weekly', '1주 소정근로시간', '시간', 20, { positive: true, max: 52 })],
    compute: (v, ctx) => {
      const wage = v.n('hourly'), weekly = v.n('weekly'), pay = holidayHours(weekly) * wage;
      return {
        results: [main('1주 주휴수당', pay), rn('주휴시간', holidayHours(weekly), '시간'), r('월 환산(약 4.345주)', pay * WEEKS)],
        insights: [...minNote(wage, ctx), weekly < 15 ? '1주 소정근로시간이 15시간 미만이면 주휴수당 지급 대상이 아닙니다.' : '1주 동안 정해진 근무일을 모두 출근(개근)한 경우에 지급합니다.'],
      };
    },
    formula: ['주휴수당 = (주 소정근로시간 ÷ 40) × 8 × 시급 (주 40시간 한도)'],
    basis: ['4주 평균 주 15시간 이상, 소정근로일 개근이 조건입니다. 시간이 매주 다르면 급여 실지급액 계산기의 "주별 근무시간"을 쓰세요. 5인 미만 사업장에도 적용됩니다.'],
    sources: ['labor', 'minimumWage'],
  },
  'overtime-pay': {
    usesYear: true,
    fields: [
      size(), hourly(),
      num('over', '연장근로시간(평일)', '시간', 10),
      num('night', '야간근로시간(22시~06시)', '시간', 4, { help: '연장·휴일시간과 겹치면 가산분만 추가됩니다.' }),
      num('holiday', '휴일근로 8시간 이내분 합계', '시간', 8),
      num('holidayOver', '휴일근로 8시간 초과분 합계', '시간', 0),
    ],
    compute: (v, ctx) => {
      const wage = v.n('hourly'), big = v.s('size') === '5';
      const over = v.n('over') * wage * (big ? 1.5 : 1);
      const night = big ? v.n('night') * wage * 0.5 : 0;
      const holiday = wage * (v.n('holiday') * (big ? 1.5 : 1) + v.n('holidayOver') * (big ? 2 : 1));
      return {
        results: [main('추가 지급 수당 합계', over + night + holiday), r('연장근로수당', over), r('야간 가산수당', night), r('휴일근로수당', holiday)],
        insights: [...minNote(wage, ctx), big ? '5인 이상 사업장의 가산율을 적용했습니다.' : '5인 미만 사업장은 가산수당 의무가 없어 일한 시간의 기본 시급만 계산했습니다(계약에서 정했다면 그에 따릅니다).'],
      };
    },
    formula: ['연장 = 시간 × 시급 × 1.5', '야간 가산 = 시간 × 시급 × 0.5', '휴일 = 8시간 이내 × 1.5 + 8시간 초과 × 2.0'],
    basis: ['근로기준법 제56조. 상시 5인 미만 사업장은 가산 규정이 적용되지 않습니다.'],
    sources: ['labor'],
  },
  insurance: {
    usesYear: true,
    fields: [
      won('pay', '월 보수액(비과세 제외, 세전)', 2500000, { positive: true }),
      select('stability', '고용안정·직업능력개발 요율', employerStabilityRates),
      pc('accident', '산재보험료율(업종별, 고지서 확인)', 0.8, { optional: true }),
      override('pensionRate', '국민연금 요율 직접 입력(합계)', ''),
      override('healthRate', '건강보험 요율 직접 입력(합계)', ''),
      override('careRate', '장기요양 요율 직접 입력(보수 대비 합계)', ''),
      override('empRate', '고용보험 실업급여 요율 직접 입력(합계)', ''),
    ],
    compute: (v, { std }) => {
      const s = {
        ...std,
        pension: { ...std.pension, total: rate(v, 'pensionRate', std.pension.total) },
        health: { total: rate(v, 'healthRate', std.health.total) },
        longTermCareOfIncome: rate(v, 'careRate', std.longTermCareOfIncome),
      };
      const pay = v.n('pay');
      const i = insurance(pay, s, { unemploymentRate: rate(v, 'empRate', std.employment.unemployment), stabilityRate: Number(v.s('stability')), accidentRate: v.n('accident'), pension: true, health: true, employment: true });
      const insights = [`직원 1명에게 사장님이 실제로 쓰는 돈은 월 ${w(pay + i.employer)}입니다(퇴직금 제외).`, '근로소득세와 지방소득세는 포함하지 않았습니다.'];
      if (!v.has('accident')) insights.push('산재보험료율을 입력하지 않아 산재보험료는 0원으로 계산했습니다.');
      if (std.employment.note) insights.push(std.employment.note);
      return {
        results: [
          main('사업주 부담 합계', i.employer), r('근로자 공제 합계', i.employee), r('공제 후 지급액(소득세 제외 전)', pay - i.employee),
          r('국민연금(각각)', i.pension), r('건강보험(각각)', i.health), r('장기요양(각각)', i.care), r('고용보험 실업급여(각각)', i.employment),
          r('고용안정·직능(사업주)', i.stability), r('산재보험(사업주)', i.accident),
        ],
        insights,
      };
    },
    formula: ['국민연금 = 기준소득월액 × 요율 ÷ 2', '건강·장기요양·실업급여 = 보수 × 요율 ÷ 2', '항목별 10원 미만 절사'],
    basis: ['장기요양은 보수 대비 요율로 계산해 고지액과 몇십 원 차이가 날 수 있습니다.', '가입 제외 대상(초단시간 근로자 등)과 보험료 지원 제도는 반영하지 않습니다.'],
    sources: ['pension', 'health', 'employment'],
  },
  severance: {
    fields: [
      { id: 'start', label: '입사일', type: 'date', example: '2023-03-02' },
      { id: 'end', label: '퇴직일(마지막 근무일 다음 날)', type: 'date', example: '2026-12-01' },
      won('wage3', '퇴직 전 3개월 임금 총액(세전)', 7500000, { positive: true }),
      won('bonus', '최근 1년 상여금 총액', 0, { optional: true }),
      won('leave', '최근 1년 연차수당', 0, { optional: true }),
      won('ordinary', '1일 통상임금', 0, { optional: true, example: '' }),
    ],
    compute: (v) => {
      const start = new Date(v.s('start') + 'T00:00:00Z'), end = new Date(v.s('end') + 'T00:00:00Z');
      const days = Math.round((+end - +start) / 86_400_000);
      if (days <= 0) throw new CalcError('퇴직일은 입사일보다 뒤여야 합니다.');
      const from = new Date(end);
      from.setUTCDate(1);
      from.setUTCMonth(from.getUTCMonth() - 3);
      const last = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + 1, 0)).getUTCDate();
      from.setUTCDate(Math.min(end.getUTCDate(), last));
      const period = Math.round((+end - +from) / 86_400_000);
      const avg = (v.n('wage3') + (v.n('bonus') + v.n('leave')) * 0.25) / period;
      const daily = Math.max(avg, v.n('ordinary'));
      const eligible = days >= 365;
      return {
        results: [main('예상 퇴직금(세전)', eligible ? floor10((daily * 30 * days) / 365) : 0), r('1일 평균임금', avg), rn('재직일수', days, '일'), rn('평균임금 산정기간', period, '일')],
        insights: eligible
          ? ['1주 평균 15시간 이상 일한 근로자에게 지급합니다. 퇴직소득세는 반영하지 않았습니다.', ...(daily > avg ? ['통상임금이 평균임금보다 커서 통상임금을 적용했습니다.'] : [])]
          : ['계속근로기간이 1년 미만이면 법정 퇴직금 지급 대상이 아닙니다.'],
      };
    },
    formula: ['1일 평균임금 = (3개월 임금 + (상여금+연차수당) × 3/12) ÷ 3개월 총일수', '퇴직금 = 1일 평균임금 × 30 × 재직일수 ÷ 365'],
    basis: ['휴직·수습 등 평균임금에서 제외되는 기간은 반영하지 않습니다.'],
    sources: ['severance', 'labor'],
  },
  'labor-cost': {
    usesYear: true,
    fields: [
      won('salary', '월급제 직원 급여 합계', 4600000),
      won('wage', '시간제 평균 시급', 10700, { optional: true }),
      num('hours', '시간제 월 총 근로시간', '시간', 200, { optional: true }),
      num('holiday', '시간제 월 총 주휴시간', '시간', 35, { optional: true }),
      won('extra', '수당·식대 등 추가 비용', 300000, { optional: true }),
      pc('insRate', '사업주 4대보험 부담률', 10.5, { optional: true, example: '', help: '비워두면 선택 연도 기준(산재 제외)을 적용합니다.' }),
      select('retire', '퇴직급여 적립', [{ value: 'y', label: '포함(급여의 1/12)' }, { value: 'n', label: '제외' }]),
      won('sales', '월 매출(인건비율 확인용)', 30000000, { optional: true }),
    ],
    compute: (v, { std }) => {
      const pay = v.n('salary') + v.n('wage') * (v.n('hours') + v.n('holiday')) + v.n('extra');
      const insRate = rate(v, 'insRate', (std.pension.total + std.health.total + std.longTermCareOfIncome + std.employment.unemployment) / 2 + 0.25);
      const ins = (pay * insRate) / 100, retire = v.s('retire') === 'y' ? pay / 12 : 0, total = pay + ins + retire;
      const results = [main('월 총인건비', total), r('급여·수당', pay), r('사업주 보험료(추정)', ins), r('퇴직급여 적립', retire), r('연간 환산', total * 12)];
      const insights = [`적용한 사업주 보험료율은 ${insRate.toFixed(2)}%입니다.`];
      if (v.n('sales') > 0) { results.push(rp('매출 대비 인건비율', pct(total, v.n('sales')))); insights.push('사장님 본인 인건비는 따로 넣지 않으면 포함되지 않습니다.'); }
      return { results, insights };
    },
    formula: ['급여 = 월급 합계 + 시급 × (근로시간 + 주휴시간) + 추가비용', '총인건비 = 급여 + 급여 × 보험료율 + 급여 ÷ 12'],
    sources: ['minimumWage', 'pension', 'health', 'employment'],
  },
};
