import { parseNumber } from './format';

/** 항목을 추가할 수 있는 입력칸. 값은 JSON 문자열로 보관한다 */
export interface Item { name: string; amount: string }

export const parseItems = (raw: string | undefined): Item[] => {
  try {
    const list = JSON.parse(raw || '[]');
    return Array.isArray(list) ? list.map((x) => ({ name: String(x?.name ?? ''), amount: String(x?.amount ?? '') })) : [];
  } catch {
    return [];
  }
};
export const itemError = (i: Item) => {
  const n = parseNumber(i.amount);
  return n === null ? null : Number.isNaN(n) ? '숫자만 입력해 주세요.' : n < 0 ? '0 이상의 값을 입력해 주세요.' : n > 1e13 ? '값이 너무 큽니다.' : null;
};
export const sumItems = (raw: string) => parseItems(raw).reduce((s, i) => s + (parseNumber(i.amount) || 0), 0);
