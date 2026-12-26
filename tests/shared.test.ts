import { describe, expect, it } from 'vitest';
import { fill, merge } from '../src/lib/shared';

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
    expect(fill(pool, 'rent')).toEqual({});
    expect(fill(pool, 'required-customers')).toEqual({ spend: '12,000', days: '26' });
    expect(fill(pool, 'productivity')).toEqual({ sales: '31,200,000', labor: '9,000,000' });
  });
});
