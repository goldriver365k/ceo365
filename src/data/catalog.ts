// 전체 카테고리·계산기 목록의 단일 원본. 빌드 스크립트(Node)에서도 읽으므로 import 를 두지 않는다.
export interface Category { id: string; name: string; icon: string }
export interface CalcMeta { slug: string; category: string; name: string; keywords: string; description: string }

export const categories: Category[] = [
  { id: 'cost', name: '원가·판매가격', icon: 'utensils' },
  { id: 'labor', name: '급여·인건비', icon: 'users' },
  { id: 'profit', name: '매출·손익', icon: 'trending' },
  { id: 'delivery', name: '배달·포장', icon: 'bike' },
  { id: 'tax', name: '세금·수수료', icon: 'receipt' },
  { id: 'startup', name: '창업·프랜차이즈', icon: 'store' },
  { id: 'finance', name: '자금·대출', icon: 'wallet' },
  { id: 'operation', name: '매장·운영관리', icon: 'clipboard' },
  { id: 'food', name: '외식업 전문 도구', icon: 'chef' },
  { id: 'support', name: '소상공인 지원정보', icon: 'landmark' },
];

const c = (category: string, slug: string, name: string, keywords: string, description: string): CalcMeta =>
  ({ category, slug, name, keywords, description });

export const calculators: CalcMeta[] = [
  c('cost', 'food-cost', '메뉴 원가 계산기', '원가 메뉴 식재료 레시피 마진 판매가', '식재료 구매가격과 수율로 판매메뉴의 원가율, 공헌이익, 권장 판매가격을 계산합니다.'),
  c('cost', 'yield', '식재료 수율 계산기', '수율 손질 식재료 원가 실중량', '손질 전후 중량으로 수율과 실사용 1kg당 원가를 계산합니다.'),
  c('cost', 'food-cost-ratio', '식재료 원가율 계산기', '원가율 식재료 원가 비율 재고', '재고와 매입액으로 사용한 식재료비와 원가율을 계산합니다.'),
  c('cost', 'selling-price', '적정 판매가격 계산기', '판매가 가격 원가율 마진 적정가', '1인분 원가와 목표 원가율로 적정 판매가격을 계산합니다.'),
  c('cost', 'margin', '판매 마진율 계산기', '마진 마진율 이익률 마크업', '판매가와 원가로 마진액, 마진율, 마크업률을 계산합니다.'),
  c('cost', 'cost-increase', '식재료비 인상 영향 계산기', '식재료 인상 물가 원가 상승 가격 인상', '식재료비가 오를 때 원가율과 이익 변화, 필요한 가격 인상률을 계산합니다.'),

  c('labor', 'wage', '급여 실지급액 계산기', '월급 시급 일급 급여 직원 알바 최저임금 실수령 실지급 4대보험 3.3 주휴수당 인건비', '시급·근무시간 또는 월급여를 넣으면 4대보험이나 3.3%를 뺀 실지급액을 계산합니다.'),
  c('labor', 'weekly-holiday-pay', '주휴수당 계산기', '주휴 주휴수당 알바 직원 급여', '주 소정근로시간으로 주휴수당과 월 환산액을 계산합니다.'),
  c('labor', 'overtime-pay', '연장·야간·휴일근로수당 계산기', '연장 야간 휴일 가산수당 직원 급여', '사업장 규모에 따른 연장·야간·휴일근로수당을 계산합니다.'),
  c('labor', 'insurance', '4대보험 및 사업주 부담금 계산기', '4대보험 국민연금 건강보험 고용보험 산재 직원 월급 공제', '월 보수액으로 근로자 공제액과 사업주 부담금을 계산합니다.'),
  c('labor', 'severance', '퇴직금 계산기', '퇴직금 퇴직 직원 평균임금', '입사일, 퇴사일, 최근 3개월 급여로 예상 퇴직금을 계산합니다.'),
  c('labor', 'labor-cost', '인건비 계산기', '인건비 직원 급여 월급 알바 총인건비', '직원 급여, 보험, 퇴직금 적립까지 포함한 월 인건비를 계산합니다.'),

  c('profit', 'break-even', '손익분기점 계산기', '본전 손익분기 BEP 고정비 인건비 변동비 손익', '임대료·유틸리티·인건비와 변동비율로 손익분기 매출과 하루 필요 고객 수를 계산합니다.'),
  c('profit', 'monthly-profit', '월 예상 순이익 계산기', '손익 순이익 영업이익 매장 손익계산기 수익 임대료 인건비 시뮬레이션', '매장 손익계산기. 월 매출과 비용으로 영업이익, 손익분기점, 비용 구성을 분석하고 시뮬레이션합니다.'),
  c('profit', 'target-sales', '목표 매출 계산기', '목표 매출 목표이익 월매출', '임대료·유틸리티·인건비와 목표 이익으로 필요한 월매출과 하루 고객 수를 계산합니다.'),
  c('profit', 'required-customers', '하루 필요 고객 수 계산기', '고객 손님 객수 본전 필요 고객', '목표 월매출과 객단가로 하루에 필요한 고객 수를 계산합니다.'),
  c('profit', 'average-spend', '고객 객단가 계산기', '객단가 고객 손님 테이블 단가', '매출과 고객 수로 객단가를 계산합니다.'),
  c('profit', 'sales-growth', '매출 증감률 계산기', '매출 증감 성장률 전월 전년 비교', '이전 매출과 이번 매출의 증감액과 증감률을 계산합니다.'),

  c('delivery', 'delivery-fee', '배달앱 수수료 계산기', '배달 수수료 배민 쿠팡이츠 요기요 중개 결제', '중개수수료, 결제수수료, 배달비 부담액을 계산합니다.'),
  c('delivery', 'delivery-profit', '배달 주문당 수익 계산기', '배달 마진 수익 원가 포장 주문', '배달 주문 1건에서 실제로 남는 금액을 계산합니다.'),
  c('delivery', 'hall-vs-delivery', '홀·배달 수익 비교 계산기', '홀 배달 비교 마진 수익', '같은 메뉴를 홀에서 팔 때와 배달할 때의 수익을 비교합니다.'),
  c('delivery', 'min-order', '배달 최소 주문금액 계산기', '배달 최소주문 주문금액 배달비', '원하는 주문당 이익을 남기는 최소 주문금액을 계산합니다.'),
  c('delivery', 'takeout', '포장 할인 및 수익 계산기', '포장 할인 테이크아웃 수익', '포장 할인 시 주문당 수익을 배달과 비교합니다.'),

  c('tax', 'vat-estimate', '부가가치세 예상 계산기', '부가세 부가가치세 간이과세 일반과세 세금 신고', '과세유형별 예상 부가가치세 납부액을 계산합니다.'),
  c('tax', 'vat-split', '공급가액·부가세 계산기', '공급가액 부가세 합계금액 세금계산서', '합계금액과 공급가액, 부가세를 서로 환산합니다.'),
  c('tax', 'income-tax', '종합소득세 예상 계산기', '종합소득세 소득세 지방소득세 세금', '과세표준으로 예상 종합소득세와 지방소득세를 계산합니다.'),
  c('tax', 'card-fee', '카드 결제 수수료 계산기', '카드 수수료 우대수수료 가맹점 체크카드 신용카드', '연매출 구간별 우대수수료율로 카드 수수료를 계산합니다.'),
  c('tax', 'withholding', '사업소득 원천징수 계산기', '원천징수 3.3 프리랜서 사업소득', '3.3% 원천징수액과 실지급액을 계산합니다.'),
  c('tax', 'net-income', '세전·세후 예상 수익 계산기', '세전 세후 순이익 세금 실수익', '연간 사업이익에서 소득세를 뺀 예상 세후 금액을 계산합니다.'),

  c('startup', 'startup-cost', '총창업비용 계산기', '창업 비용 보증금 권리금 인테리어 투자', '보증금, 권리금, 인테리어 등 총창업비용을 계산합니다.'),
  c('startup', 'payback', '창업비용 회수기간 계산기', '회수기간 투자 회수 투자비용 ROI', '투자비와 월 이익으로 회수기간과 연 투자수익률을 계산합니다.'),
  c('startup', 'franchise-profit', '프랜차이즈 가맹점 수익 계산기', '프랜차이즈 가맹점 수익 로열티 본사', '가맹점의 월 예상 영업이익을 계산합니다.'),
  c('startup', 'royalty', '가맹 로열티 계산기', '로열티 가맹 프랜차이즈 본사 수수료', '정률·정액 로열티와 광고분담금을 계산합니다.'),
  c('startup', 'rent', '적정 임대료 계산기', '임대료 월세 관리비 적정 상가', '예상 매출과 목표 임대료 비중으로 감당 가능한 월세를 계산합니다.'),

  c('finance', 'loan-interest', '대출이자 계산기', '대출 이자 만기일시 금리', '대출금과 금리로 월 이자와 총이자를 계산합니다.'),
  c('finance', 'loan-repayment', '원리금 상환 계산기', '원리금 균등 원금균등 상환 대출', '원리금균등·원금균등 상환액을 계산합니다.'),
  c('finance', 'working-capital', '필요 운영자금 계산기', '운영자금 예비비 고정비 자금', '고정비와 초기 손실을 버티는 데 필요한 운영자금을 계산합니다.'),
  c('finance', 'cash-flow', '월별 현금흐름 계산기', '현금흐름 자금 수입 지출 잔액', '월 수입과 지출로 6개월 현금 잔액을 전망합니다.'),
  c('finance', 'fund-gap', '여유자금 및 자금 부족액 계산기', '여유자금 부족 자금 지급', '보유 현금과 예정 수입·지출로 남거나 모자라는 금액을 계산합니다.'),

  c('operation', 'hourly-sales', '시간당 매출 계산기', '시간당 매출 영업시간', '하루 매출과 영업시간으로 시간당 매출을 계산합니다.'),
  c('operation', 'productivity', '직원 노동생산성 계산기', '노동생산성 인시매출 직원 인건비율', '직원 근로 1시간당 매출과 인건비율을 계산합니다.'),
  c('operation', 'seat-turnover', '좌석 회전율 계산기', '회전율 좌석 테이블 손님', '좌석 회전율과 좌석당 매출을 계산합니다.'),
  c('operation', 'staffing', '적정 직원 수 계산기', '직원 수 인력 배치 인원', '매출과 목표 인시매출로 필요한 근무 인원을 계산합니다.'),
  c('operation', 'inventory-turnover', '재고 회전율 계산기', '재고 회전율 식자재 재고일수', '매출원가와 평균재고로 재고 회전율과 보유일수를 계산합니다.'),

  c('food', 'recipe-scale', '레시피 인분 및 배수 변환 계산기', '레시피 인분 배수 변환 대량 조리', '기준 레시피를 원하는 인분에 맞게 환산합니다.'),
  c('food', 'batch-cost', '대량조리 원가 계산기', '대량조리 원가 1인분 급식', '대량 조리의 총원가와 1인분 원가를 계산합니다.'),
  c('food', 'meal-count', '단체급식 식수 계산기', '급식 식수 인원 단체', '대상 인원과 이용률로 예상 식수와 준비량을 계산합니다.'),
  c('food', 'order-quantity', '식재료 발주량 계산기', '발주 주문량 식자재 재고 식재료', '예상 판매량, 1인분 사용량, 수율, 재고로 발주량을 계산합니다.'),
  c('food', 'unit-price', '식재료 단위별 가격 비교 계산기', '단가 비교 kg당 g당 식재료 구매 가격', '용량이 다른 상품의 100g당 가격을 비교합니다.'),
  c('food', 'waste-rate', '식재료 폐기율 계산기', '폐기율 버리는 손실 식재료', '폐기량과 폐기율, 손실 금액을 계산합니다.'),
];

export const supportPages = [
  { slug: 'government', name: '정부지원사업 안내', keywords: '정부지원 지원금 사업 공고', description: '정부·공공기관의 소상공인 지원사업 공고를 확인하는 공식 경로를 안내합니다.' },
  { slug: 'policy-loan', name: '소상공인 정책자금 안내', keywords: '정책자금 대출 융자 소진공', description: '소상공인 정책자금 공고와 신청 공식 경로를 안내합니다.' },
  { slug: 'employment', name: '고용지원금 안내', keywords: '고용지원금 채용 직원 장려금', description: '고용장려금·지원금의 공식 확인 경로를 안내합니다.' },
  { slug: 'startup', name: '창업지원사업 안내', keywords: '창업지원 예비창업 K-Startup', description: '창업지원사업의 공식 확인 경로를 안내합니다.' },
  { slug: 'education', name: '소상공인 교육 및 컨설팅 안내', keywords: '교육 컨설팅 상담', description: '소상공인 교육·컨설팅의 공식 신청 경로를 안내합니다.' },
];

export const popularSlugs = ['food-cost', 'break-even', 'labor-cost', 'delivery-profit', 'monthly-profit', 'selling-price'];
