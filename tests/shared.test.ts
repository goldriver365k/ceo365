import { describe, expect, it } from 'vitest';
import { statement, type StatementForm } from '../src/calc/statement';
import { fill, merge, mergeStatement } from '../src/lib/shared';

const be = { rentType: 'fixed', rent: '2,000,000', mgmt: '200,000', electric: '400,000', water: '100,000', gas: '200,000', waste: '50,000', internet: '50,000', extras: '[{"name":"보험료","amount":"100,000"}]', laborMode: 'calc', ftCount: '1', variable: '40', days: '26', spendMode: 'period', periodSales: '31,200,000', receipts: '2,600' };

describe('계산기 간 자료 공유', () => {
  const pool = merge({}, 'break-even', be, Object.keys(be), { labor: 9_000_000, avgSpend: 12_000 });
  it('손익분기점 → 월 예상 순이익: 항목을 합쳐 채운다', () => {
    expect(fill(pool, 'monthly-profit')).toMatchObject({ sales: '31,200,000', days: '26', avgSpend: '12,000', labor: '9,000,000', rent: '2,200,000', utility: '700,000', other: '200,000' });
  });
  it('손익분기점 → 목표 매출: 입력 방식까지 그대로', () => {
    expect(fill(pool, 'target-sales')).toMatchObject({ laborMode: 'calc', ftCount: '1', variable: '40', mgmt: '200,000', spendMode: 'period' });
  });
  it('월 예상 순이익 → 손익분기점: 같은 합계면 항목 유지, 다르면 합계로 교체', () => {
    const same = merge(pool, 'monthly-profit', { rent: '2,200,000', utility: '700,000', other: '200,000' }, []);
    expect(fill(same, 'break-even')).toMatchObject({ rent: '2,000,000', mgmt: '200,000', electric: '400,000', waste: '50,000' });
    const changed = fill(merge(pool, 'monthly-profit', { rent: '3,000,000', utility: '900,000', ads: '300,000', labor: '8,000,000' }, []), 'break-even');
    expect(changed).toMatchObject({ rent: '3,000,000', labor: '8,000,000', laborMode: 'direct', electric: '' });
    expect(changed.mgmt).toBeUndefined();
    expect(changed.extras).toContain('광고비');
    expect(changed.extras).toContain('900,000');
  });
  it('빈 공유 자료는 아무 칸도 채우지 않고, 뜻이 다른 칸은 섞지 않는다', () => {
    expect(fill({}, 'break-even')).toEqual({});
    expect(fill(pool, 'rent')).toEqual({ sales: '31,200,000' });
    expect(fill(pool, 'required-customers')).toEqual({ spend: '12,000', days: '26' });
    expect(fill(pool, 'productivity')).toEqual({ sales: '31,200,000', labor: '9,000,000' });
  });
});

describe('첫 화면 손익계산서', () => {
  const form = { start: '2026-11-01', end: '2026-11-10', days: '26', sales: '10,000,000', receipts: '800', food: '3,500,000', card: '', delivery: '', royalty: '', rent: '2,000,000', mgmt: '200,000', labor: '8,000,000' } as StatementForm;
  const st = statement(form)!;
  it('10일 자료를 한 달(30일) 예상으로 바꾼다. 고정비는 한 달 금액 그대로', () => {
    expect(st.month).toEqual({ sales: 30_000_000, variable: 10_500_000, gross: 19_500_000, fixed: 10_200_000, profit: 9_300_000 });
    expect(st.actual.fixed).toBeCloseTo(3_400_000);
    expect([st.avgSpend, st.receipts]).toEqual([12_500, 2400]);
    expect(statement({ ...form, end: '2026-11-30' })!.factor).toBe(1);
    expect(statement({ ...form, end: '2026-10-30' })).toBeNull();
    expect(statement({ ...form, sales: '' })).toBeNull();
  });
  it('부가세 포함 매출은 공급가액으로 바꾼다', () => {
    const incl = { ...form, sales: '11,000,000', vat: 'incl' } as StatementForm;
    expect(statement(incl)!.actual.sales).toBeCloseTo(10_000_000);
    expect(statement(incl)!.month.sales).toBeCloseTo(30_000_000);
    expect(statement(incl)!.avgSpend).toBeCloseTo(12_500);
    expect(statement({ ...incl, vat: 'excl' } as StatementForm)!.actual.sales).toBe(11_000_000);
  });
  it('모든 계산기에 반영하고, 지운 값은 함께 지운다', () => {
    const pool = mergeStatement({}, form, form, st);
    expect(fill(pool, 'monthly-profit')).toMatchObject({ sales: '30,000,000', days: '26', avgSpend: '12,500', food: '10,500,000', labor: '8,000,000', rent: '2,200,000' });
    expect(fill(pool, 'break-even')).toMatchObject({ periodSales: '30,000,000', receipts: '2,400', spendMode: 'period', variable: '35', laborMode: 'direct', mgmt: '200,000' });
    expect(fill(pool, 'average-spend')).toEqual({ sales: '30,000,000', receipts: '2,400' });
    expect(fill(pool, 'working-capital')).toEqual({ fixed: '10,200,000', variable: '35' });
    expect(fill(pool, 'franchise-profit')).toMatchObject({ food: '35' });
    expect(fill(pool, 'min-order')).toEqual({ food: '35' });
    const cleared = { ...form, mgmt: '' };
    expect(fill(mergeStatement(pool, form, cleared, statement(cleared)), 'break-even').mgmt).toBeUndefined();
  });
  it('직원 정보로 계산한 인건비는 직원 정보와 함께 넘긴다', () => {
    const staff = { ...form, laborMode: 'calc', labor: '7,000,000', ftCount: '2', ftPay: '2,500,000' } as StatementForm;
    const pool = mergeStatement({}, staff, staff, statement(staff));
    expect(fill(pool, 'break-even')).toMatchObject({ laborMode: 'calc', ftCount: '2', ftPay: '2,500,000' });
    expect(fill(pool, 'monthly-profit').labor).toBe('7,000,000');
  });
});
