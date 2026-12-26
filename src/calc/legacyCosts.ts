import { parseItems } from './items';

/** 예전 방식(유틸리티 합계·광고비·감가상각비·기타)의 값을 '추가 항목'으로 옮긴다 */
export const legacyCosts = (raw: Record<string, string>): Record<string, string> => {
  const { utility, ads, depreciation, other, ...rest } = raw;
  const list = ([['전기·가스·수도', utility], ['광고비', ads], ['감가상각비', depreciation], ['기타 운영비', other]] as const)
    .filter(([, amount]) => amount && amount !== '0').map(([name, amount]) => ({ name, amount }));
  return list.length ? { ...rest, extras: JSON.stringify([...parseItems(rest.extras), ...list]) } : rest;
};
