import { bizOptions, keepRate, type BizType } from '../calc/menuCost';
import { ceil, pct } from '../calc/common';
import { CalcError, type Calculator } from '../calc/types';
import { f1, main, num, pc, r, rn, rp, w, won, select } from './fields';

export const costCalculators: Record<string, Calculator> = {
  yield: {
    fields: [
      num('before', '손질 전 중량', 'g', 1000, { positive: true }),
      num('after', '손질 후 사용 가능 중량', 'g', 800),
      won('price', '구매가격(손질 전 중량 기준)', 12000, { optional: true }),
    ],
    compute: (v) => {
      const before = v.n('before'), after = v.n('after'), price = v.n('price');
      if (after > before) throw new CalcError('손질 후 중량이 손질 전보다 클 수 없습니다. 입력값을 확인해 주세요.');
      const y = pct(after, before);
      const results = [main('수율', y, { format: 'percent' }), rn('손실 중량', before - after, 'g'), rp('폐기율', 100 - y)];
      const insights = [`구매한 100g 중 실제로 쓸 수 있는 양은 약 ${f1(y)}g입니다.`];
      if (price > 0 && after > 0) {
        results.push(r('구매가 기준 1kg당', (price / before) * 1000), r('실사용 1kg당 원가', (price / after) * 1000));
        insights.push(`원가를 계산할 때는 ${w((price / after) * 1000)}/kg 를 적용해야 손해가 나지 않습니다.`);
      }
      return { results, insights };
    },
    formula: ['수율(%) = 손질 후 중량 ÷ 손질 전 중량 × 100', '실사용 1kg당 원가 = 구매가격 ÷ 손질 후 중량(kg)'],
  },
  'food-cost-ratio': {
    fields: [
      won('begin', '기초 재고액', 2000000), won('purchase', '기간 중 매입액', 9000000),
      won('end', '기말 재고액', 1500000), won('sales', '같은 기간 매출액', 30000000, { positive: true }),
    ],
    compute: (v) => {
      const used = v.n('begin') + v.n('purchase') - v.n('end');
      if (used < 0) throw new CalcError('기말 재고가 기초 재고와 매입액의 합보다 큽니다. 재고액을 확인해 주세요.');
      const rate = pct(used, v.n('sales'));
      return {
        results: [main('식재료 원가율', rate, { format: 'percent' }), r('사용한 식재료비', used)],
        insights: [`매출 1만원당 식재료비로 약 ${w(rate * 100)}을 사용했습니다.`, '메뉴별 원가를 점검하려면 메뉴 원가 계산기를 함께 사용해 보세요.'],
      };
    },
    formula: ['사용 식재료비 = 기초재고 + 매입액 − 기말재고', '원가율 = 사용 식재료비 ÷ 매출액 × 100'],
    basis: ['매입액·재고액·매출액은 모두 부가세 포함 또는 모두 별도로 같은 기준을 사용하세요.'],
  },
  'selling-price': {
    fields: [
      select('biz', '사업자 과세유형', bizOptions),
      won('cost', '1인분 원가', 3200, { positive: true, help: '일반과세자는 부가세를 뺀 금액, 간이·면세는 지불한 금액' }),
      pc('rate', '목표 원가율', 32, { positive: true }),
    ],
    compute: (v) => {
      const cost = v.n('cost'), price = cost / (v.n('rate') / 100);
      const biz = v.s('biz') as BizType;
      if (biz !== 'general') {
        const sale = ceil(price / keepRate(biz) / 100) * 100, received = sale * keepRate(biz);
        return {
          results: [main('권장 판매가', sale), r(biz === 'simple' ? '부가세 부담을 뺀 금액' : '받는 금액', received), r('1개당 매출총이익', received - cost), rp('마진율', pct(received - cost, received))],
          insights: [biz === 'simple' ? '간이과세(음식점)의 부가세 부담 약 1.5%를 반영해 100원 단위로 올림했습니다.' : '부가세를 더하지 않고 100원 단위로 올림했습니다.'],
        };
      }
      return {
        results: [main('권장 판매가(부가세 포함)', ceil((price * 1.1) / 100) * 100), r('공급가액(부가세 별도)', price), r('1개당 매출총이익', price - cost), rp('마진율', pct(price - cost, price))],
        insights: ['부가세 포함 권장가는 100원 단위로 올림했습니다. 실제 판매가는 상권과 경쟁 가격을 함께 고려하세요.'],
      };
    },
    formula: ['공급가액 = 원가 ÷ 목표 원가율', '일반과세: 판매가 = 공급가액 × 1.1', '간이(음식점): 판매가 = 공급가액 ÷ (1 − 1.5%) · 면세: 판매가 = 공급가액 (모두 100원 올림)'],
    basis: ['원가율은 부가세 부담을 뺀 금액끼리 비교합니다.', '간이 1.5% = 음식점업 부가가치율 15% × 10%.'],
  },
  margin: {
    fields: [won('price', '판매가격', 10000, { positive: true }), won('cost', '원가', 3500)],
    compute: (v) => {
      const price = v.n('price'), cost = v.n('cost'), m = price - cost;
      return {
        results: [main('마진율', pct(m, price), { format: 'percent', signed: true }), r('마진액', m, { signed: true }), rp('마크업률(원가 대비)', pct(m, cost)), rp('원가율', pct(cost, price))],
        insights: [m < 0 ? `팔수록 1개당 ${w(-m)}씩 손해입니다.` : `1개를 팔면 원가를 빼고 ${w(m)}이 남습니다. 인건비·임대료 등은 아직 빼지 않은 금액입니다.`],
      };
    },
    formula: ['마진액 = 판매가 − 원가', '마진율 = 마진액 ÷ 판매가 × 100', '마크업률 = 마진액 ÷ 원가 × 100'],
    basis: ['판매가와 원가는 같은 부가세 기준으로 입력하세요.'],
  },
  'cost-increase': {
    fields: [
      won('price', '현재 판매가격', 10000, { positive: true }), won('cost', '현재 1개당 식재료비', 3500),
      pc('up', '식재료비 인상률', 10, { max: 1000 }), num('qty', '월 판매 수량', '개', 1000, { optional: true }),
    ],
    compute: (v) => {
      const price = v.n('price'), cost = v.n('cost'), next = cost * (1 + v.n('up') / 100), qty = v.n('qty');
      const keep = cost > 0 ? next / (cost / price) : price;
      const results = [
        main('인상 후 원가율', pct(next, price), { format: 'percent' }), rp('현재 원가율', pct(cost, price)),
        r('1개당 이익 감소', next - cost), r('원가율 유지 판매가', keep), rp('필요한 가격 인상률', pct(keep - price, price)),
      ];
      if (qty > 0) results.push(r('월 이익 감소액', (next - cost) * qty));
      return { results, insights: ['판매가격 변경에 따른 이익 변화를 확인하세요. 가격을 올리면 판매량이 달라질 수 있습니다.'] };
    },
    formula: ['인상 후 식재료비 = 현재 식재료비 × (1 + 인상률)', '원가율 유지 판매가 = 인상 후 식재료비 ÷ 현재 원가율'],
  },
};
