// 과세유형별 판매가 환산 (적정 판매가격 계산기)
export type BizType = 'general' | 'simple' | 'exempt';
export const bizOptions: { value: BizType; label: string }[] = [
  { value: 'general', label: '일반과세자' },
  { value: 'simple', label: '간이과세자(음식점)' },
  { value: 'exempt', label: '면세·납부면제' },
];
/** 간이과세 음식점의 매출 부가세 실부담률: 부가가치율 15% × 세율 10% */
export const SIMPLE_VAT = 0.015;
/** 판매가에서 부가세 부담을 뺀 배율 (간이·면세) */
export const keepRate = (biz: BizType) => (biz === 'simple' ? 1 - SIMPLE_VAT : 1);
