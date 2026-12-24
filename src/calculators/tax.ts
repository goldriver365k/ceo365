import { floor10, incomeTax, pct } from '../calc/common';
import { type Calculator } from '../calc/types';
import { cardRates, vat } from '../data/standards';
import { main, pc, r, rp, select, w, won } from './fields';

const isGeneral = (raw: Record<string, string>) => raw.type === 'general';
const isSimple = (raw: Record<string, string>) => raw.type === 'simple';

export const taxCalculators: Record<string, Calculator> = {
  'vat-estimate': {
    fields: [
      select('type', '과세유형', [{ value: 'general', label: '일반과세자' }, { value: 'simple', label: '간이과세자' }]),
      won('sales', '매출액(부가세 포함)', 66000000, { help: '일반: 신고기간(6개월) / 간이: 1년 합계' }),
      won('purchase', '세금계산서·카드 매입액(부가세 포함)', 33000000),
      won('credit', '기타 세액공제(직접 입력)', 0, { optional: true, showIf: isGeneral, help: '의제매입세액, 신용카드 발행 공제 등' }),
      pc('ratio', '업종별 부가가치율', 15, { showIf: isSimple, initial: '15', help: '음식점업·소매업 15%. 다른 업종은 국세청 기준을 확인해 입력하세요.' }),
    ],
    compute: (v) => {
      const sales = v.n('sales'), purchase = v.n('purchase');
      if (v.s('type') === 'general') {
        const out = sales / 11, input = purchase / 11, pay = out - input - v.n('credit');
        return {
          results: [main(pay < 0 ? '예상 환급액' : '예상 납부세액', Math.abs(pay)), r('매출세액', out), r('매입세액', input), r('기타 공제', v.n('credit'))],
          insights: ['면세 농수산물 매입은 매입액에서 빼고, 의제매입세액은 기타 세액공제에 입력하세요.', '홈택스 신고 금액과 다를 수 있습니다.'],
        };
      }
      const gross = (sales * v.n('ratio')) / 1000, credit = purchase * 0.005;
      const exempt = sales < vat.exemptThreshold;
      const insights = [exempt ? '연 공급대가 4,800만원 미만은 납부의무가 면제됩니다. 신고는 해야 합니다.' : '공제세액은 매입액의 0.5%만 반영했습니다.'];
      if (sales >= vat.simplifiedThreshold) insights.unshift('⚠ 연 1억400만원 이상이면 간이과세 적용 대상이 아닙니다.');
      return {
        results: [main('예상 납부세액', exempt ? 0 : Math.max(0, gross - credit)), r('산출세액', gross), r('매입 공제', credit)],
        insights,
      };
    },
    formula: ['일반: 매출액÷11 − 매입액÷11 − 기타공제', '간이: 공급대가 × 업종 부가가치율 × 10% − 매입액 × 0.5%'],
    basis: ['부동산임대업·과세유흥장소의 간이과세 기준(4,800만원)은 다릅니다.'],
    sources: ['vat'],
  },
  'vat-split': {
    fields: [
      select('mode', '입력 금액의 종류', [{ value: 'total', label: '합계금액(부가세 포함)' }, { value: 'supply', label: '공급가액(부가세 별도)' }]),
      won('amount', '금액', 110000),
    ],
    compute: (v) => {
      const a = v.n('amount');
      const supply = v.s('mode') === 'total' ? Math.round(a / 1.1) : a;
      const tax = v.s('mode') === 'total' ? a - supply : Math.floor(a * 0.1);
      return { results: [main('부가세', tax), r('공급가액', supply), r('합계금액', supply + tax)], insights: ['원 단위 처리 방식에 따라 거래처 계산서와 1원 차이가 날 수 있습니다.'] };
    },
    formula: ['공급가액 = 합계 ÷ 1.1 (반올림)', '부가세 = 합계 − 공급가액 또는 공급가액 × 10%'],
    sources: ['vat'],
  },
  'income-tax': {
    fields: [won('base', '과세표준(소득금액 − 소득공제)', 40000000), won('credit', '세액공제·감면', 0, { optional: true }), won('paid', '기납부세액(중간예납·원천징수)', 0, { optional: true })],
    compute: (v) => {
      const t = incomeTax(v.n('base'));
      const tax = Math.max(0, t.tax - v.n('credit')), local = floor10(tax * 0.1);
      return {
        results: [main('소득세 + 지방소득세', tax + local), r('종합소득세', tax), r('지방소득세', local), rp('적용 최고세율', t.rate), rp('실효세율', v.n('base') > 0 ? pct(tax + local, v.n('base')) : 0), r('추가 납부(−면 환급) 추정', tax + local - v.n('paid'))],
        insights: ['매출이 아니라 경비와 소득공제를 뺀 과세표준을 입력해야 합니다.', '성실신고, 가산세, 최저한세 등은 반영하지 않습니다.'],
      };
    },
    formula: ['산출세액 = 과세표준 × 세율 − 누진공제', '지방소득세 = 소득세 × 10%'],
    sources: ['incomeTax'],
  },
  'card-fee': {
    fields: [
      select('bracket', '연 매출 구간', cardRates.map(({ value, label }) => ({ value, label }))),
      won('credit', '월 신용카드 매출', 20000000), won('debit', '월 체크카드 매출', 5000000),
      pc('creditRate', '신용카드 수수료율 직접 입력', 0, { optional: true, example: '', help: '일반가맹점(30억 초과) 등은 계약 요율을 입력하세요.' }),
      pc('debitRate', '체크카드 수수료율 직접 입력', 0, { optional: true, example: '' }),
    ],
    compute: (v) => {
      const b = cardRates.find((x) => x.value === v.s('bracket'))!;
      const cr = v.has('creditRate') ? v.n('creditRate') : b.credit, dr = v.has('debitRate') ? v.n('debitRate') : b.debit;
      const c = (v.n('credit') * cr) / 100, d = (v.n('debit') * dr) / 100;
      return {
        results: [main('월 카드 수수료', c + d), r('신용카드 수수료', c), r('체크카드 수수료', d), r('연간 환산', (c + d) * 12), rp('적용 신용카드 요율', cr)],
        insights: [`입금 예상액은 ${w(v.n('credit') + v.n('debit') - c - d)}입니다.`, '결제대행(PG)·간편결제 수수료는 별도일 수 있습니다.'],
      };
    },
    formula: ['수수료 = 카드 매출 × 수수료율'],
    basis: ['영세·중소가맹점 우대수수료율(2025.2.14. 시행). 본인 적용 구간은 여신금융협회·카드사에서 확인하세요.'],
    sources: ['card'],
  },
  withholding: {
    fields: [
      select('mode', '계산 방향', [{ value: 'gross', label: '지급액(세전)에서 실지급액' }, { value: 'net', label: '실지급액에서 세전 금액' }]),
      won('amount', '금액', 1000000),
    ],
    compute: (v) => {
      const a = v.n('amount');
      const gross = v.s('mode') === 'gross' ? a : Math.round(a / 0.967);
      const tax = floor10(gross * 0.03), local = floor10(tax * 0.1);
      return { results: [main(v.s('mode') === 'gross' ? '실지급액' : '세전 지급액', v.s('mode') === 'gross' ? gross - tax - local : gross), r('소득세(3%)', tax), r('지방소득세(0.3%)', local), r('원천징수 합계', tax + local)], insights: ['원천징수한 세금은 지급한 달의 다음 달 10일까지 신고·납부합니다(반기납부 승인자 제외).'] };
    },
    formula: ['소득세 = 지급액 × 3% (10원 미만 절사)', '지방소득세 = 소득세 × 10%'],
    basis: ['인적용역 사업소득(프리랜서) 기준입니다. 근로자를 사업소득자로 처리하면 안 됩니다.'],
    sources: ['incomeTax'],
  },
  'net-income': {
    fields: [
      won('revenue', '연간 매출(부가세 별도)', 300000000), won('expense', '연간 필요경비', 250000000),
      won('deduction', '소득공제 합계', 1500000, { help: '본인·부양가족 공제 등' }), won('credit', '세액공제·감면', 0, { optional: true }),
      won('social', '연간 국민연금·건강보험(사장님 본인)', 4000000, { optional: true }),
    ],
    compute: (v) => {
      const profit = v.n('revenue') - v.n('expense');
      const tax = Math.max(0, incomeTax(profit - v.n('deduction')).tax - v.n('credit'));
      const total = tax + floor10(tax * 0.1);
      const after = profit - total - v.n('social');
      return {
        results: [main('연간 세후 예상 수익', after, { signed: true }), r('월평균', after / 12, { signed: true }), r('세전 사업이익', profit, { signed: true }), r('소득세+지방소득세', total)],
        insights: [profit < 0 ? '비용이 매출보다 커서 손실입니다.' : '간편 추정치입니다. 실제 세액은 장부와 공제 항목에 따라 달라집니다.'],
      };
    },
    formula: ['세전이익 = 매출 − 필요경비', '세후 = 세전이익 − 소득세 − 지방소득세 − 본인 보험료'],
    sources: ['incomeTax'],
  },
};
