import { loanAnnuity, pct } from '../calc/common';
import { CalcError, type Calculator } from '../calc/types';
import { f1, main, num, pc, r, rn, rp, select, w, won } from './fields';

const months = (label = '대출 기간') => num('months', label, '개월', 60, { positive: true, max: 600 });
const principal = () => won('principal', '대출금', 50000000, { positive: true });
const rateF = () => pc('rate', '연 이자율', 5, { max: 100 });

export const startupCalculators: Record<string, Calculator> = {
  'startup-cost': {
    fields: [
      won('deposit', '임차 보증금', 30000000), won('premium', '권리금', 20000000, { optional: true }), won('franchise', '가맹비·교육비', 10000000, { optional: true }),
      won('interior', '인테리어·간판', 35000000), won('equipment', '주방설비·집기', 20000000), won('goods', '초도 식자재·물품', 5000000),
      won('etc', '인허가·홍보·기타', 3000000, { optional: true }), pc('reserve', '예비비 비율', 10, { optional: true }),
    ],
    compute: (v) => {
      const base = ['deposit', 'premium', 'franchise', 'interior', 'equipment', 'goods', 'etc'].reduce((s, k) => s + v.n(k), 0);
      const reserve = (base * v.n('reserve')) / 100, total = base + reserve;
      return {
        results: [main('총창업비용', total), r('예비비', reserve), r('보증금 제외 투자비', total - v.n('deposit')), rp('시설(인테리어·설비) 비중', pct(v.n('interior') + v.n('equipment'), total))],
        insights: ['운영자금은 필요 운영자금 계산기로 따로 준비하세요.', '보증금은 돌려받을 수 있지만 권리금·인테리어는 회수가 어렵습니다.'],
      };
    },
    formula: ['총창업비용 = 각 항목 합계 × (1 + 예비비율)'],
  },
  payback: {
    fields: [
      won('invest', '총투자비', 120000000, { positive: true }), won('profit', '월 예상 영업이익', 4000000),
      won('deposit', '돌려받을 보증금', 30000000, { optional: true }), won('owner', '월 사장님 인건비(이익에서 차감)', 0, { optional: true }),
    ],
    compute: (v) => {
      const recover = v.n('invest') - v.n('deposit'), profit = v.n('profit') - v.n('owner');
      if (recover < 0) throw new CalcError('보증금이 총투자비보다 클 수 없습니다.');
      if (profit <= 0) throw new CalcError('월 이익이 0원 이하라서 투자비를 회수할 수 없습니다.');
      const m = recover / profit;
      return {
        results: [main('투자비 회수기간', m, { format: 'number', unit: '개월' }), rn('연 환산', m / 12, '년'), rp('연 투자수익률', pct(profit * 12, v.n('invest'))), r('회수해야 할 금액', recover)],
        insights: [`지금의 이익이 유지되면 약 ${f1(Math.ceil(m))}개월 뒤에 원금을 회수합니다. 세금과 매출 변동은 반영하지 않았습니다.`],
      };
    },
    formula: ['회수기간(개월) = (총투자비 − 보증금) ÷ (월 이익 − 사장 인건비)', '연 투자수익률 = 월 이익 × 12 ÷ 총투자비'],
  },
  'franchise-profit': {
    fields: [
      won('sales', '월 매출', 35000000, { positive: true }), pc('food', '원부자재비율', 38), pc('royalty', '로열티율', 3, { optional: true }), pc('ad', '광고분담률', 2, { optional: true }),
      pc('fee', '카드·배달 수수료율', 8, { optional: true }), won('labor', '인건비', 8000000, { storeKey: 'monthlyLabor' }), won('rent', '임대료·관리비', 3000000, { storeKey: 'monthlyRent' }),
      won('other', '공과금·기타', 2000000),
    ],
    compute: (v) => {
      const s = v.n('sales');
      const variable = (s * (v.n('food') + v.n('royalty') + v.n('ad') + v.n('fee'))) / 100;
      const fixed = v.n('labor') + v.n('rent') + v.n('other');
      const profit = s - variable - fixed;
      return {
        results: [main('월 예상 영업이익', profit, { signed: true }), rp('영업이익률', pct(profit, s), { signed: true }), r('변동비', variable), r('고정비', fixed), r('본사 지급(로열티+광고)', (s * (v.n('royalty') + v.n('ad'))) / 100)],
        insights: ['세전 영업이익이며 소득세와 대출 원리금은 빼지 않았습니다.', '정보공개서의 평균매출은 내 점포 매출을 보장하지 않습니다.'],
      };
    },
    formula: ['영업이익 = 매출 − 매출 × (원부자재+로열티+광고+수수료율) − 인건비 − 임대료 − 기타'],
    basis: ['모든 금액은 부가세 별도 기준으로 통일하세요.'],
  },
  royalty: {
    fields: [
      won('sales', '월 매출(부가세 별도)', 35000000), pc('rate', '정률 로열티율', 3, { optional: true }), won('fixed', '정액 로열티', 0, { optional: true }),
      pc('ad', '광고분담률', 2, { optional: true }), select('vat', '로열티 부가세', [{ value: '1.1', label: '별도 (10% 더해짐)' }, { value: '1', label: '없음·포함' }]),
    ],
    compute: (v) => {
      const s = v.n('sales'), m = Number(v.s('vat'));
      const roy = ((s * v.n('rate')) / 100 + v.n('fixed')) * m, ad = ((s * v.n('ad')) / 100) * m;
      return { results: [main('월 본사 지급액', roy + ad), r('로열티', roy), r('광고분담금', ad), r('연간 환산', (roy + ad) * 12), rp('매출 대비', pct(roy + ad, s))], insights: ['산정 기준(총매출·순매출)은 가맹계약서를 확인하세요.'] };
    },
    formula: ['지급액 = (매출 × 로열티율 + 정액 + 매출 × 광고분담률) × 부가세'],
  },
  rent: {
    fields: [
      won('sales', '예상 월 매출', 30000000, { positive: true }), pc('ratio', '목표 임대료 비중(관리비 포함)', 10, { help: '업종과 상권에 따라 다르므로 직접 정해 주세요.' }),
      won('fee', '월 관리비', 300000, { optional: true }), won('rent', '검토 중인 월세', 3000000, { optional: true, storeKey: 'monthlyRent' }),
    ],
    compute: (v) => {
      const budget = (v.n('sales') * v.n('ratio')) / 100, max = budget - v.n('fee');
      const results = [main('감당 가능한 월세', Math.max(0, max)), r('임대료+관리비 예산', budget)];
      const insights = ['임대료 비중 목표는 업계 표준이 아니라 사장님이 정한 기준입니다.'];
      if (v.has('rent')) {
        const share = pct(v.n('rent') + v.n('fee'), v.n('sales'));
        results.push(rp('검토 월세의 매출 비중', share));
        insights.unshift(share > v.n('ratio') ? `검토 중인 임대료는 목표보다 높습니다. 비중 ${v.n('ratio')}%를 맞추려면 월매출 ${w(((v.n('rent') + v.n('fee')) * 100) / v.n('ratio'))}이 필요합니다.` : '검토 중인 임대료는 목표 범위 안입니다.');
      }
      return { results, insights };
    },
    formula: ['감당 가능 월세 = 월 매출 × 목표 비중 − 관리비'],
  },
};

export const financeCalculators: Record<string, Calculator> = {
  'loan-interest': {
    fields: [principal(), rateF(), months()],
    compute: (v) => {
      const m = (v.n('principal') * v.n('rate')) / 1200, total = m * v.n('months');
      return { results: [main('월 이자', m), r('총 이자', total), r('만기 상환 총액', v.n('principal') + total)], insights: ['만기일시상환(이자만 내다가 원금을 한 번에 상환) 기준입니다.'] };
    },
    formula: ['월 이자 = 대출금 × 연 이자율 ÷ 12'],
    basis: ['일 단위 이자 계산·중도상환수수료는 반영하지 않습니다.'],
  },
  'loan-repayment': {
    fields: [
      principal(), rateF(), months('총 대출 기간'),
      select('method', '상환 방식', [{ value: 'annuity', label: '원리금균등' }, { value: 'principal', label: '원금균등' }]),
      num('grace', '거치기간(이자만 납부)', '개월', 0, { optional: true }),
    ],
    compute: (v) => {
      const p = v.n('principal'), rt = v.n('rate') / 1200, total = v.n('months'), grace = v.n('grace'), n = total - grace;
      if (n <= 0) throw new CalcError('거치기간은 총 대출 기간보다 짧아야 합니다.');
      const graceInterest = p * rt * grace;
      if (v.s('method') === 'annuity') {
        const m = loanAnnuity(p, v.n('rate'), n), interest = graceInterest + m * n - p;
        return { results: [main('월 상환액(원리금)', m), r('총 이자', interest), r('총 상환액', p + interest), r('거치 중 월 이자', grace ? p * rt : 0)], insights: ['매달 같은 금액을 갚습니다. 월 현금흐름을 예측하기 쉽습니다.'] };
      }
      const part = p / n, interest = graceInterest + (p * rt * (n + 1)) / 2;
      return { results: [main('첫 상환월 납부액', part + p * rt), r('마지막 달 납부액', part + part * rt), r('월 원금', part), r('총 이자', interest), r('총 상환액', p + interest)], insights: ['처음 부담이 크지만 총 이자는 원리금균등보다 적습니다.'] };
    },
    formula: ['원리금균등 = P × r ÷ (1 − (1+r)^−n)', '원금균등 = P÷n + 남은 원금 × r'],
    basis: ['r = 연 이자율 ÷ 12, n = 총기간 − 거치기간'],
  },
  'working-capital': {
    fields: [
      won('fixed', '월 고정비', 9000000, { positive: true }), num('months', '버텨야 할 기간', '개월', 6, { positive: true, max: 60 }),
      won('sales', '그 기간의 월 예상 매출', 10000000), pc('variable', '변동비율', 40), won('stock', '초기 재고·선지급금', 5000000, { optional: true }),
      pc('reserve', '예비비 비율', 10, { optional: true }), won('cash', '현재 준비한 현금', 20000000, { optional: true }),
    ],
    compute: (v) => {
      const monthly = v.n('fixed') - v.n('sales') * (1 - v.n('variable') / 100);
      const need = (Math.max(0, monthly) * v.n('months') + v.n('stock')) * (1 + v.n('reserve') / 100);
      const gap = need - v.n('cash');
      return {
        results: [main('필요 운영자금', need), r('월 부족액', Math.max(0, monthly)), r(gap > 0 ? '추가로 마련할 금액' : '여유 금액', Math.abs(gap))],
        insights: [monthly <= 0 ? '예상 매출로 고정비를 충당할 수 있어 재고·예비비만 반영했습니다.' : `매달 ${w(monthly)}씩 부족합니다. 매출 확대나 고정비 절감 계획을 함께 세우세요.`],
      };
    },
    formula: ['월 부족액 = 고정비 − 매출 × (1 − 변동비율)', '필요자금 = (월 부족액 × 개월 + 초기재고) × (1 + 예비비율)'],
  },
  'cash-flow': {
    fields: [
      won('start', '시작 현금', 10000000), won('income', '월 수입', 25000000), won('expense', '월 지출', 23000000),
      num('growth', '월 수입 증가율', '%', 0, { optional: true, max: 100 }), won('once', '일시 지출액(세금 등)', 8000000, { optional: true }),
      num('onceMonth', '일시 지출 발생 월', '개월째', 3, { optional: true, max: 6 }),
    ],
    compute: (v) => {
      let balance = v.n('start'), income = v.n('income'), low = Infinity, lowMonth = 0;
      const rows = [];
      for (let m = 1; m <= 6; m++) {
        balance += income - v.n('expense') - (m === v.n('onceMonth') ? v.n('once') : 0);
        if (balance < low) { low = balance; lowMonth = m; }
        rows.push(r(`${m}개월 후 잔액`, balance, { signed: true }));
        income *= 1 + v.n('growth') / 100;
      }
      return {
        results: [main('6개월 후 현금 잔액', balance, { signed: true }), ...rows.slice(0, 5), r('최저 잔액', low, { signed: true })],
        insights: [low < 0 ? `⚠ ${lowMonth}개월째에 ${w(-low)}이 부족합니다. 미리 자금을 준비하세요.` : `가장 여유가 적은 때는 ${lowMonth}개월째입니다.`],
      };
    },
    formula: ['월말 잔액 = 전월 잔액 + 수입 − 지출 − 일시지출'],
    basis: ['카드대금 입금 시차를 고려해 실제 입금액 기준으로 입력하세요.'],
  },
  'fund-gap': {
    fields: [
      won('cash', '보유 현금·예금', 8000000), won('receive', '기간 내 받을 돈(카드 입금 등)', 12000000), won('payables', '거래처 결제', 9000000),
      won('payroll', '급여·임대료', 11000000), won('loan', '대출 원리금', 1000000, { optional: true }), won('tax', '세금·보험료', 2000000, { optional: true }),
      won('min', '남겨둘 최소 현금', 3000000, { optional: true }),
    ],
    compute: (v) => {
      const inn = v.n('cash') + v.n('receive');
      const out = v.n('payables') + v.n('payroll') + v.n('loan') + v.n('tax');
      const gap = inn - out - v.n('min');
      return {
        results: [main(gap < 0 ? '자금 부족액' : '여유자금', Math.abs(gap)), r('들어오는 돈', inn), r('나갈 돈', out), r('지급 후 잔액', inn - out, { signed: true })],
        insights: [gap < 0 ? '⚠ 부족합니다. 지급일 조정이나 자금 조달을 미리 검토하세요.' : '예정된 지급을 마치고도 최소 현금을 유지할 수 있습니다.'],
      };
    },
    formula: ['여유(부족)액 = 보유현금 + 받을 돈 − 지급 예정액 − 최소 보유액'],
  },
};
