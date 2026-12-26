import { monthlyIncomeTax, tableTax } from '../src/calc/incomeTax';
import { describe, expect, it } from 'vitest';
import { addCommas, formatValue, parseNumber } from '../src/calc/format';
import { exampleRaw, initialRaw, runCalculator, visibleFields } from '../src/calc/run';
import type { Raw } from '../src/calc/types';
import { customSlugs, definitions } from '../src/calculators';
import { calculators } from '../src/data/catalog';
import { standards } from '../src/data/standards';

const ctx = { std: standards[2027] };
const run = (slug: string, raw: Raw, year = 2027) => {
  const calc = definitions[slug];
  return runCalculator(calc, { ...initialRaw(calc), ...raw }, { std: standards[year] });
};
const val = (slug: string, raw: Raw, label: string, year = 2027) => {
  const res = run(slug, raw, year);
  if (res.status !== 'ok') throw new Error(JSON.stringify(res));
  const found = res.output.results.find((x) => x.label === label);
  if (!found) throw new Error(`no ${label}: ${res.output.results.map((x) => x.label)}`);
  return found.value as number;
};

describe('목록', () => {
  it('계산기 50종이 모두 구현되어 있다', () => {
    expect(calculators).toHaveLength(50);
    expect(new Set(calculators.map((c) => c.slug)).size).toBe(50);
    expect([...Object.keys(definitions), ...customSlugs].sort()).toEqual(calculators.map((c) => c.slug).sort());
  });
});

describe.each(Object.entries(definitions))('%s', (_slug, calc) => {
  const example = exampleRaw(calc);
  const numeric = calc.fields.filter((f) => !f.type);

  it('예시 입력은 유효한 결과를 낸다', () => {
    const res = runCalculator(calc, example, ctx);
    expect(res.status, JSON.stringify(res)).toBe('ok');
    if (res.status !== 'ok') return;
    for (const x of res.output.results) if (typeof x.value === 'number') expect(Number.isFinite(x.value), x.label).toBe(true);
  });
  it('모두 0원/0이어도 화면에 NaN·Infinity 가 나타나지 않는다', () => {
    const res = runCalculator(calc, { ...example, ...Object.fromEntries(numeric.map((f) => [f.id, '0'])) }, ctx);
    if (res.status !== 'ok') return;
    const shown = [...res.output.results.map((x) => formatValue(x.value, x.format, x.unit)), ...res.output.insights].join(' ');
    expect(shown).not.toMatch(/NaN|Infinity|∞/);
  });
  it('음수·문자·빈값을 거부한다', () => {
    for (const f of visibleFields(calc, example).filter((x) => !x.type)) {
      for (const bad of ['-1', 'abc', '1.2.3']) expect(runCalculator(calc, { ...example, [f.id]: bad }, ctx).status, `${f.id}=${bad}`).toBe('invalid');
      expect(runCalculator(calc, { ...example, [f.id]: '' }, ctx).status === 'invalid', f.id).toBe(!f.optional);
    }
  });
});

describe('계산값 검증 (손으로 계산한 기대값)', () => {
  it('손익분기점', () => {
    const raw = { laborMode: 'direct', spendMode: 'direct', rent: '9,000,000', variable: '40', spend: '12,000', days: '25' };
    expect(val('break-even', raw, '손익분기 월매출')).toBeCloseTo(15_000_000);
    expect(val('break-even', raw, '하루 필요 판매 건수')).toBe(50);
    expect(run('break-even', { ...raw, variable: '100' }).status).toBe('error');
    // 이전 기록(월 고정비 한 칸)은 추가 항목으로 옮겨 같은 결과
    const old = definitions['break-even'].migrate!({ fixed: '9,000,000', variable: '40', spend: '12,000', days: '25' });
    expect(old.fixed).toBeUndefined();
    expect(val('break-even', old, '손익분기 월매출')).toBeCloseTo(15_000_000);
    expect(val('break-even', { ...raw, rent: '3,000,000', labor: '6,000,000' }, '손익분기 월매출')).toBeCloseTo(15_000_000);
  });
  it('손익분기점: 임대 수수료·유틸리티·추가 항목', () => {
    const base = { laborMode: 'direct', spendMode: 'direct', rentType: 'fixed', rent: '2,000,000', mgmt: '200,000', electric: '400,000', water: '100,000', gas: '200,000', waste: '50,000', internet: '50,000', extras: '[{"name":"보험","amount":"100,000"}]', labor: '5,900,000', variable: '40', spend: '12,000', days: '25' };
    expect(val('break-even', base, '월 고정비 합계')).toBe(9_000_000);
    expect(val('break-even', base, '손익분기 월매출')).toBeCloseTo(15_000_000);
    const byRate = { ...base, rentType: 'rate', rentRate: '10' };
    expect(val('break-even', byRate, '월 고정비 합계')).toBe(7_000_000);
    expect(val('break-even', byRate, '손익분기 월매출')).toBeCloseTo(14_000_000);
    expect(val('break-even', byRate, '손익분기 매출의 임대 수수료')).toBeCloseTo(1_400_000);
    expect(run('break-even', { ...base, extras: '[{"name":"x","amount":"-1"}]' }).status).toBe('invalid');
  });
  it('목표 매출: 손익분기점과 같은 고정비 항목', () => {
    const base = { laborMode: 'direct', spendMode: 'direct', rentType: 'fixed', rent: '2,000,000', mgmt: '200,000', electric: '800,000', labor: '6,000,000', variable: '40', profit: '3,000,000', days: '25', spend: '12,000' };
    expect(val('target-sales', base, '월 고정비 합계')).toBe(9_000_000);
    expect(val('target-sales', base, '목표 월매출')).toBeCloseTo(20_000_000);
    expect(val('target-sales', { ...base, rentType: 'rate', rentRate: '10' }, '목표 월매출')).toBeCloseTo(20_000_000);
    const old = definitions['target-sales'].migrate!({ fixed: '9,000,000', variable: '40', profit: '3,000,000', days: '25' });
    expect(val('target-sales', old, '목표 월매출')).toBeCloseTo(20_000_000);
  });
  it('직원 정보로 인건비 계산', () => {
    const raw = { rentType: 'fixed', laborMode: 'calc', spendMode: 'direct', openHours: '12', ownerHours: '10', ownerInclude: 'yes', ownerWage: '10,000', ftCount: '1', ftPay: '2,400,000', ptCount: '2', ptWage: '10,000', ptHours: '5', ptDays: '5', burden: 'no', variable: '40', spend: '12,000', days: '26' };
    expect(val('break-even', raw, '점주 인건비')).toBe(2_600_000);
    expect(val('break-even', raw, '아르바이트 급여(주휴 포함)')).toBe(2 * 131 * 10_000);
    expect(val('break-even', raw, '인건비')).toBe(2_600_000 + 2_400_000 + 2_620_000);
    expect(val('break-even', { ...raw, ownerInclude: 'no' }, '점주 인건비')).toBe(0);
    expect(val('break-even', { ...raw, burden: 'yes' }, '4대보험·퇴직금') as number).toBeGreaterThan((2_400_000 + 2_620_000) / 12);
    const short = { ...raw, burden: 'yes', ftCount: '0', ptHours: '2' };
    expect(val('break-even', short, '4대보험·퇴직금')).toBe(0);
  });
  it('평균 객단가 = 기간 매출 ÷ 영수증 발행 수', () => {
    const raw = { laborMode: 'direct', labor: '6,000,000', rent: '3,000,000', variable: '40', days: '25', spendMode: 'period', periodSales: '31,200,000', receipts: '2,600' };
    expect(val('break-even', raw, '평균 객단가')).toBe(12_000);
    expect(val('break-even', raw, '하루 필요 판매 건수')).toBe(50);
    expect(run('break-even', { ...raw, receipts: '0' }).status).toBe('invalid');
    expect(run('target-sales', { ...raw, profit: '0', periodSales: '', receipts: '' }).status).toBe('ok');
    expect(val('average-spend', { sales: '25,000,000', receipts: '1,250' }, '평균 객단가')).toBe(20_000);
    // 메뉴 금액 방식으로 저장한 기록은 같은 객단가로 읽는다
    const old = definitions['break-even'].migrate!({ laborMode: 'direct', spendMode: 'menu', menus: '[{"amount":"10,000","qty":"60"},{"amount":"9,000","qty":"40"}]', perPerson: '1.25' });
    expect([old.spendMode, old.spend]).toEqual(['direct', '12000']);
  });
  it('최저임금 월급: 2027년 10,700 × 209 = 2,236,300', () => {
    expect(val('wage', { hourly: '10700', hours: '8', days: '5' }, '세전 지급액')).toBe(2_236_300);
    expect(val('wage', { hourly: '10320', hours: '8', days: '5' }, '세전 지급액', 2026)).toBe(2_156_880);
  });
  it('월 근무일수 기준 급여', () => {
    const raw = { hourly: '10000', hours: '8', mode: 'month', workDays: '22' };
    expect(val('wage', raw, '세전 지급액')).toBe(2_080_000);
    expect(val('wage', raw, '주휴수당')).toBe(320_000);
    expect(val('wage', { ...raw, holidayWeeks: '5' }, '세전 지급액')).toBe(2_160_000);
    expect(val('wage', { ...raw, hours: '2' }, '주휴수당')).toBe(0);
  });
  it('급여 실지급액: 월급제 4대보험 / 3.3%', () => {
    const raw = { payType: 'monthly', salary: '2,500,000' };
    expect(val('wage', raw, '국민연금', 2026)).toBe(118_750);
    expect(val('wage', raw, '건강보험', 2026)).toBe(89_870);
    expect(val('wage', raw, '장기요양', 2026)).toBe(11_810);
    expect(val('wage', raw, '고용보험', 2026)).toBe(22_500);
    expect(val('wage', raw, '근로소득세', 2026)).toBe(35_600);
    expect(val('wage', raw, '지방소득세', 2026)).toBe(3_560);
    expect(val('wage', raw, '실지급액', 2026)).toBe(2_217_910);
    expect(val('wage', { ...raw, deduction: 'withholding' }, '실지급액')).toBe(2_417_500);
  });
  it('근로소득 간이세액표', () => {
    expect(tableTax(770_000, 1)).toBe(0);
    expect(tableTax(1_060_000, 1)).toBe(1_040);
    expect(tableTax(3_000_000, 1)).toBe(74_350);
    expect(tableTax(3_000_000, 4)).toBe(26_690);
    expect(tableTax(10_000_000, 1)).toBe(1_507_400);
    expect(tableTax(12_000_000, 1)).toBe(1_507_400 + 686_000 + 25_000);
    expect(tableTax(100_000_000, 1)).toBe(1_507_400 + 31_034_600 + 5_850_000);
    // 자녀 1명 20,830원 공제, 80% 선택, 1천원 미만은 징수하지 않음
    expect(monthlyIncomeTax(3_000_000, 4, 1, 100)).toEqual({ tax: 5_860, local: 580 });
    expect(monthlyIncomeTax(3_000_000, 1, 0, 80).tax).toBe(59_480);
    expect(monthlyIncomeTax(1_060_000, 1, 0, 80).tax).toBe(0);
    expect(run('wage', { payType: 'monthly', salary: '3000000', family: '1', children: '1' }).status).toBe('error');
  });
  it('급여 실지급액: 시급제 주휴 포함·불포함, 주 15시간 미만', () => {
    const raw = { hourly: '10000', hours: '8', days: '5', deduction: 'withholding' };
    expect(val('wage', raw, '세전 지급액')).toBe(2_090_000);
    expect(val('wage', { ...raw, holidayPay: 'exclude' }, '세전 지급액')).toBe(1_740_000);
    expect(val('wage', { ...raw, holidayPay: 'exclude' }, '실지급액')).toBe(1_682_580);
    const short = { hourly: '10000', hours: '4', days: '3' };
    expect(val('wage', short, '국민연금')).toBe(0);
    expect(val('wage', short, '건강보험')).toBe(0);
    expect(val('wage', short, '고용보험')).toBeGreaterThan(0);
  });
  it('주별 근무시간: 4주 평균으로 주휴수당 판단', () => {
    const raw = { hourly: '11000', mode: 'weeks', week1: '12', week2: '18', week3: '10', week4: '20' };
    expect(val('wage', raw, '4주 평균 주 근로시간')).toBe(15);
    expect(val('wage', raw, '주휴수당')).toBe(132_000);
    expect(val('wage', raw, '세전 지급액')).toBe(792_000);
    expect(val('wage', { ...raw, holidayWeeks: '3' }, '주휴수당')).toBe(99_000);
    expect(val('wage', { ...raw, week4: '19' }, '주휴수당')).toBe(0);
    expect(val('wage', { ...raw, week5: '8' }, '세전 지급액')).toBe(913_000);
    expect(run('wage', { ...raw, holidayWeeks: '5' }).status).toBe('error');
    // 4주 미만은 일한 기간의 평균, 0시간을 넣은 주는 평균에 들어간다
    expect(val('wage', { hourly: '11000', mode: 'weeks', week1: '16', week2: '16' }, '주휴수당')).toBe(70_400);
    expect(val('wage', { ...raw, week4: '0' }, '4주 평균 주 근로시간')).toBe(10);
    // 월 60시간이어도 4주 평균 15시간이 안 될 수 있다
    expect(val('wage', { hourly: '10000', hours: '3', mode: 'month', workDays: '20' }, '주휴수당')).toBe(0);
  });
  it('주휴수당', () => {
    expect(val('weekly-holiday-pay', { hourly: '10000', weekly: '20' }, '1주 주휴수당')).toBe(40_000);
    expect(val('weekly-holiday-pay', { hourly: '10000', weekly: '14.5' }, '1주 주휴수당')).toBe(0);
    expect(val('weekly-holiday-pay', { hourly: '10000', weekly: '48' }, '1주 주휴수당')).toBe(80_000);
  });
  it('가산수당: 5인 이상/미만', () => {
    const raw = { hourly: '10000', over: '2', night: '2', holiday: '8', holidayOver: '1' };
    expect(val('overtime-pay', { ...raw, size: '5' }, '추가 지급 수당 합계')).toBe(30_000 + 10_000 + 120_000 + 20_000);
    expect(val('overtime-pay', { ...raw, size: '4' }, '추가 지급 수당 합계')).toBe(20_000 + 80_000 + 10_000);
  });
  it('4대보험 2027년 월 300만원', () => {
    const raw = { pay: '3,000,000', stability: '0.25', accident: '1' };
    expect(val('insurance', raw, '국민연금(각각)')).toBe(150_000);
    expect(val('insurance', raw, '건강보험(각각)')).toBe(107_850);
    expect(val('insurance', raw, '장기요양(각각)')).toBe(14_990);
    expect(val('insurance', raw, '고용보험 실업급여(각각)')).toBe(27_000);
    expect(val('insurance', raw, '근로자 공제 합계')).toBe(299_840);
    expect(val('insurance', raw, '사업주 부담 합계')).toBe(299_840 + 7_500 + 30_000);
    expect(val('insurance', { ...raw, pay: '10,000,000' }, '국민연금(각각)')).toBe(329_500);
    expect(val('insurance', { ...raw, pensionRate: '9' }, '국민연금(각각)')).toBe(135_000);
  });
  it('퇴직금', () => {
    const raw = { start: '2023-12-01', end: '2026-12-01', wage3: '9,100,000' };
    expect(val('severance', raw, '평균임금 산정기간')).toBe(91);
    expect(val('severance', raw, '예상 퇴직금(세전)')).toBe(9_008_210);
    expect(val('severance', { ...raw, start: '2026-06-01' }, '예상 퇴직금(세전)')).toBe(0);
    expect(run('severance', { ...raw, start: '2027-01-01' }).status).toBe('error');
    expect(val('severance', { ...raw, end: '2026-05-31' }, '평균임금 산정기간')).toBe(92);
  });
  it('부가세', () => {
    expect(val('vat-split', { mode: 'total', amount: '110000' }, '공급가액')).toBe(100_000);
    expect(val('vat-estimate', { type: 'general', sales: '66000000', purchase: '33000000' }, '예상 납부세액')).toBeCloseTo(3_000_000);
    expect(val('vat-estimate', { type: 'simple', sales: '40000000', purchase: '0', ratio: '15' }, '예상 납부세액')).toBe(0);
    expect(val('vat-estimate', { type: 'simple', sales: '80000000', purchase: '22000000', ratio: '15' }, '예상 납부세액')).toBeCloseTo(1_090_000);
  });
  it('소득세·원천징수·카드', () => {
    expect(val('income-tax', { base: '40,000,000' }, '종합소득세')).toBe(4_740_000);
    expect(val('income-tax', { base: '14,000,000' }, '종합소득세')).toBe(840_000);
    expect(val('withholding', { mode: 'gross', amount: '1,000,000' }, '실지급액')).toBe(967_000);
    expect(val('card-fee', { bracket: '3', credit: '10,000,000', debit: '10,000,000' }, '월 카드 수수료')).toBeCloseTo(55_000);
  });
  it('대출', () => {
    expect(val('loan-repayment', { principal: '12,000,000', rate: '6', months: '12', method: 'annuity' }, '월 상환액(원리금)')).toBeCloseTo(1_032_797, 0);
    expect(val('loan-repayment', { principal: '12,000,000', rate: '6', months: '12', method: 'principal' }, '총 이자')).toBeCloseTo(390_000);
    expect(val('loan-repayment', { principal: '1,200', rate: '0', months: '12', method: 'annuity' }, '월 상환액(원리금)')).toBe(100);
  });
  it('손실 사례', () => {
    expect(val('margin', { price: '3000', cost: '4000' }, '마진액')).toBe(-1000);
    expect(val('franchise-profit', { sales: '10000000', food: '50', labor: '8000000', rent: '3000000', other: '0' }, '월 예상 영업이익')).toBe(-6_000_000);
    expect(run('payback', { invest: '1000', profit: '0' }).status).toBe('error');
  });
  it('식재료', () => {
    expect(val('yield', { before: '1000', after: '800', price: '8000' }, '실사용 1kg당 원가')).toBe(10_000);
    expect(val('order-quantity', { daily: '10', days: '2', use: '500', yield: '80', stock: '2.5', safety: '1', pack: '5' }, '발주 수량')).toBe(3);
    expect(val('recipe-scale', { base: '4', target: '10', list: '간장 1.5 큰술' }, '간장')).toBe(3.75);
    expect(run('recipe-scale', { base: '4', target: '10', list: '소금 약간' }).status).toBe('error');
  });
});

describe('숫자 입력', () => {
  it('천 단위 쉼표와 소수점', () => {
    expect(addCommas('1234567.50')).toBe('1,234,567.50');
    expect(addCommas('0012')).toBe('12');
    expect(addCommas('12.')).toBe('12.');
    expect(addCommas('0.5')).toBe('0.5');
    expect(addCommas('-1000')).toBe('-1,000');
    expect(parseNumber('1,234.5')).toBe(1234.5);
    expect(parseNumber('')).toBeNull();
    expect(parseNumber('1e5')).toBeNaN();
  });
});
