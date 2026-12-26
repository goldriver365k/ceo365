import { parseNumber } from './format';
import { parseItems } from './items';
import { WEEKS } from './staff';

/** 예전의 '아르바이트 1인 하루 근무시간 × 주 근무일수'를 전원의 월 총 근무시간으로 바꾼다 */
export const ptMonthly = (raw: Record<string, string>): Record<string, string> => {
  if (raw.ptHours === undefined && raw.ptDays === undefined) return raw;
  const { ptHours, ptDays, ...rest } = raw;
  const n = (x?: string) => parseNumber(x ?? '') || 0;
  const total = Math.round((n(raw.ptCount) || 1) * n(ptHours) * n(ptDays) * WEEKS * 10) / 10;
  return rest.ptMonthHours || !total ? rest : { ...rest, ptMonthHours: String(total) };
};

/** 예전 방식(유틸리티 합계·광고비·감가상각비·기타)의 값을 '추가 항목'으로 옮긴다 */
export const legacyCosts = (raw: Record<string, string>): Record<string, string> => {
  const { utility, ads, depreciation, other, ...rest } = ptMonthly(raw);
  const list = ([['전기·가스·수도', utility], ['광고비', ads], ['감가상각비', depreciation], ['기타 운영비', other]] as const)
    .filter(([, amount]) => amount && amount !== '0').map(([name, amount]) => ({ name, amount }));
  return list.length ? { ...rest, extras: JSON.stringify([...parseItems(rest.extras), ...list]) } : rest;
};
