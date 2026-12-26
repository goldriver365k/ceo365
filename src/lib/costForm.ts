// 고정비·인건비 입력을 쓰는 화면(첫 화면 손익계산서, 월 순이익)의 공통 처리
import { parseNumber } from '../calc/format';
import { validateField, visibleFields } from '../calc/run';
import type { Calculator, Raw } from '../calc/types';
import { costFields, costParts } from '../calculators/profit';
import { defaultYear, standards } from '../data/standards';

// 예시 숫자는 입력값으로 보일 수 있어 비운다
const calc = { fields: costFields().map((f) => ({ ...f, storeKey: undefined, example: '' })) } as unknown as Calculator;
export const costIds = calc.fields.map((f) => f.id);
export const visibleCostFields = (raw: Raw) => visibleFields(calc, raw);
export const costError = (raw: Raw) => visibleCostFields(raw).some((f) => validateField(f, raw[f.id]) !== null);
export const costsOf = (raw: Raw) => costParts({ n: (id) => parseNumber(raw[id] ?? '') || 0, s: (id) => raw[id] ?? '' }, standards[defaultYear()]);
