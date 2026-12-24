import { pct } from '../calc/common';
import { CalcError, type Calculator, type Values } from '../calc/types';
import { main, num, pc, r, rp, select, w, won } from './fields';

const broker = () => pc('broker', '중개수수료율', 7.8, { help: '이용 중인 배달앱의 요금제를 확인해 입력하세요.' });
const payment = () => pc('payment', '결제수수료율', 3);
const feeVat = () => select('feeVat', '수수료·배달비 부가세', [{ value: '1.1', label: '별도 (10% 더해짐)' }, { value: '1', label: '입력값에 포함' }]);
const vatMul = (v: Values) => Number(v.s('feeVat'));
const basisNote = '수수료율과 배달비는 앱·요금제·시기마다 다릅니다. 정산서의 실제 값을 입력하세요. 예시 값은 특정 업체의 요율이 아닙니다.';

export const deliveryCalculators: Record<string, Calculator> = {
  'delivery-fee': {
    fields: [
      won('amount', '평균 주문금액', 22000, { positive: true }), num('orders', '월 주문 수', '건', 300),
      broker(), payment(), won('rider', '주문당 가게 부담 배달비', 3000), won('ads', '월 광고비', 100000, { optional: true }), feeVat(),
    ],
    compute: (v) => {
      const a = v.n('amount'), m = vatMul(v);
      const per = ((a * (v.n('broker') + v.n('payment'))) / 100 + v.n('rider')) * m;
      const month = per * v.n('orders') + v.n('ads') * m, sales = a * v.n('orders');
      return {
        results: [main('월 배달 수수료 총액', month), r('주문 1건당 수수료·배달비', per), rp('주문금액 대비', pct(per, a)), r('월 배달 매출', sales), r('수수료 차감 후 입금 예상', sales - month, { signed: true })],
        insights: ['식재료비와 포장비는 아직 빼지 않았습니다. 배달 주문당 수익 계산기로 실제 남는 금액을 확인하세요.'],
      };
    },
    formula: ['건당 비용 = (주문금액 × (중개+결제 수수료율) + 배달비) × 부가세', '월 비용 = 건당 비용 × 주문 수 + 광고비'],
    basis: [basisNote],
  },
  'delivery-profit': {
    fields: [
      won('amount', '주문금액(메뉴가 합계)', 22000, { positive: true }), won('food', '식재료비', 7500), won('pack', '포장용기 비용', 900),
      broker(), payment(), won('rider', '가게 부담 배달비', 3000), won('coupon', '가게 부담 할인·쿠폰', 1000, { optional: true }), won('ads', '주문당 광고비', 300, { optional: true }), feeVat(),
    ],
    compute: (v) => {
      const a = v.n('amount'), m = vatMul(v), paid = a - v.n('coupon');
      const fee = ((paid * (v.n('broker') + v.n('payment'))) / 100 + v.n('rider') + v.n('ads')) * m;
      const profit = paid - fee - v.n('food') - v.n('pack');
      return {
        results: [main('주문 1건당 남는 금액', profit, { signed: true }), rp('주문금액 대비 이익률', pct(profit, a), { signed: true }), r('수수료·배달·광고비', fee), r('식재료·포장비', v.n('food') + v.n('pack'))],
        insights: [profit < 0 ? '주문을 받을수록 손해입니다. 가격, 최소 주문금액, 할인 정책을 점검하세요.' : `이 금액에서 인건비·임대료·세금을 더 내야 합니다.`, '배달과 홀 판매 수익을 비교해 보세요.'],
      };
    },
    formula: ['남는 금액 = (주문금액 − 할인) − (수수료 + 배달비 + 광고비) × 부가세 − 식재료비 − 포장비'],
    basis: [basisNote, '음식 판매 부가세는 반영하지 않았습니다.'],
  },
  'hall-vs-delivery': {
    fields: [
      won('hallPrice', '홀 판매가', 11000, { positive: true }), won('delPrice', '배달 판매가', 12000, { positive: true }), won('food', '식재료비', 3800),
      won('hallExtra', '홀 1건당 추가비용(반찬·세척 등)', 500, { optional: true }), pc('card', '홀 카드수수료율', 1),
      won('pack', '배달 포장비', 800), broker(), payment(), won('rider', '가게 부담 배달비', 3000), feeVat(),
    ],
    compute: (v) => {
      const hp = v.n('hallPrice'), dp = v.n('delPrice');
      const hall = hp - v.n('food') - v.n('hallExtra') - (hp * v.n('card')) / 100;
      const del = dp - v.n('food') - v.n('pack') - ((dp * (v.n('broker') + v.n('payment'))) / 100 + v.n('rider')) * vatMul(v);
      return {
        results: [main('홀이 배달보다 더 남는 금액', hall - del, { signed: true }), r('홀 1건당 이익', hall, { signed: true }), r('배달 1건당 이익', del, { signed: true }), rp('홀 이익률', pct(hall, hp)), rp('배달 이익률', pct(del, dp))],
        insights: [hall > del ? `같은 메뉴라면 홀 판매가 1건당 ${w(hall - del)} 더 남습니다.` : `배달이 1건당 ${w(del - hall)} 더 남습니다.`, '홀의 인건비·좌석 비용은 건당 비용에 넣지 않으면 반영되지 않습니다.'],
      };
    },
    formula: ['홀 이익 = 판매가 − 식재료비 − 추가비용 − 카드수수료', '배달 이익 = 판매가 − 식재료비 − 포장비 − (수수료 + 배달비) × 부가세'],
    basis: [basisNote],
  },
  'min-order': {
    fields: [pc('food', '식재료비율', 35), broker(), payment(), won('rider', '가게 부담 배달비', 3000), won('pack', '주문당 포장비', 800), won('target', '주문당 목표 이익', 3000), feeVat()],
    compute: (v) => {
      const m = vatMul(v);
      const share = (v.n('food') + (v.n('broker') + v.n('payment')) * m) / 100;
      if (share >= 1) throw new CalcError('식재료비율과 수수료율의 합이 100% 이상이라 어떤 금액으로도 이익을 낼 수 없습니다.');
      const base = v.n('rider') * m + v.n('pack');
      const min = (base + v.n('target')) / (1 - share);
      return {
        results: [main('권장 최소 주문금액', Math.ceil(min / 100 - 1e-9) * 100), r('본전 주문금액', base / (1 - share))],
        insights: ['권장 금액은 100원 단위로 올림했습니다.'],
      };
    },
    formula: ['최소 주문금액 = (배달비 × 부가세 + 포장비 + 목표이익) ÷ (1 − 식재료비율 − 수수료율 × 부가세)'],
    basis: [basisNote],
  },
  takeout: {
    fields: [
      won('price', '정상 판매가', 12000, { positive: true }), pc('discount', '포장 할인율', 10), won('food', '식재료비', 3800), won('pack', '포장비', 700),
      pc('card', '결제수수료율', 1), num('extra', '할인으로 늘 것으로 보는 월 주문', '건', 60, { optional: true }),
    ],
    compute: (v) => {
      const price = v.n('price'), sell = price * (1 - v.n('discount') / 100);
      const profit = sell * (1 - v.n('card') / 100) - v.n('food') - v.n('pack');
      const results = [main('포장 1건당 이익', profit, { signed: true }), r('할인 적용가', sell), r('1건당 할인액', price - sell), rp('이익률', pct(profit, sell), { signed: true })];
      if (v.n('extra') > 0) results.push(r('추가 주문의 월 이익', profit * v.n('extra'), { signed: true }));
      return { results, insights: ['기존 포장 고객에게 할인해 주는 만큼 이익이 줄어드는 점도 함께 고려하세요.'] };
    },
    formula: ['포장 이익 = 할인가 × (1 − 수수료율) − 식재료비 − 포장비'],
  },
};
