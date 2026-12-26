import { describe, expect, it } from 'vitest';
import { clearFromPool } from '../src/lib/shared';

describe('손익계산서 전체 지우기', () => {
  it('손익계산서 자료만 빼고 다른 값은 남긴다', () => {
    const pool = { rent: '2,000,000', electric: '300,000', monthlySales: '30,000,000', food: '10,000,000', ptMonthHours: '160', hourly: '10,320', menuPrice: '9,000' };
    expect(clearFromPool(pool)).toEqual({ hourly: '10,320', menuPrice: '9,000' });
  });
});
