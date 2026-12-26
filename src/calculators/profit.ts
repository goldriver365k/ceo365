import { ptMonthly } from '../calc/legacyCosts';
import { breakEvenSales, ceil, pct } from '../calc/common';
import { staffCost } from '../calc/staff';
import type { YearStandard } from '../data/standards';
import { CalcError, type Calculator, type Field, type Raw, type Values } from '../calc/types';
import { parseNumber } from '../calc/format';
import { averagePrice, sumItems } from '../calc/items';
import { main, num, pc, r, rn, rp, select, w, won } from './fields';

const days = () => num('days', '월 영업일수', '일', 26, { positive: true, max: 31, storeKey: 'businessDays' });
const spend = (o = {}) => won('spend', '평균 객단가', 12000, { positive: true, storeKey: 'avgSpend', ...o });
const variable = () => pc('variable', '변동비율(식재료·수수료 등)', 40, { help: '매출에 비례해 늘어나는 비용의 비율' });

const byStaff = (raw: Raw) => raw.laborMode === 'calc';
const direct = (raw: Raw) => raw.laborMode !== 'calc';
const byPeriod = (raw: Raw) => raw.spendMode === 'period';
/** 평균 객단가: 기간 매출 ÷ 영수증 발행 수, 또는 직접 입력 */
const spendFields = (optional = false): Field[] => [
  select('spendMode', '평균 객단가 입력 방식', [{ value: 'period', label: '기간 매출 ÷ 영수증 수' }, { value: 'direct', label: '객단가 직접 입력' }]),
  { ...spend({ optional }), showIf: (raw) => !byPeriod(raw) },
  won('periodSales', '기간 매출', 31200000, { optional, positive: true, showIf: byPeriod, help: '예: 지난 한 달 매출(POS·카드 매출 합계)' }),
  num('receipts', '영수증 발행 수(판매 건수)', '건', 2600, { optional, positive: true, showIf: byPeriod, help: '매출과 같은 기간의 건수' }),
];
const spendOf = (v: Values) => (v.s('spendMode') === 'period' ? (v.n('receipts') > 0 ? v.n('periodSales') / v.n('receipts') : 0) : v.n('spend'));
const fixedFields = (): Field[] => [
  select('rentType', '임대료 방식', [{ value: 'fixed', label: '정액제(월 고정 금액)' }, { value: 'rate', label: '수수료(매출 비율)' }], { group: '1. 임대료' }),
  won('rent', '월 임대료', 2000000, { optional: true, storeKey: 'monthlyRent', showIf: (raw) => raw.rentType !== 'rate' }),
  pc('rentRate', '임대 수수료율', 10, { optional: true, showIf: (raw) => raw.rentType === 'rate', help: '매출에 비례하므로 변동비로 계산합니다.' }),
  won('mgmt', '관리비', 200000, { optional: true }),
  won('electric', '전기요금', 400000, { optional: true, group: '2. 유틸리티(월)' }),
  won('water', '수도요금', 100000, { optional: true }),
  won('gas', '가스요금', 200000, { optional: true }),
  won('waste', '음식물쓰레기 처리비용', 50000, { optional: true }),
  won('internet', '인터넷요금', 50000, { optional: true }),
  { id: 'extras', label: '항목 추가', type: 'items', optional: true, example: JSON.stringify([{ name: '보험료', amount: '100,000' }]), help: '보험료, 렌탈료, 대출이자 등 다른 고정비를 더할 수 있습니다.' },
  select('laborMode', '인건비 입력 방식', [{ value: 'calc', label: '직원 정보로 계산' }, { value: 'direct', label: '금액 직접 입력' }], { group: '3. 인건비' }),
  won('labor', '예상 월 인건비', 5900000, { optional: true, storeKey: 'monthlyLabor', showIf: direct, help: '직원 급여·주휴수당·4대보험·퇴직금 적립 포함. 사장님 몫의 급여도 챙기려면 더해 주세요.' }),
  num('openHours', '하루 영업시간', '시간', 12, { optional: true, max: 24, storeKey: 'dailyHours', showIf: byStaff }),
  num('ownerHours', '점주 하루 근무시간', '시간', 10, { optional: true, max: 24, showIf: byStaff, help: '영업일마다 일하는 것으로 계산합니다.' }),
  select('ownerInclude', '점주 인건비', [{ value: 'yes', label: '포함' }, { value: 'no', label: '포함하지 않음' }], { showIf: byStaff }),
  won('ownerWage', '점주 시급 환산액', 0, { optional: true, example: '', showIf: (raw) => byStaff(raw) && raw.ownerInclude !== 'no', help: '비워두면 선택한 연도의 최저임금으로 계산합니다.' }),
  num('ftCount', '정규직 인원', '명', 1, { optional: true, max: 100, showIf: byStaff }),
  won('ftPay', '정규직 1인 월급(세전)', 2700000, { optional: true, showIf: byStaff }),
  num('ptCount', '아르바이트 인원', '명', 2, { optional: true, max: 100, showIf: byStaff }),
  won('ptWage', '아르바이트 시급', 0, { optional: true, example: '', showIf: byStaff, help: '비워두면 선택한 연도의 최저임금으로 계산합니다.' }),
  num('ptMonthHours', '아르바이트 월 총 근무시간', '시간', 220, { optional: true, max: 20000, showIf: byStaff, help: '아르바이트 전원의 한 달 근무시간 합계. 인원으로 똑같이 나눠 1인당 주휴수당·4대보험을 판단합니다.' }),
  select('burden', '4대보험·퇴직금', [{ value: 'yes', label: '포함' }, { value: 'no', label: '포함하지 않음' }], { showIf: byStaff }),
  pc('accident', '산재보험료율(업종별)', 0.8, { optional: true, showIf: (raw) => byStaff(raw) && raw.burden !== 'no' }),
];
// 이전 기록의 '월 고정비' 한 칸은 추가 항목으로 옮긴다
const migrateFixed = ({ fixed, ...old }: Raw): Raw => {
  // 방식 선택이 없던 기록은 직접 입력으로 읽는다
  const menu: Raw = old.spendMode === 'menu' ? { spend: String(Math.round(averagePrice(old.menus) * (parseNumber(old.perPerson ?? '') || 1))), spendMode: 'direct' } : {};
  const raw: Raw = { ...ptMonthly(old), laborMode: old.laborMode || 'direct', spendMode: old.spendMode || 'direct', ...menu };
  return fixed && !raw.extras ? { ...raw, rent: '', mgmt: '', electric: '', water: '', gas: '', waste: '', internet: '', labor: raw.labor ?? '', extras: JSON.stringify([{ name: '이전 기록의 고정비', amount: fixed }]) } : raw;
};
/** 직원 정보 칸의 값으로 월 인건비를 계산 */
export const staffOf = (v: Pick<Values, 'n' | 's'>, std: YearStandard) => staffCost({
  days: v.n('days'), openHours: v.n('openHours'),
  ownerHours: v.n('ownerHours'), ownerInclude: v.s('ownerInclude') !== 'no', ownerWage: v.n('ownerWage'),
  ftCount: v.n('ftCount'), ftPay: v.n('ftPay'),
  ptCount: v.n('ptCount'), ptWage: v.n('ptWage'), ptMonthHours: v.n('ptMonthHours'),
  burden: v.s('burden') !== 'no', accidentRate: v.n('accident'),
}, std);
/** 인건비 입력 칸(방식 선택 포함) */
export const laborFields = (): Field[] => {
  const all = fixedFields();
  return all.slice(all.findIndex((f) => f.id === 'laborMode'));
};
/** 고정비·인건비 입력 칸. 손익계산서·손익분기점·목표 매출·월 순이익이 같은 칸을 쓴다 */
export const costFields = fixedFields;
/** 고정비 계산식. 네 화면이 같은 식을 쓴다. 수수료 방식 임대료는 매출 비율(rentRate)로 돌려준다 */
export const costParts = (v: Pick<Values, 'n' | 's'>, std: YearStandard) => {
  const byRate = v.s('rentType') === 'rate';
  const rent = byRate ? 0 : v.n('rent'), rentRate = byRate ? v.n('rentRate') : 0, mgmt = v.n('mgmt');
  const utility = ['electric', 'water', 'gas', 'waste', 'internet'].reduce((s, k) => s + v.n(k), 0);
  const extra = sumItems(v.s('extras'));
  const staff = v.s('laborMode') === 'calc' ? staffOf(v, std) : null;
  const labor = staff ? staff.total : v.n('labor');
  return { byRate, rent, rentRate, mgmt, utility, extra, staff, labor, total: rent + mgmt + utility + extra + labor };
};
const fixedCosts = (v: Values, std: YearStandard) => {
  const { byRate, rent, rentRate, mgmt, utility, extra, staff, labor, total } = costParts(v, std);
  const rentCost = rent + mgmt;
  const rows = [r('월 고정비 합계', total), r(byRate ? '관리비' : '임대료·관리비', rentCost), r('유틸리티', utility), r('추가 항목', extra), r('인건비', labor)];
  const warnings: string[] = [];
  if (staff) {
    const section = '인건비 내역';
    rows.push(r('점주 인건비', staff.owner, { section }), r('정규직 급여', staff.ft, { section }), r('아르바이트 급여(주휴 포함)', staff.pt, { section }), r('4대보험·퇴직금', staff.burden, { section }));
    if (staff.headcount !== null) rows.push(rn('영업시간 중 평균 근무 인원', Math.round(staff.headcount * 10) / 10, '명', { section }));
    if (labor === 0) warnings.push('⚠ 인건비가 0원입니다. 점주 근무시간이나 직원 정보를 입력해 주세요.');
    if ((v.n('ftCount') > 0 && !v.n('ftPay')) || (v.n('ptCount') > 0 && !v.n('ptMonthHours'))) warnings.push('⚠ 직원의 월급 또는 근무시간이 비어 있어 인건비에서 빠졌습니다.');
    if (std.employment.note) warnings.push(std.employment.note);
  } else if (!v.has('labor')) warnings.push('⚠ 인건비를 입력하지 않았습니다. 직원이 있다면 넣어야 매출 기준이 정확합니다.');
  return { byRate, rentRate, total, rows, warnings };
};

export const profitCalculators: Record<string, Calculator> = {
  'break-even': {
    usesYear: true,
    sources: ['minimumWage', 'pension', 'health', 'employment'],
    fields: [
      ...fixedFields(),
      { ...variable(), label: '변동비율(식재료·카드수수료 등)', group: '4. 매출·영업' }, ...spendFields(), days(),
    ],
    migrate: migrateFixed,
    compute: (v, { std }) => {
      const { byRate, rentRate, total, rows, warnings } = fixedCosts(v, std);
      const bep = breakEvenSales(total, v.n('variable') + rentRate);
      const daily = bep / v.n('days'), avg = spendOf(v);
      if (!(avg > 0)) throw new CalcError('평균 객단가를 계산할 수 없습니다. 기간 매출과 영수증 발행 수를 확인해 주세요.');
      const count = ceil(daily / avg);
      return {
        results: [
          main('손익분기 월매출', bep), r('손익분기 일매출', daily), rn('하루 필요 판매 건수', count, '건'), r('평균 객단가', avg), ...rows,
          ...(byRate ? [r('손익분기 매출의 임대 수수료', (bep * rentRate) / 100)] : []),
        ],
        insights: [...warnings, `하루에 ${count}건, 매출 ${w(daily)} 이상이면 본전입니다.`, '이보다 매출이 적으면 고정비를 충당하기 어렵습니다.'],
      };
    },
    formula: ['월 고정비 = 임대료 + 관리비 + 유틸리티 + 추가 항목 + 인건비', '직원 정보 계산: 점주 시간×영업일수×시급 + 정규직 월급 + 아르바이트 급여(월 총 근무시간 × 시급 + 주휴수당) + 사업주 4대보험·퇴직금(월급의 1/12)', '손익분기 매출 = 월 고정비 ÷ (1 − 변동비율 − 임대 수수료율)', '객단가 = 기간 매출 ÷ 영수증 발행 수', '하루 필요 판매 건수 = 일매출 ÷ 객단가 (올림)'],
  },
  'target-sales': {
    usesYear: true,
    sources: ['minimumWage', 'pension', 'health', 'employment'],
    fields: [
      ...fixedFields(),
      { ...variable(), label: '변동비율(식재료·카드수수료 등)', group: '4. 목표·영업' }, won('profit', '월 목표 영업이익', 4000000), days(), ...spendFields(true),
    ],
    migrate: migrateFixed,
    compute: (v, { std }) => {
      const { byRate, rentRate, total, rows, warnings } = fixedCosts(v, std);
      const sales = breakEvenSales(total + v.n('profit'), v.n('variable') + rentRate);
      const daily = sales / v.n('days');
      const results = [main('목표 월매출', sales), r('목표 일매출', daily)];
      const avg = spendOf(v);
      if (avg > 0) results.push(rn('하루 필요 판매 건수', ceil(daily / avg), '건'), r('평균 객단가', avg));
      results.push(...rows);
      if (byRate) results.push(r('목표 매출의 임대 수수료', (sales * rentRate) / 100));
      return { results, insights: [...warnings, '목표 이익은 소득세를 내기 전 영업이익 기준입니다.'] };
    },
    formula: ['월 고정비 = 임대료 + 관리비 + 유틸리티 + 추가 항목 + 인건비', '직원 정보 계산: 점주 시간×영업일수×시급 + 정규직 월급 + 아르바이트 급여(월 총 근무시간 × 시급 + 주휴수당) + 사업주 4대보험·퇴직금(월급의 1/12)', '목표 매출 = (월 고정비 + 목표이익) ÷ (1 − 변동비율 − 임대 수수료율)'],
  },
  'required-customers': {
    fields: [won('sales', '월 목표 매출', 25000000, { positive: true }), spend(), days(), num('hours', '하루 영업시간', '시간', 10, { optional: true, max: 24, storeKey: 'dailyHours' })],
    compute: (v) => {
      const daily = v.n('sales') / v.n('days'), c = ceil(daily / v.n('spend'));
      const results = [main('하루 필요 고객 수', c, { format: 'number', unit: '명' }), r('하루 필요 매출', daily)];
      if (v.n('hours') > 0) results.push(rn('시간당 필요 고객', c / v.n('hours'), '명'));
      return { results, insights: [`한 달 동안 약 ${(c * v.n('days')).toLocaleString('ko-KR')}명의 고객이 필요합니다.`] };
    },
    formula: ['하루 필요 고객 = 월 목표매출 ÷ 영업일수 ÷ 객단가 (올림)'],
  },
  'average-spend': {
    fields: [won('sales', '기간 매출', 25000000), num('receipts', '영수증 발행 수(판매 건수)', '건', 1300, { positive: true }), num('customers', '기간 고객 수', '명', 2100, { optional: true })],
    compute: (v) => {
      const sales = v.n('sales'), receipts = v.n('receipts'), customers = v.n('customers');
      const results = [main('평균 객단가', sales / receipts)];
      if (customers > 0) results.push(r('1인당 매출', sales / customers), rn('건당 평균 인원', customers / receipts, '명'));
      return { results, insights: ['객단가를 500원 올리면 매출이 ' + w(receipts * 500) + ' 늘어납니다(판매 건수가 같을 때).'] };
    },
    formula: ['평균 객단가 = 기간 매출 ÷ 영수증 발행 수(판매 건수)'],
  },
  'sales-growth': {
    fields: [won('prev', '이전 기간 매출', 23000000, { positive: true }), won('now', '이번 기간 매출', 25300000)],
    compute: (v) => {
      const diff = v.n('now') - v.n('prev'), rate = pct(diff, v.n('prev'));
      return {
        results: [main('매출 증감률', rate, { format: 'percent', signed: true }), r('증감액', diff, { signed: true }), rp('이전 대비 비율', pct(v.n('now'), v.n('prev')))],
        insights: [diff < 0 ? '매출이 줄었습니다. 고객 수와 객단가 중 어느 쪽이 줄었는지 확인하세요.' : diff > 0 ? '매출이 늘었습니다. 비용도 함께 늘었는지 확인하세요.' : '매출 변동이 없습니다.'],
      };
    },
    formula: ['증감률 = (이번 − 이전) ÷ 이전 × 100'],
  },
};
