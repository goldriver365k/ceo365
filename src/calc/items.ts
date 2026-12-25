import { parseNumber } from './format';

/** 항목을 추가할 수 있는 입력칸. 값은 JSON 문자열로 보관한다 */
export interface Item { name: string; amount: string; qty?: string }

export const parseItems = (raw: string | undefined): Item[] => {
  try {
    const list = JSON.parse(raw || '[]');
    return Array.isArray(list) ? list.map((x) => ({ name: String(x?.name ?? ''), amount: String(x?.amount ?? ''), qty: String(x?.qty ?? '') })) : [];
  } catch {
    return [];
  }
};
const numberProblem = (v: string) => {
  const n = parseNumber(v);
  return n === null ? null : Number.isNaN(n) ? '숫자만 입력해 주세요.' : n < 0 ? '0 이상의 값을 입력해 주세요.' : n > 1e13 ? '값이 너무 큽니다.' : null;
};
export const itemError = (i: Item) => numberProblem(i.amount) ?? numberProblem(i.qty ?? '');
export const sumItems = (raw: string) => parseItems(raw).reduce((s, i) => s + (parseNumber(i.amount) || 0), 0);

/** 메뉴 가격의 평균. 판매 수량을 비우면 1로 본다. 가격이 없는 줄은 제외 */
export const averagePrice = (raw: string) => {
  const rows = parseItems(raw)
    .map((i) => ({ price: parseNumber(i.amount) || 0, qty: parseNumber(i.qty ?? '') ?? 1 }))
    .filter((x) => x.price > 0 && x.qty > 0);
  const qty = rows.reduce((s, x) => s + x.qty, 0);
  return qty ? rows.reduce((s, x) => s + x.price * x.qty, 0) / qty : 0;
};
