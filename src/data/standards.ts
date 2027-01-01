// 법정 요율·기준 관리 모듈. 값을 바꿀 때는 source 와 history 를 함께 갱신한다.
export const LAST_UPDATED = '2027-01-01';

export interface YearStandard {
  year: number;
  minimumWage: number;
  monthlyHours: number;
  pension: { total: number; floor: number; ceiling: number };
  health: { total: number };
  longTermCareOfIncome: number;
  employment: { unemployment: number; note?: string };
}

export const standards: Record<number, YearStandard> = {
  2026: {
    year: 2026, minimumWage: 10320, monthlyHours: 209,
    pension: { total: 9.5, floor: 410000, ceiling: 6590000 },
    health: { total: 7.19 }, longTermCareOfIncome: 0.9448,
    employment: { unemployment: 1.8 },
  },
  2027: {
    year: 2027, minimumWage: 10700, monthlyHours: 209,
    pension: { total: 10, floor: 410000, ceiling: 6590000 },
    health: { total: 7.19 }, longTermCareOfIncome: 0.9994,
    employment: { unemployment: 2.0 },
  },
};

export const YEARS = Object.keys(standards).map(Number);
export const defaultYear = (now = new Date()) => (now.getFullYear() >= 2027 ? 2027 : 2026);

/** 사업주 고용안정·직업능력개발 요율(%) */
export const employerStabilityRates = [
  { value: '0.25', label: '150명 미만 (0.25%)' },
  { value: '0.45', label: '150명 이상 우선지원대상 (0.45%)' },
  { value: '0.65', label: '150~999명 (0.65%)' },
  { value: '0.85', label: '1,000명 이상 (0.85%)' },
];

/** 카드 우대수수료율(%) — 2025-02-14 시행 */
export const cardRates = [
  { value: '3', label: '연매출 3억원 이하 (영세)', credit: 0.4, debit: 0.15 },
  { value: '5', label: '3억~5억원 (중소)', credit: 1.0, debit: 0.75 },
  { value: '10', label: '5억~10억원 (중소)', credit: 1.15, debit: 0.9 },
  { value: '30', label: '10억~30억원 (중소)', credit: 1.45, debit: 1.15 },
];

/** 인적용역 사업소득 원천징수: 소득세(%)와 그에 붙는 지방소득세(소득세의 %) — 합계 3.3% */
export const businessWithholding = { incomeRate: 3, localOfIncomeTax: 10 };

/** 간이세액표의 8~20세 자녀 공제액(월) — 2026.2.27. 개정, 2026.3.1. 이후 원천징수분 */
export const childCredit = { one: 20_830, two: 45_830, more: 33_330 };

/** 종합소득세 기본세율 (2023년 귀속분부터) */
export const incomeTaxBrackets = [
  { upTo: 14_000_000, rate: 6, deduction: 0 },
  { upTo: 50_000_000, rate: 15, deduction: 1_260_000 },
  { upTo: 88_000_000, rate: 24, deduction: 5_760_000 },
  { upTo: 150_000_000, rate: 35, deduction: 15_440_000 },
  { upTo: 300_000_000, rate: 38, deduction: 19_940_000 },
  { upTo: 500_000_000, rate: 40, deduction: 25_940_000 },
  { upTo: 1_000_000_000, rate: 42, deduction: 35_940_000 },
  { upTo: Infinity, rate: 45, deduction: 65_940_000 },
];

export const vat = { simplifiedThreshold: 104_000_000, exemptThreshold: 48_000_000 };

export const sources = {
  minimumWage: { name: '고용노동부·최저임금위원회 (2027년: 2026.8.5. 고시)', url: 'https://www.minimumwage.go.kr/minWage/policy/decisionMain.do', effective: '매년 1월 1일' },
  pension: { name: '국민연금공단 / 보건복지부', url: 'https://www.korea.kr/news/policyNewsView.do?newsId=148957832', effective: '보험료율 1월 1일, 기준소득월액 상·하한 2026.7.1.~2027.6.30.' },
  health: { name: '보건복지부 (2027년 건강보험료율 동결, 장기요양 0.9994%)', url: 'https://mohw.go.kr/board.es?act=view&bid=0027&list_no=1493144&mid=a10503010100&nPage=1', effective: '2027.1.1.' },
  employment: { name: '고용산재보험료징수법 시행령 (2027년 실업급여 2.0%, 노사 각 1.0%: 고용노동부 보도자료 2026.12.29. 국무회의 의결)', url: 'https://www.moel.go.kr/news/enews/report/enewsView.do?news_seq=20490', effective: '2027.1.1. (2026년 1.8%)' },
  labor: { name: '근로기준법', url: 'https://www.law.go.kr/법령/근로기준법', effective: '현행' },
  withholding: { name: '소득세법(사업소득 원천징수 3%, 지방소득세 별도)', url: 'https://www.law.go.kr/법령/소득세법', effective: '현행' },
  earnedTax: { name: '소득세법 시행령 별표2 근로소득 간이세액표', url: 'https://www.law.go.kr/LSW/lsLawLinkInfo.do?lsJoLnkSeq=1001063628', effective: '2026.3.1. 이후 원천징수분' },
  severance: { name: '근로자퇴직급여 보장법', url: 'https://www.law.go.kr/법령/근로자퇴직급여보장법', effective: '현행' },
  vat: { name: '국세청 부가가치세 안내', url: 'https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?cntntsId=7693&mi=2272', effective: '간이과세 기준 1억400만원: 2024.1.1.~' },
  incomeTax: { name: '국세청 종합소득세 세율', url: 'https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?mi=2227&cntntsId=7667', effective: '2023년 귀속분~' },
  card: { name: '금융위원회 카드 우대수수료율', url: 'https://www.korea.kr/news/policyNewsView.do?newsId=148939594', effective: '2025.2.14.' },
};
export type SourceKey = keyof typeof sources;

export const changeHistory = [
  { date: '2026-12-24', text: '최초 등록: 2026·2027년 최저임금, 4대보험 요율, 부가세·소득세·카드수수료 기준' },
  { date: '2027-01-01', text: '2027년 고용보험 실업급여 보험료율 1.8% → 2.0%(노사 각 1.0%) 반영 (2026.12.29. 국무회의 의결)' },
];
