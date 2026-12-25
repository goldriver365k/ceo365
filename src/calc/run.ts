import { addCommas, parseNumber } from './format';
import { itemError, parseItems } from './items';
import { CalcError, type Calculator, type Ctx, type Field, type Output, type Raw, type Values } from './types';

export const visibleFields = (calc: Calculator, raw: Raw) => calc.fields.filter((f) => !f.showIf || f.showIf(raw));

export const initialRaw = (calc: Calculator): Raw =>
  Object.fromEntries(calc.fields.map((f) => [f.id, f.initial ?? (f.type === 'select' ? f.options![0].value : '')]));

export const exampleRaw = (calc: Calculator): Raw => Object.fromEntries(calc.fields.map((f) => [f.id, f.type ? f.example : addCommas(f.example)]));

export const validateField = (f: Field, value: string | undefined): string | null => {
  if (f.type === 'select') return null;
  if (f.type === 'items') {
    const items = parseItems(value);
    if (!f.optional && !items.some((i) => (parseNumber(i.amount) ?? 0) > 0)) return `${f.itemLabel ?? '항목'} 금액을 1개 이상 입력해 주세요.`;
    return items.map(itemError).find(Boolean) ?? null;
  }
  if (!value?.trim()) return f.optional ? null : '값을 입력해 주세요.';
  if (f.type === 'text') return null;
  if (f.type === 'date') return Number.isNaN(Date.parse(value)) ? '날짜를 확인해 주세요.' : null;
  const n = parseNumber(value)!;
  if (Number.isNaN(n)) return '숫자만 입력해 주세요.';
  if (n < 0) return '0 이상의 값을 입력해 주세요.';
  if (f.positive && n === 0) return '0보다 큰 값을 입력해 주세요.';
  if (f.max !== undefined && n > f.max) return `${f.max.toLocaleString('ko-KR')} 이하로 입력해 주세요.`;
  if (n > 1e13) return '값이 너무 큽니다.';
  return null;
};

export type RunResult =
  | { status: 'ok'; output: Output }
  | { status: 'invalid'; errors: Record<string, string> }
  | { status: 'error'; message: string };

export const runCalculator = (calc: Calculator, raw: Raw, ctx: Ctx): RunResult => {
  const errors: Record<string, string> = {};
  for (const f of visibleFields(calc, raw)) {
    const e = validateField(f, raw[f.id]);
    if (e) errors[f.id] = e;
  }
  if (Object.keys(errors).length) return { status: 'invalid', errors };
  const values: Values = {
    n: (id) => parseNumber(raw[id]) ?? 0,
    s: (id) => raw[id] ?? '',
    has: (id) => !!raw[id]?.trim(),
  };
  try {
    return { status: 'ok', output: calc.compute(values, ctx) };
  } catch (e) {
    if (e instanceof CalcError) return { status: 'error', message: e.message };
    throw e;
  }
};
