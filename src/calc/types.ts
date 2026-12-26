import type { Format } from './format';
import type { SourceKey, YearStandard } from '../data/standards';

export type Raw = Record<string, string>;
export type StoreKey = 'monthlyRent' | 'monthlyLabor' | 'avgSpend' | 'businessDays' | 'dailyHours' | 'foodCostRate' | 'deliveryShare';

export interface Field {
  id: string;
  label: string;
  unit?: string;
  type?: 'number' | 'select' | 'date' | 'text' | 'items';
  /** 이 칸 앞에 표시할 묶음 제목 */
  group?: string;
  options?: { value: string; label: string }[];
  /** 입력칸 바로 아래에 보여줄 중간 계산값 */
  preview?: (raw: Raw) => { label: string; value: string } | null;
  /** 선택지를 펼침 목록 대신 버튼으로 보여준다 */
  buttons?: boolean;
  /** 초기값(비워두면 빈칸) */
  initial?: string;
  example: string;
  help?: string;
  optional?: boolean;
  /** 0보다 커야 함 */
  positive?: boolean;
  max?: number;
  storeKey?: StoreKey;
  showIf?: (raw: Raw) => boolean;
}

export interface Result {
  label: string;
  value: number | string;
  format?: Format;
  unit?: string;
  main?: boolean;
  /** 손익처럼 부호에 따라 녹색/적색 표시 */
  signed?: boolean;
  /** 좋음/나쁨 색 직접 지정 (예: 목표 초과) */
  tone?: 'gain' | 'loss' | 'warn';
  /** 결과를 제목별 묶음으로 표시 */
  section?: string;
  strong?: boolean;
  /** 상세 항목: 결과 아래 접는 영역에 표시 */
  detail?: string;
}

export interface Output {
  results: Result[];
  /** 결과의 의미 설명과 규칙 기반 분석 */
  insights: string[];
}

export interface Ctx { std: YearStandard }

export interface Calculator {
  fields: Field[];
  compute: (v: Values, ctx: Ctx) => Output;
  formula: string[];
  basis?: string[];
  sources?: SourceKey[];
  usesYear?: boolean;
  /** 저장해 둔 이전 입력값을 새 입력 형식으로 바꾼다 (원본 기록은 그대로) */
  migrate?: (raw: Raw) => Raw;
}

export interface Values {
  /** 숫자 입력값 (빈 선택 입력은 0) */
  n: (id: string) => number;
  s: (id: string) => string;
  has: (id: string) => boolean;
}

/** 입력 조건상 계산할 수 없는 경우 */
export class CalcError extends Error {}
