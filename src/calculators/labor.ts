import { floor10, insurance, pct } from '../calc/common';
import { CalcError, type Calculator, type Field, type Values, type Ctx } from '../calc/types';
import { employerStabilityRates } from '../data/standards';
import { f1, main, num, pc, r, rn, rp, select, w, won } from './fields';

const WEEKS = 365 / 7 / 12;
const hourly = () => won('hourly', '시급', 10700, { positive: true, help: '최저임금 이상인지 함께 확인해 드립니다.' });
const minNote = (wage: number, { std }: Ctx) =>
  wage < std.minimumWage ? [`⚠ 입력한 시급이 ${std.year}년 최저임금 ${w(std.minimumWage)}보다 낮습니다.`] : [];
const size = () => select('size', '사업장 규모(상시근로자)', [{ value: '5', label: '5인 이상' }, { value: '4', label: '5인 미만' }]);
const holidayHours = (weekly: number) => (weekly >= 15 ? (Math.min(weekly, 40) / 40) * 8 : 0);

const override = (id: string, label: string, example: string): Field =>
  pc(id, label, 0, { optional: true, example, help: '비워두면 선택한 연도의 기준을 적용합니다.' });
const rate = (v: Values, id: string, fallback: number) => (v.has(id) ? v.n(id) : fallback);

export const laborCalculators: Record<string, Calculator> = {
  wage: {
    usesYear: true,
    fields: [hourly(), num('hours', '하루 근로시간', '시간', 8, { positive: true, max: 24 }),
      select('mode', '근무일 입력 방식', [{ value: 'week', label: '주 근무일수' }, { value: 'month', label: '월 근무일수' }]),
      num('days', '주 근무일수', '일', 5, { positive: true, max: 7, showIf: (raw) => raw.mode !== 'month' }),
      num('workDays', '월 근무일수', '일', 22, { positive: true, max: 31, showIf: (raw) => raw.mode === 'month', help: '이번 달에 실제 일한 날수' }),
      num('holidayWeeks', '주휴수당 받는 주 수', '주', 4, { optional: true, max: 5, showIf: (raw) => raw.mode === 'month', help: '비워두면 4주로 계산합니다. 개근한 주 수를 넣으세요.' })],
    compute: (v, ctx) => {
      const wage = v.n('hourly'), h = v.n('hours');
      const insights = minNote(wage, ctx);
      const overtimeNote = '1일 8시간 또는 주 40시간 초과분의 가산수당은 연장근로수당 계산기로 따로 확인하세요.';
      if (v.s('mode') === 'month') {
        // 실제 근무일 기준: 일한 시간 + 개근한 주의 주휴시간. 주 근로시간은 4주 평균으로 본다
        const workDays = v.n('workDays'), weekly = (h * workDays) / 4;
        const weeks = v.has('holidayWeeks') ? v.n('holidayWeeks') : 4;
        const holiday = holidayHours(weekly) * weeks * wage;
        const base = workDays * h * wage;
        insights.push(weekly >= 15 ? `주휴수당 ${f1(weeks)}주분을 포함했습니다(세전). 개근한 주에만 지급하므로 실제 주 수를 확인하세요.` : '주 평균 15시간 미만이라 주휴수당은 포함하지 않았습니다.');
        if (h > 8 || weekly > 40) insights.push(overtimeNote);
        return {
          results: [main(`근무일 ${f1(workDays)}일 급여(세전)`, base + holiday), r('근무한 시간분', base), r('주휴수당', holiday), r('일급', wage * h), rn('총 근무시간', workDays * h, '시간')],
          insights,
        };
      }
      const weekly = h * v.n('days');
      const paid = weekly + holidayHours(weekly);
      const monthlyHours = Math.ceil(paid * WEEKS - 1e-9);
      const monthly = monthlyHours * wage;
      insights.push(weekly >= 15 ? `주휴시간 ${f1(holidayHours(weekly))}시간을 포함해 월 ${monthlyHours}시간분입니다(세전).` : '주 15시간 미만이라 주휴수당은 포함하지 않았습니다.');
      if (h > 8 || weekly > 40) insights.push(overtimeNote);
      return { results: [main('예상 월급(세전)', monthly), r('일급', wage * h), r('주급(주휴 포함)', paid * wage), r('연봉 환산', monthly * 12), rn('월 유급시간', monthlyHours, '시간')], insights };
    },
    formula: ['주 근무일수: 월급 = 시급 × 월 유급시간(주 근로+주휴시간 × 365÷7÷12, 올림)', '월 근무일수: 급여 = 시급 × (근무일수 × 하루 근로시간 + 주휴시간 × 주휴 주 수)'],
    basis: ['주 40시간이면 월 209시간입니다.', '월 근무일수 방식의 주 근로시간은 근무일수 ÷ 4주 평균으로 보고 40시간까지 인정합니다.'],
    sources: ['minimumWage', 'labor'],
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
    basis: ['주 15시간 이상, 소정근로일 개근이 조건입니다. 5인 미만 사업장에도 적용됩니다.'],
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
