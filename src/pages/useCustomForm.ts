import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { parseNumber } from '../calc/format';
import { addHistory, getHistory, useHistory } from '../lib/storage';

/** 전용 화면 공통: 기록 불러오기/저장, 숫자 검증 */
export function useSaved(slug: string) {
  const id = (useLocation().state as { record?: string } | null)?.record;
  const saved = getHistory().find((h) => h.id === id);
  const last = useHistory().find((h) => h.slug === slug);
  const [notice, setNotice] = useState('');
  const save = (raw: Record<string, string>, summary: string, extra?: unknown) =>
    setNotice(addHistory({ slug, raw, summary, extra }) ? '계산기록에 저장했습니다.' : '기기 저장 공간을 사용할 수 없어 저장하지 못했습니다.');
  return { saved, last, notice, setNotice, save };
}

export const numberError = (value: string, { required = false, positive = false, max }: { required?: boolean; positive?: boolean; max?: number } = {}) => {
  const n = parseNumber(value);
  if (n === null) return required ? '값을 입력해 주세요.' : null;
  if (Number.isNaN(n)) return '숫자만 입력해 주세요.';
  if (n < 0) return '0 이상의 값을 입력해 주세요.';
  if (positive && n === 0) return '0보다 큰 값을 입력해 주세요.';
  if (max !== undefined && n > max) return `${max} 이하로 입력해 주세요.`;
  if (n > 1e13) return '값이 너무 큽니다.';
  return null;
};

export const toNumber = (v: string) => parseNumber(v) || 0;
