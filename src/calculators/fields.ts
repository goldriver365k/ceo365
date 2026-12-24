import type { Field, Result } from '../calc/types';

type Opt = Partial<Field>;
export const num = (id: string, label: string, unit: string, example: string | number, o: Opt = {}): Field =>
  ({ id, label, unit, example: String(example), ...o });
export const won = (id: string, label: string, example: number, o: Opt = {}) => num(id, label, '원', example, o);
export const pc = (id: string, label: string, example: number, o: Opt = {}) => num(id, label, '%', example, { max: 100, ...o });
export const select = (id: string, label: string, options: { value: string; label: string }[], o: Opt = {}): Field =>
  ({ id, label, type: 'select', options, example: options[0].value, ...o });

export const main = (label: string, value: number, o: Partial<Result> = {}): Result => ({ label, value, main: true, ...o });
export const r = (label: string, value: number | string, o: Partial<Result> = {}): Result => ({ label, value, ...o });
export const rp = (label: string, value: number, o: Partial<Result> = {}): Result => ({ label, value, format: 'percent', ...o });
export const rn = (label: string, value: number, unit: string, o: Partial<Result> = {}): Result => ({ label, value, format: 'number', unit, ...o });
export const w = (n: number) => `${Math.round(n).toLocaleString('ko-KR')}원`;
export const f1 = (n: number) => n.toLocaleString('ko-KR', { maximumFractionDigits: 1 });
