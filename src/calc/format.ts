export const addCommas = (raw: string): string => {
  const cleaned = raw.replace(/[^0-9.\-]/g, '');
  const negative = cleaned.startsWith('-');
  const [int = '', ...rest] = cleaned.replace(/-/g, '').split('.');
  const grouped = int.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return (negative ? '-' : '') + grouped + (rest.length ? '.' + rest.join('') : '');
};

/** 빈값이면 null, 숫자가 아니면 NaN */
export const parseNumber = (raw: string | undefined): number | null => {
  const s = (raw ?? '').replace(/,/g, '').trim();
  if (s === '') return null;
  return /^-?(\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : NaN;
};

export type Format = 'won' | 'percent' | 'number' | 'text';

export const formatValue = (value: number | string, format: Format = 'won', unit = ''): string => {
  if (typeof value === 'string') return value;
  if (!Number.isFinite(value)) return '계산 불가';
  const digits = format === 'won' ? 0 : format === 'percent' ? 1 : 2;
  const n = value.toLocaleString('ko-KR', { maximumFractionDigits: digits });
  const out = n === '-0' ? '0' : n;
  if (format === 'won') return `${out}원`;
  if (format === 'percent') return `${out}%`;
  return `${out}${unit}`;
};
