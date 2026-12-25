import { breakEvenSales, ceil, pct } from '../calc/common';
import { type Calculator, type Field, type Raw, type Values } from '../calc/types';
import { sumItems } from '../calc/items';
import { main, num, pc, r, rn, rp, select, w, won } from './fields';

const days = () => num('days', '월 영업일수', '일', 26, { positive: true, max: 31, storeKey: 'businessDays' });
const spend = (o = {}) => won('spend', '평균 객단가', 12000, { positive: true, storeKey: 'avgSpend', ...o });
const variable = () => pc('variable', '변동비율(식재료·수수료 등)', 40, { help: '매출에 비례해 늘어나는 비용의 비율' });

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
  won('labor', '예상 월 인건비', 5900000, { optional: true, group: '3. 인건비', storeKey: 'monthlyLabor', help: '직원 급여·주휴수당·4대보험·퇴직금 적립 포함. 사장님 몫의 급여도 챙기려면 더해 주세요.' }),
];
// 이전 기록의 '월 고정비' 한 칸은 추가 항목으로 옮긴다
const migrateFixed = ({ fixed, ...raw }: Raw): Raw => (fixed && !raw.extras ? { ...raw, rent: '', mgmt: '', electric: '', water: '', gas: '', waste: '', internet: '', labor: raw.labor ?? '', extras: JSON.stringify([{ name: '이전 기록의 고정비', amount: fixed }]) } : raw);
const fixedCosts = (v: Values) => {
  const byRate = v.s('rentType') === 'rate';
  const rent = byRate ? 0 : v.n('rent'), rentRate = byRate ? v.n('rentRate') : 0;
  const rentCost = rent + v.n('mgmt');
  const utility = ['electric', 'water', 'gas', 'waste', 'internet'].reduce((s, k) => s + v.n(k), 0);
  const extra = sumItems(v.s('extras')), labor = v.n('labor');
  const total = rentCost + utility + extra + labor;
  const rows = [r('월 고정비 합계', total), r(byRate ? '관리비' : '임대료·관리비', rentCost), r('유틸리티', utility), r('추가 항목', extra), r('인건비', labor)];
  const warnings = v.has('labor') ? [] : ['⚠ 인건비를 입력하지 않았습니다. 직원이 있다면 넣어야 매출 기준이 정확합니다.'];
  return { byRate, rentRate, total, rows, warnings };
};

export const profitCalculators: Record<string, Calculator> = {
  'break-even': {
    fields: [
      ...fixedFields(),
      { ...variable(), label: '변동비율(식재료·카드수수료 등)', group: '4. 매출·영업' }, spend(), days(),
    ],
    migrate: migrateFixed,
    compute: (v) => {
      const { byRate, rentRate, total, rows, warnings } = fixedCosts(v);
      const bep = breakEvenSales(total, v.n('variable') + rentRate);
      const daily = bep / v.n('days');
      const customers = ceil(daily / v.n('spend'));
      return {
        results: [
          main('손익분기 월매출', bep), r('손익분기 일매출', daily), rn('하루 필요 고객 수', customers, '명'), ...rows,
          ...(byRate ? [r('손익분기 매출의 임대 수수료', (bep * rentRate) / 100)] : []),
        ],
        insights: [...warnings, `하루에 손님 ${customers}명, 매출 ${w(daily)} 이상이면 본전입니다.`, '이보다 매출이 적으면 고정비를 충당하기 어렵습니다.'],
      };
    },
    formula: ['월 고정비 = 임대료 + 관리비 + 유틸리티 + 추가 항목 + 인건비', '손익분기 매출 = 월 고정비 ÷ (1 − 변동비율 − 임대 수수료율)', '하루 필요 고객 = 일매출 ÷ 객단가 (올림)'],
  },
  'target-sales': {
    fields: [
      ...fixedFields(),
      { ...variable(), label: '변동비율(식재료·카드수수료 등)', group: '4. 목표·영업' }, won('profit', '월 목표 영업이익', 4000000), days(), spend({ optional: true }),
    ],
    migrate: migrateFixed,
    compute: (v) => {
      const { byRate, rentRate, total, rows, warnings } = fixedCosts(v);
      const sales = breakEvenSales(total + v.n('profit'), v.n('variable') + rentRate);
      const daily = sales / v.n('days');
      const results = [main('목표 월매출', sales), r('목표 일매출', daily)];
      if (v.n('spend') > 0) results.push(rn('하루 필요 고객 수', ceil(daily / v.n('spend')), '명'));
      results.push(...rows);
      if (byRate) results.push(r('목표 매출의 임대 수수료', (sales * rentRate) / 100));
      return { results, insights: [...warnings, '목표 이익은 소득세를 내기 전 영업이익 기준입니다.'] };
    },
    formula: ['월 고정비 = 임대료 + 관리비 + 유틸리티 + 추가 항목 + 인건비', '목표 매출 = (월 고정비 + 목표이익) ÷ (1 − 변동비율 − 임대 수수료율)'],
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
    fields: [won('sales', '기간 매출', 25000000), num('customers', '기간 고객 수', '명', 2100, { positive: true }), num('receipts', '결제(영수증) 건수', '건', 1300, { optional: true })],
    compute: (v) => {
      const results = [main('1인 객단가', v.n('sales') / v.n('customers'))];
      if (v.n('receipts') > 0) results.push(r('결제 1건당 단가', v.n('sales') / v.n('receipts')), rn('건당 평균 인원', v.n('customers') / v.n('receipts'), '명'));
      return { results, insights: ['객단가를 500원 올리면 매출이 ' + w(v.n('customers') * 500) + ' 늘어납니다(고객 수가 같을 때).'] };
    },
    formula: ['객단가 = 매출 ÷ 고객 수'],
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
