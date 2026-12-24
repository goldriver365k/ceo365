import { ceil, pct } from '../calc/common';
import { CalcError, type Calculator } from '../calc/types';
import { f1, main, num, pc, r, rn, rp, w, won } from './fields';

export const operationCalculators: Record<string, Calculator> = {
  'hourly-sales': {
    fields: [won('sales', '하루 매출', 900000), num('hours', '하루 영업시간', '시간', 10, { positive: true, max: 24, storeKey: 'dailyHours' }), num('customers', '하루 고객 수', '명', 75, { optional: true })],
    compute: (v) => {
      const results = [main('시간당 매출', v.n('sales') / v.n('hours'))];
      if (v.n('customers') > 0) results.push(rn('시간당 고객 수', v.n('customers') / v.n('hours'), '명'), r('객단가', v.n('sales') / v.n('customers')));
      return { results, insights: ['시간대별로 나눠 계산하면 한가한 시간의 운영 여부를 판단하기 좋습니다.'] };
    },
    formula: ['시간당 매출 = 하루 매출 ÷ 영업시간'],
  },
  productivity: {
    fields: [won('sales', '월 매출', 30000000), num('hours', '월 총 근로시간(전 직원)', '시간', 600, { positive: true }), won('labor', '월 인건비', 8000000, { optional: true, storeKey: 'monthlyLabor' })],
    compute: (v) => {
      const results = [main('인시매출(1시간당 매출)', v.n('sales') / v.n('hours'))];
      if (v.n('labor') > 0) results.push(r('시간당 인건비', v.n('labor') / v.n('hours')), rp('인건비율', pct(v.n('labor'), v.n('sales'))), rn('인건비 대비 매출', v.n('sales') / v.n('labor'), '배'));
      return { results, insights: ['지난달과 비교해 추세를 보세요. 사장님 근로시간도 넣으면 더 정확합니다.'] };
    },
    formula: ['인시매출 = 매출 ÷ 총 근로시간', '인건비율 = 인건비 ÷ 매출'],
  },
  'seat-turnover': {
    fields: [num('customers', '하루 고객 수', '명', 120), num('seats', '좌석 수', '석', 40, { positive: true }), won('sales', '하루 매출', 1400000, { optional: true }), num('hours', '하루 영업시간', '시간', 10, { optional: true, max: 24, storeKey: 'dailyHours' })],
    compute: (v) => {
      const t = v.n('customers') / v.n('seats');
      const results = [main('좌석 회전율', t, { format: 'number', unit: '회' })];
      if (v.n('sales') > 0) results.push(r('좌석당 하루 매출', v.n('sales') / v.n('seats')));
      if (v.n('sales') > 0 && v.n('hours') > 0) results.push(r('좌석·시간당 매출', v.n('sales') / v.n('seats') / v.n('hours')));
      return { results, insights: [`좌석 하나에 하루 평균 ${f1(t)}명이 앉았습니다. 포장·배달 고객은 빼고 계산하세요.`] };
    },
    formula: ['회전율 = 하루 매장 고객 수 ÷ 좌석 수'],
  },
  staffing: {
    fields: [
      won('sales', '하루 예상 매출', 1200000, { positive: true }), won('target', '목표 인시매출', 50000, { positive: true, help: '우리 가게의 과거 실적을 기준으로 정하세요.' }),
      num('shift', '1인 하루 근무시간', '시간', 8, { positive: true, max: 24 }), num('open', '하루 영업시간', '시간', 12, { positive: true, max: 24, storeKey: 'dailyHours' }),
    ],
    compute: (v) => {
      const hours = v.n('sales') / v.n('target');
      return {
        results: [main('하루 필요 직원 수', ceil(hours / v.n('shift')), { format: 'number', unit: '명' }), rn('하루 필요 총 근로시간', hours, '시간'), rn('평균 동시 근무 인원', hours / v.n('open'), '명')],
        insights: ['바쁜 시간에는 평균보다 많은 인원이 필요합니다. 휴게시간도 따로 확보하세요.'],
      };
    },
    formula: ['필요 근로시간 = 예상 매출 ÷ 목표 인시매출', '필요 인원 = 근로시간 ÷ 1인 근무시간 (올림)'],
  },
  'inventory-turnover': {
    fields: [won('cogs', '기간 사용 식재료비(매출원가)', 9000000, { positive: true }), won('begin', '기초 재고액', 2000000), won('end', '기말 재고액', 1600000), num('days', '기간 일수', '일', 30, { positive: true, max: 366 })],
    compute: (v) => {
      const avg = (v.n('begin') + v.n('end')) / 2;
      if (avg <= 0) throw new CalcError('평균 재고가 0원이면 회전율을 계산할 수 없습니다.');
      const t = v.n('cogs') / avg;
      return {
        results: [main('재고 회전율', t, { format: 'number', unit: '회' }), rn('재고 보유일수', v.n('days') / t, '일'), r('평균 재고액', avg)],
        insights: [`지금 재고는 약 ${f1(v.n('days') / t)}일분입니다. 유통기한보다 길다면 폐기 위험이 있습니다.`],
      };
    },
    formula: ['회전율 = 사용 식재료비 ÷ 평균 재고액', '보유일수 = 기간 일수 ÷ 회전율'],
  },
};

const kg = (n: number) => `${f1(n)}kg`;

export const foodCalculators: Record<string, Calculator> = {
  'recipe-scale': {
    fields: [
      num('base', '기준 레시피 인분', '인분', 4, { positive: true }), num('target', '만들 인분', '인분', 50, { positive: true }),
      { id: 'list', label: '재료 (한 줄에 하나: 이름 분량 단위)', type: 'text', example: '돼지고기 600 g\n양파 2 개\n고추장 90 g\n설탕 2 큰술' },
    ],
    compute: (v) => {
      const k = v.n('target') / v.n('base');
      const rows = v.s('list').split('\n').map((l) => l.trim()).filter(Boolean).map((line) => {
        const m = line.match(/^(.+?)\s+([\d.,]+)\s*(\S*)$/);
        if (!m || Number.isNaN(Number(m[2].replace(/,/g, '')))) throw new CalcError(`"${line}" 줄을 확인해 주세요. 예: 양파 2 개`);
        return rn(m[1], Number(m[2].replace(/,/g, '')) * k, m[3]);
      });
      return { results: [main('배수', k, { format: 'number', unit: '배' }), ...rows], insights: ['대량 조리에서는 수분 증발과 간의 세기가 달라지므로 양념은 8~9할부터 넣어 맞추세요.'] };
    },
    formula: ['환산 분량 = 기준 분량 × (만들 인분 ÷ 기준 인분)'],
  },
  'batch-cost': {
    fields: [
      num('servings', '생산 인분', '인분', 200, { positive: true }), won('main', '주재료비', 500000), won('sub', '부재료·양념비', 120000),
      num('hours', '조리 총 근로시간', '시간', 8, { optional: true }), won('wage', '시간당 인건비', 12000, { optional: true }),
      won('etc', '연료·소모품 등', 40000, { optional: true }), pc('loss', '배식 손실률', 5, { optional: true, max: 90 }),
    ],
    compute: (v) => {
      const food = v.n('main') + v.n('sub'), labor = v.n('hours') * v.n('wage'), total = food + labor + v.n('etc');
      const served = v.n('servings') * (1 - v.n('loss') / 100);
      return { results: [main('1인분 원가', total / served), r('총원가', total), r('1인분 식재료비', food / served), r('총 인건비', labor), rn('실제 제공 인분', served, '인분')], insights: ['손실률만큼 제공 가능한 인분이 줄어 1인분 원가가 높아집니다.'] };
    },
    formula: ['1인분 원가 = (식재료비 + 인건비 + 기타) ÷ (생산 인분 × (1 − 손실률))'],
  },
  'meal-count': {
    fields: [
      num('people', '대상 인원', '명', 450, { positive: true }), pc('rate', '예상 이용률', 82), pc('reserve', '여유분 비율', 3, { optional: true }),
      num('portion', '1인 배식량(품목 하나)', 'g', 150, { optional: true }),
    ],
    compute: (v) => {
      const expected = ceil((v.n('people') * v.n('rate')) / 100), prep = ceil(expected * (1 + v.n('reserve') / 100));
      const results = [main('준비 식수', prep, { format: 'number', unit: '식' }), rn('예상 식수', expected, '식')];
      if (v.n('portion') > 0) results.push(r('필요 조리량', kg((prep * v.n('portion')) / 1000)));
      return { results, insights: ['요일·메뉴별 실제 식수를 기록해 이용률을 보정하면 잔반이 줄어듭니다.'] };
    },
    formula: ['예상 식수 = 대상 인원 × 이용률', '준비 식수 = 예상 식수 × (1 + 여유분)'],
  },
  'order-quantity': {
    fields: [
      num('daily', '하루 예상 판매량', '인분', 60, { positive: true }), num('days', '발주 대상 일수', '일', 3, { positive: true }),
      num('use', '1인분 사용량(손질 후)', 'g', 150, { positive: true }), pc('yield', '손질 수율', 85, { positive: true, initial: '100' }),
      num('stock', '현재 재고', 'kg', 5, { optional: true }), num('safety', '안전 재고', 'kg', 3, { optional: true }),
      num('pack', '발주 단위', 'kg', 10, { optional: true }), won('price', '발주 단위당 가격', 85000, { optional: true }),
    ],
    compute: (v) => {
      const need = (v.n('daily') * v.n('days') * v.n('use')) / (v.n('yield') / 100) / 1000;
      const order = Math.max(0, need + v.n('safety') - v.n('stock'));
      const pack = v.n('pack');
      const units = pack > 0 ? ceil(order / pack) : 0;
      const results = [main('발주 필요량', order, { format: 'number', unit: 'kg' }), r('사용 예정량(손질 전)', kg(need))];
      if (pack > 0) results.push(rn('발주 수량', units, '단위'), r('실제 발주 중량', kg(units * pack)));
      if (pack > 0 && v.has('price')) results.push(r('예상 발주 금액', units * v.n('price')));
      return { results, insights: [order === 0 ? '현재 재고로 충분합니다.' : '납품 소요일 동안의 사용량과 유통기한도 확인하세요.'] };
    },
    formula: ['필요량 = 판매량 × 일수 × 1인분 사용량 ÷ 수율', '발주량 = 필요량 + 안전재고 − 현재재고'],
  },
  'unit-price': {
    fields: [
      won('p1', 'A 상품 가격', 18000, { positive: true }), num('g1', 'A 상품 중량', 'g', 2000, { positive: true }), pc('y1', 'A 상품 수율', 100, { optional: true }),
      won('p2', 'B 상품 가격', 39000, { positive: true }), num('g2', 'B 상품 중량', 'g', 5000, { positive: true }), pc('y2', 'B 상품 수율', 90, { optional: true }),
    ],
    compute: (v) => {
      const unit = (i: 1 | 2) => (v.n(`p${i}`) / (v.n(`g${i}`) * ((v.has(`y${i}`) ? v.n(`y${i}`) : 100) / 100))) * 100;
      const a = unit(1), b = unit(2);
      if (!Number.isFinite(a) || !Number.isFinite(b)) throw new CalcError('수율은 0%보다 커야 합니다.');
      const best = a === b ? '두 상품 동일' : a < b ? 'A 상품' : 'B 상품';
      return {
        results: [{ label: '더 저렴한 상품', value: best, format: 'text', main: true }, r('A 100g당(실사용)', a), r('B 100g당(실사용)', b), rp('가격 차이', pct(Math.abs(a - b), Math.max(a, b)))],
        insights: [a === b ? '실사용 단가가 같습니다.' : `${best}이 100g당 ${w(Math.abs(a - b))} 저렴합니다. 다 쓰기 전에 상하지 않는지 확인하세요.`],
      };
    },
    formula: ['100g당 실사용 가격 = 가격 ÷ (중량 × 수율) × 100'],
  },
  'waste-rate': {
    fields: [num('bought', '사용·입고 중량', 'kg', 50, { positive: true }), num('waste', '폐기 중량', 'kg', 4), won('price', '해당 식재료 구매금액', 300000, { optional: true })],
    compute: (v) => {
      if (v.n('waste') > v.n('bought')) throw new CalcError('폐기 중량이 입고 중량보다 클 수 없습니다.');
      const rate = pct(v.n('waste'), v.n('bought'));
      const results = [main('폐기율', rate, { format: 'percent' }), r('사용한 중량', kg(v.n('bought') - v.n('waste')))];
      if (v.n('price') > 0) results.push(r('폐기 손실 금액', (v.n('price') * rate) / 100));
      return { results, insights: ['폐기 원인(과발주·손질·보관·잔반)을 나눠 기록하면 줄일 곳이 보입니다.'] };
    },
    formula: ['폐기율 = 폐기 중량 ÷ 입고 중량 × 100'],
  },
};
