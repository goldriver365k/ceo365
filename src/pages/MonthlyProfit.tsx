import { useState } from 'react';
import { addCommas, formatValue } from '../calc/format';
import { analyzePnl, costItems, simulate, type Pnl, type Scenario } from '../calc/pnl';
import type { Output } from '../calc/types';
import Basis from '../components/Basis';
import FieldInput from '../components/Fields';
import CostFields from '../components/CostFields';
import { legacyCosts } from '../calc/legacyCosts';
import { costError, costIds, costsOf, visibleCostFields } from '../lib/costForm';
import SharedNotice from '../components/SharedNotice';
import { fill, getShared, saveShared, useShared } from '../lib/shared';
import CalcTitle from '../components/PageTitle';
import ResultPanel, { summarize } from '../components/ResultPanel';
import type { CalcMeta } from '../data/catalog';
import { useStoreInfo } from '../lib/storage';
import { focusFirstInvalid, numberError, toNumber, useResultFocus, useSaved } from './useCustomForm';

/** 매출에 따라 변하는 금액 칸. 고정비·인건비는 손익분기점과 같은 칸(CostFields)을 쓴다 */
const variableIds = ['food', 'card', 'delivery', 'royalty'] as const;
const ids = ['sales', 'days', 'avgSpend', ...variableIds, 'deliveryShare', ...costIds];
const blank: Record<string, string> = { ...Object.fromEntries(ids.map((i) => [i, ''])), rentType: 'fixed', laborMode: 'calc' };
const example: Record<string, string> = { ...blank, sales: '30,000,000', days: '26', avgSpend: '12,000', food: '10,500,000', card: '300,000', delivery: '1,500,000', royalty: '0', deliveryShare: '25', rent: '2,800,000', mgmt: '200,000', electric: '700,000', water: '200,000', gas: '300,000', extras: JSON.stringify([{ name: '광고비', amount: '300,000' }, { name: '감가상각비', amount: '500,000' }, { name: '기타 운영비', amount: '600,000' }]), laborMode: 'direct', labor: '8,000,000' };
/** 예전 기록: 유틸리티 합계·광고비 등은 추가 항목으로, 인건비는 직접 입력으로 */
const restore = (raw: Record<string, string>) => {
  const next = legacyCosts(raw);
  return { ...blank, ...next, laborMode: next.laborMode || (next.labor ? 'direct' : 'calc') };
};
const simFields = [
  ['salesUpPct', '매출(판매량) 증가율', '%'], ['priceUpPct', '판매가격 인상률', '%'], ['foodUpPct', '식재료비 인상률', '%'],
  ['laborUpPct', '인건비 증가율', '%'], ['newRent', '변경 임대료', '원'], ['newDeliveryShare', '변경 배달 매출 비중', '%'],
] as const;
const presets: [string, Record<string, string>][] = [['매출 10% 증가', { salesUpPct: '10' }], ['판매가 5% 인상', { priceUpPct: '5' }], ['식재료비 5% 인상', { foodUpPct: '5' }], ['인건비 10% 증가', { laborUpPct: '10' }]];

export default function MonthlyProfit({ meta }: { meta: CalcMeta }) {
  const { saved, last, notice, setNotice, save } = useSaved(meta.slug);
  const [shared, setShared] = useState<Record<string, string>>(() => (saved ? {} : fill(getShared(), meta.slug)));
  const [raw, setRaw] = useState<Record<string, string>>(() => (saved ? restore(saved.raw) : { ...blank, ...shared }));
  const pool = useShared();
  const [sim, setSim] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const { ref: resultRef, reveal } = useResultFocus();
  const store = useStoreInfo();

  const opts = (id: string) => (id === 'sales' ? { required: true, positive: true } : id === 'days' ? { required: true, positive: true, max: 31 } : id === 'deliveryShare' ? { max: 100 } : {});
  const numeric = ['sales', 'days', 'avgSpend', ...variableIds, 'deliveryShare'];
  const valid = numeric.every((i) => !numberError(raw[i] ?? '', opts(i))) && !costError(raw);
  const sales = toNumber(raw.sales ?? '');
  const cost = costsOf(raw);
  const amount = (id: string) => toNumber(raw[id] ?? '');
  const pnl: Pnl = {
    sales, days: toNumber(raw.days ?? ''), avgSpend: toNumber(raw.avgSpend ?? ''),
    costs: {
      food: amount('food'), card: amount('card'), delivery: amount('delivery'), royalty: amount('royalty'),
      labor: cost.labor, rent: cost.rent, mgmt: cost.mgmt, rentFee: (sales * cost.rentRate) / 100,
      utility: cost.utility, other: cost.extra, ads: 0, depreciation: 0,
    },
  };
  const a = analyzePnl(pnl);

  let output: Output | null = null;
  if (valid) {
    const insights: string[] = [];
    if (a.bep === null) insights.push('⚠ 변동비가 매출 이상이라 손익분기점을 계산할 수 없습니다. 판매가격과 원가를 먼저 조정하세요.');
    else if (a.profit < 0) insights.push('⚠ 현재 매출에서는 고정비 충당이 어렵습니다.');
    if (a.customers !== null) insights.push(`하루 ${a.customers}명 이상 와야 본전입니다. 하루 필요 고객 수를 확인하세요.`);
    if (pnl.costs.delivery > 0) insights.push('배달과 홀 판매 수익을 비교해 보세요.');
    if (store.foodCostRate && pnl.costs.food / pnl.sales * 100 > Number(store.foodCostRate)) insights.push(`식재료 원가율이 내 매장 평균(${store.foodCostRate}%)보다 높습니다.`);
    insights.push('영업이익은 소득세·대출 원금 상환 전 금액이며 세후 순이익이 아닙니다.');
    output = {
      results: [
        { label: a.profit < 0 ? '예상 영업손실' : '예상 영업이익', value: a.profit, main: true, signed: true },
        { label: '영업이익률', value: a.margin, format: 'percent', signed: true },
        { label: '총운영비', value: a.total },
        { label: '손익분기 월매출', value: a.bep ?? '계산 불가' },
        { label: '손익분기 일매출', value: a.bepDaily ?? '계산 불가' },
        { label: '하루 필요 고객 수', value: a.customers ?? '객단가 입력 필요', format: 'number', unit: '명' },
      ],
      insights,
    };
  }

  const delivery = raw.deliveryShare ? toNumber(raw.deliveryShare) : null;
  // 오류가 있는 조건은 적용하지 않는다
  const cond = (k: string) => (numberError(sim[k] ?? '', k === 'newDeliveryShare' ? { max: 100 } : {}) ? '' : (sim[k] ?? ''));
  const scenario: Scenario = {
    salesUpPct: toNumber(cond('salesUpPct')), priceUpPct: toNumber(cond('priceUpPct')), foodUpPct: toNumber(cond('foodUpPct')), laborUpPct: toNumber(cond('laborUpPct')),
    newRent: cond('newRent') ? toNumber(cond('newRent')) : null,
    deliveryShare: delivery, newDeliveryShare: cond('newDeliveryShare') ? toNumber(cond('newDeliveryShare')) : null,
  };
  const after = simulate(pnl, scenario);
  const b = analyzePnl(after);
  const changed = simFields.some(([k]) => sim[k]);
  const compare: [string, number, number][] = [['매출', pnl.sales, after.sales], ['총비용', a.total, b.total], ['영업이익', a.profit, b.profit]];

  const available = fill(pool, meta.slug);
  const labels: Record<string, string> = { sales: '월매출', days: '영업일수', avgSpend: '객단가', deliveryShare: '배달 매출 비중', ...Object.fromEntries(costItems.map((c) => [c.id, c.label])), ...Object.fromEntries(visibleCostFields(raw).filter((f) => f.type !== 'select').map((f) => [f.id, f.label])) };
  const sharedLabels = Object.keys(shared).filter((id) => shared[id] && raw[id] === shared[id] && labels[id] && !['rentType', 'laborMode', 'ownerInclude', 'burden'].includes(id)).map((id) => labels[id]);
  const clearShared = () => { setRaw((p) => ({ ...p, ...Object.fromEntries(Object.keys(shared).filter((id) => p[id] === shared[id]).map((id) => [id, blank[id] ?? ''])) })); setShared({}); };

  const field = (id: string, label: string, unit: string) => (
    <FieldInput key={id} field={{ id, label, unit, example: '', optional: !opts(id).required }} value={raw[id] ?? ''} error={submitted || raw[id] ? numberError(raw[id] ?? '', opts(id)) : null} onChange={(v) => setRaw((p) => ({ ...p, [id]: v }))} />
  );
  const storeValues = { days: store.businessDays, avgSpend: store.avgSpend, rent: store.monthlyRent, labor: store.monthlyLabor, deliveryShare: store.deliveryShare };

  // PDF에는 화면 아래의 비용 구성비와 시뮬레이션 비교도 담는다
  const pdfExtra = () => [
    ...(a.total > 0 ? [{ heading: '비용 구성비', rows: costItems.filter((c) => pnl.costs[c.id] > 0).sort((x, y) => pnl.costs[y.id] - pnl.costs[x.id]).map((c) => [c.label, `${((pnl.costs[c.id] / a.total) * 100).toFixed(1)}%, ${formatValue(pnl.costs[c.id])}`]) }] : []),
    ...(changed ? [{ heading: '매출 시뮬레이션', head: ['구분(원)', '변경 전', '변경 후', '차이'], rows: compare.map(([label, x, y]) => [String(label), formatValue(x, 'number'), formatValue(Math.round(y), 'number'), `${y > x ? '+' : ''}${formatValue(Math.round(y - x), 'number')}`]) }] : []),
  ];

  return (
    <>
      <CalcTitle meta={meta} />
      <div className="calc">
        <form className="card" noValidate onSubmit={(e) => { e.preventDefault(); setSubmitted(true); if (output) { save(raw, summarize(output)); const goods = a.variable - pnl.costs.rentFee; saveShared(meta.slug, raw, ['sales', 'days', 'avgSpend', ...variableIds, 'deliveryShare', ...visibleCostFields(raw).map((f) => f.id)], { variableRate: goods > 0 ? (goods / pnl.sales) * 100 : undefined, totalVariableRate: a.variable > 0 ? (a.variable / pnl.sales) * 100 : undefined, fixedTotal: a.fixed, labor: cost.staff ? Math.round(cost.labor) : undefined }); reveal(); } else { setNotice(''); focusFirstInvalid(); } }}>
          <h2 className="step"><b>1</b>정보 입력</h2>
          <div className="chips">
            <button type="button" className="example" onClick={() => setRaw(example)}>예시 입력</button>
            {last && <button type="button" onClick={() => setRaw(restore(last.raw))}>이전 값 불러오기</button>}
            {Object.values(storeValues).some(Boolean) && <button type="button" onClick={() => setRaw((p) => ({ ...p, ...Object.fromEntries(Object.entries(storeValues).filter(([, v]) => v).map(([k, v]) => [k, addCommas(v)])), ...(storeValues.labor ? { laborMode: 'direct' } : {}) }))}>내 매장 정보 불러오기</button>}
            {Object.keys(available).length > 0 && !sharedLabels.length && <button type="button" onClick={() => { setShared(available); setRaw((p) => ({ ...p, ...available })); }}>저장 자료 불러오기</button>}
          </div>
          <SharedNotice labels={sharedLabels} onClear={clearShared} />
          <p className="muted">모든 금액은 <b>월 기준, 부가세 제외</b>(또는 모두 포함)로 통일해 입력하세요.</p>
          <h3 className="group">매출</h3>
          {field('sales', '월매출', '원')}
          {field('days', '영업일수', '일')}
          {field('avgSpend', '객단가', '원')}
          <h3 className="group">변동비 <small>매출에 따라 늘고 주는 비용</small></h3>
          {variableIds.map((id) => field(id, costItems.find((c) => c.id === id)!.label, '원'))}
          <p className="muted">고정비·인건비는 손익분기점 계산기와 같은 칸, 같은 계산식입니다.</p>
          <CostFields raw={raw} onChange={(id, v) => setRaw((p) => ({ ...p, [id]: v }))} />
          <p className="running">총운영비 <b>{formatValue(a.total)}</b></p>
          <h3 className="group">시뮬레이션용 <small>선택</small></h3>
          {field('deliveryShare', '배달 매출 비중', '%')}
          <div className="actions">
            <button className="btn" type="submit">결과 저장</button>
            <button type="button" className="btn ghost" onClick={() => { setRaw(blank); setSim({}); setSubmitted(false); setNotice(''); }}>초기화</button>
          </div>
          <p className="notice" role="status">{notice}</p>
        </form>
        <div ref={resultRef} className="result-col">
          {output ? <ResultPanel title={meta.name} output={output} extra={pdfExtra()} /> : <p className="card empty">월매출과 영업일수를 입력하면 결과가 바로 표시됩니다. ‘결과 저장’을 누르면 계산기록에 남습니다.</p>}
          {output && a.total > 0 && (
            <section className="card">
              <h2>비용 구성비</h2>
              <ul className="bars">
                {costItems.filter((c) => pnl.costs[c.id] > 0).sort((x, y) => pnl.costs[y.id] - pnl.costs[x.id]).map((c) => {
                  const share = (pnl.costs[c.id] / a.total) * 100;
                  return <li key={c.id}><div><span>{c.label}</span><span>{share.toFixed(1)}% · {formatValue(pnl.costs[c.id])}</span></div><i style={{ width: `${share}%` }} /></li>;
                })}
              </ul>
            </section>
          )}
          {output && (
            <section className="card">
              <h2>매출 시뮬레이션</h2>
              <div className="chips">
                {presets.map(([label, p]) => <button type="button" key={label} onClick={() => setSim((s) => ({ ...s, ...p }))}>{label}</button>)}
                <button type="button" onClick={() => setSim({})}>조건 초기화</button>
              </div>
              <div className="two">
                {simFields.map(([k, label, unit]) => {
                  const disabled = k === 'newDeliveryShare' && !delivery;
                  return <FieldInput key={k} field={{ id: `sim-${k}`, label, unit, example: '', help: disabled ? '배달 매출 비중을 먼저 입력하세요.' : undefined }} value={disabled ? '' : (sim[k] ?? '')} disabled={disabled} error={numberError(sim[k] ?? '', k === 'newDeliveryShare' ? { max: 100 } : {})} onChange={(v) => setSim((s) => ({ ...s, [k]: v }))} />;
                })}
              </div>
              {changed && (
                <table>
                  <thead><tr><th>구분(원)</th><th>변경 전</th><th>변경 후</th><th>차이</th></tr></thead>
                  <tbody>
                    {compare.map(([label, x, y]) => (
                      <tr key={label}><th>{label}</th><td>{formatValue(x, 'number')}</td><td>{formatValue(Math.round(y), 'number')}</td><td className={label === '총비용' ? '' : y > x ? 'gain' : y < x ? 'loss' : ''}>{y > x ? '+' : ''}{formatValue(Math.round(y - x), 'number')}</td></tr>
                    ))}
                  </tbody>
                </table>
              )}
              <p className="muted">판매가 인상 시 판매량은 그대로라고 가정합니다. 카드·배달 수수료와 로열티는 매출에 비례합니다.</p>
            </section>
          )}
          <Basis formula={['영업이익 = 월매출 − 총운영비', '손익분기 매출 = 고정비 ÷ (1 − 변동비 ÷ 매출)  (변동비에는 수수료 방식 임대료 포함)', '고정비·인건비 계산은 손익분기점 계산기와 같습니다.', '하루 필요 고객 = 손익분기 일매출 ÷ 객단가 (올림)']} basis={['변동비: 식재료비, 카드·배달 수수료, 로열티, 임대 수수료. 나머지는 고정비로 봅니다.', '소득세·부가세 납부액, 대출 원금은 포함하지 않습니다. 감가상각비는 ‘항목 추가’에 넣으면 비용에 포함합니다.']} />
        </div>
      </div>
    </>
  );
}
