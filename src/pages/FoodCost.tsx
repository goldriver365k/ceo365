import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { addCommas, formatValue } from '../calc/format';
import { bizOptions, menuCost, units, type BizType, type TaxType, type Unit } from '../calc/menuCost';
import type { Output } from '../calc/types';
import Basis from '../components/Basis';
import FieldInput from '../components/Fields';
import CalcTitle from '../components/PageTitle';
import ResultPanel, { summarize } from '../components/ResultPanel';
import type { CalcMeta } from '../data/catalog';
import { focusFirstInvalid, numberError, toNumber, useResultFocus, useSaved } from './useCustomForm';

type Row = { key: string; name: string; price: string; buyWeight: string; useWeight: string; yieldPct: string; tax: TaxType; unit?: Unit };
const newRow = (p: Partial<Row> = {}): Row => ({ key: Math.random().toString(36).slice(2), name: '', price: '', buyWeight: '', useWeight: '', yieldPct: '100', tax: 'exempt', unit: 'g', ...p });

const blank = { biz: 'general', sauce: '', packaging: '', directTax: 'included', salePrice: '', saleTax: 'included', targetRate: '32' };
const example = { ...blank, sauce: '450', packaging: '0', salePrice: '10,000' };
const exampleRows = () => [
  newRow({ name: '돼지고기 앞다리', price: '12,000', buyWeight: '1,000', useWeight: '180', yieldPct: '90' }),
  newRow({ name: '양파', price: '2,500', buyWeight: '1,000', useWeight: '80', yieldPct: '85' }),
  newRow({ name: '쌀', price: '60,000', buyWeight: '20', useWeight: '100', unit: 'kg' }),
];
const taxOptions = [{ value: 'exempt', label: '면세(농·축·수산물)' }, { value: 'included', label: '부가세 포함' }, { value: 'excluded', label: '부가세 별도' }];
// 단위가 없는 이전 기록은 g 으로 본다
const unitOf = (r: Row) => units[r.unit ?? 'g'];
const buyAmount = (r: Row) => toNumber(r.buyWeight) * unitOf(r).factor;
const unitOptions = Object.entries(units).map(([value, u]) => ({ value, label: u.label }));
const limits: Record<'price' | 'buyWeight' | 'useWeight' | 'yieldPct', Parameters<typeof numberError>[1]> = {
  price: { required: true }, buyWeight: { required: true, positive: true }, useWeight: { required: true }, yieldPct: { required: true, positive: true, max: 100 },
};

export default function FoodCost({ meta }: { meta: CalcMeta }) {
  const { saved, last, notice, setNotice, save } = useSaved(meta.slug);
  const [form, setForm] = useState<typeof blank>(() => ({ ...blank, ...saved?.raw }));
  const [rows, setRows] = useState<Row[]>(() => (saved?.extra as Row[] | undefined) ?? [newRow()]);
  const [submitted, setSubmitted] = useState(false);
  const { ref: resultRef, reveal } = useResultFocus();
  const set = (k: keyof typeof blank, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const patch = (key: string, p: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...p } : r)));

  const moneyErrors = [form.sauce, form.packaging].some((v) => numberError(v)) || numberError(form.targetRate, { positive: true, max: 100 }) || numberError(form.salePrice, { positive: true });
  const rowErrors = rows.some((r) => (Object.keys(limits) as (keyof typeof limits)[]).some((k) => numberError(r[k], limits[k])));
  const valid = !moneyErrors && !rowErrors;

  const biz = form.biz as BizType;
  const general = biz === 'general';
  let output: Output | null = null;
  if (valid) {
    const m = menuCost({
      ingredients: rows.map((r) => ({ name: r.name, price: toNumber(r.price), buyWeight: buyAmount(r), useWeight: toNumber(r.useWeight), yieldPct: toNumber(r.yieldPct), tax: r.tax })),
      sauce: toNumber(form.sauce), packaging: toNumber(form.packaging), directTax: form.directTax as TaxType,
      salePrice: toNumber(form.salePrice), saleTax: form.saleTax as TaxType, targetRate: toNumber(form.targetRate), biz,
    });
    const target = toNumber(form.targetRate);
    const sold = m.sale > 0;
    const targetPrice = target ? Math.ceil(m.targetPrice / 100 - 1e-9) * 100 : 0;
    const insights: string[] = [];
    rows.forEach((r, i) => {
      if (toNumber(r.useWeight) > buyAmount(r)) insights.push(`⚠ ${r.name || `재료 ${i + 1}`}: 사용량이 구매량보다 많습니다. 단위(kg·g 등)를 확인해 주세요.`);
    });
    if (sold && m.grossProfit < 0) insights.push('⚠ 팔수록 손해인 가격입니다.');
    if (sold && target) insights.push(m.foodRate > target ? `⚠ 설정한 목표(${target}%)보다 원가율이 높습니다. 판매가격 변경에 따른 이익 변화를 확인하세요.` : `원가율이 목표(${target}%) 이내입니다.`);
    if (!sold) insights.push('판매가격을 입력하면 원가율과 매출총이익도 계산합니다.');
    insights.push(general ? '원가·이익은 부가세를 뺀 금액 기준입니다.'
      : biz === 'simple' ? '간이과세(음식점): 매입은 지불한 금액 그대로, 판매가는 부가세 부담 약 1.5%를 뺀 금액으로 계산합니다. 매입액 0.5% 공제는 반영하지 않았습니다.'
      : '면세·납부면제: 지불하고 받은 금액 그대로 계산합니다.');
    const DETAIL = '재료별 원가와 세부 내역';
    const rateLabel = target ? `식재료 원가율 · 목표 ${target}% ${m.foodRate > target ? '초과' : '이내'}` : '식재료 원가율(소스 포함)';
    output = {
      results: [
        ...(sold ? [{ label: rateLabel, value: m.foodRate, format: 'percent' as const, main: true, ...(target ? { tone: m.foodRate > target ? 'loss' as const : 'gain' as const } : {}) }] : []),
        { label: '1인분 원가', value: m.total, main: !sold },
        ...(target ? [{ label: `목표 원가율 판매가${general && form.saleTax === 'included' ? '(부가세 포함)' : ''}`, value: targetPrice }] : []),
        ...(sold ? [
          { label: '1개당 매출총이익', value: m.grossProfit, signed: true },
          ...(toNumber(form.packaging) > 0 ? [{ label: '포장 포함 원가율', value: m.totalRate, format: 'percent' as const }] : []),
        ] : []),
        ...m.lines.map((l, i) => ({ label: `재료: ${l.name || `${i + 1}번`}`, value: l.cost, detail: DETAIL })),
        { label: '총 식재료 원가', value: m.food, detail: DETAIL },
        { label: '기타 직접비용(소스·포장)', value: m.direct, detail: DETAIL },
        ...(sold ? [{ label: general ? '판매가(부가세 제외)' : biz === 'simple' ? '판매가(부가세 부담 제외)' : '판매가', value: m.sale, detail: DETAIL }] : []),
      ],
      insights,
    };
  }

  const num = (k: keyof typeof blank, label: string, unit: string, opts: Parameters<typeof numberError>[1] = {}, help?: string) => (
    <FieldInput field={{ id: k, label, unit, example: '', help, optional: !opts.required }} value={form[k]} error={submitted || form[k] ? numberError(form[k], opts) : null} onChange={(v) => set(k, v)} />
  );
  const sel = (k: keyof typeof blank, label: string, options: typeof taxOptions) => (
    <FieldInput field={{ id: k, label, type: 'select', options, example: '' }} value={form[k]} onChange={(v) => set(k, v)} />
  );

  return (
    <>
      <CalcTitle meta={meta} />
      <div className="calc">
        <form noValidate onSubmit={(e) => { e.preventDefault(); setSubmitted(true); if (output) { const cost = output.results.find((x) => x.label === '1인분 원가' && !x.main); save(form, summarize(output) + (cost ? ` (1인분 원가 ${formatValue(cost.value)})` : ''), rows); reveal(); } else { setNotice(''); focusFirstInvalid(); } }}>
          <h2 className="step"><b>1</b>정보 입력</h2>
          <div className="chips">
            <button type="button" onClick={() => { setForm(example); setRows(exampleRows()); }}>예시 입력</button>
            {last && <button type="button" onClick={() => { setForm({ ...blank, ...last.raw }); setRows(last.extra as Row[]); }}>이전 값 불러오기</button>}
          </div>
          <div className="card">
            {sel('biz', '사업자 과세유형', bizOptions)}
          </div>
          {rows.map((r, i) => (
            <fieldset className="card" key={r.key}>
              <legend>재료 {i + 1}</legend>
              {rows.length > 1 && <button type="button" className="icon-btn remove" onClick={() => setRows(rows.filter((x) => x.key !== r.key))} aria-label={`재료 ${i + 1} 삭제`}><Trash2 /></button>}
              <div className="field"><label htmlFor={`n-${r.key}`}>식재료 이름</label><input id={`n-${r.key}`} value={r.name} onChange={(e) => patch(r.key, { name: e.target.value })} /></div>
              <FieldInput field={{ id: `unit-${r.key}`, label: '구매 단위', type: 'select', options: unitOptions, example: '' }} value={r.unit ?? 'g'} onChange={(v) => patch(r.key, { unit: v as Unit })} />
              <div className="two">
                {([['price', '구매가격', '원'], ['buyWeight', '구매량', unitOf(r).label], ['useWeight', '사용량(손질 후)', unitOf(r).use], ['yieldPct', '손질 수율', '%']] as const).map(([k, label, unit]) => (
                  <FieldInput key={k} field={{ id: `${k}-${r.key}`, label, unit, example: '' }} value={r[k]} error={submitted ? numberError(r[k], limits[k]) : null} onChange={(v) => patch(r.key, { [k]: addCommas(v) })} />
                ))}
              </div>
              {general && <FieldInput field={{ id: `tax-${r.key}`, label: '구매가격의 부가세', type: 'select', options: taxOptions, example: '' }} value={r.tax} onChange={(v) => patch(r.key, { tax: v as TaxType })} />}
            </fieldset>
          ))}
          <button type="button" className="btn ghost wide" onClick={() => setRows([...rows, newRow()])}><Plus size={18} />재료 추가</button>
          <div className="card">
            {num('sauce', '소스 및 부재료 비용(1인분)', '원')}
            {num('packaging', '포장용기 비용(1인분)', '원')}
            {general && sel('directTax', '소스·포장 비용의 부가세', taxOptions)}
            {num('salePrice', '판매가격', '원', { positive: true })}
            {general && sel('saleTax', '판매가격의 부가세', [taxOptions[1], { value: 'excluded', label: '부가세 별도' }])}
            {num('targetRate', '목표 원가율', '%', { positive: true, max: 100 })}
            <div className="actions">
              <button className="btn" type="submit">결과 저장</button>
              <button type="button" className="btn ghost" onClick={() => { setForm(blank); setRows([newRow()]); setSubmitted(false); setNotice(''); }}>초기화</button>
            </div>
            <p className="notice" role="status">{notice}</p>
          </div>
        </form>
        <div ref={resultRef} className="result-col stick">
          {output ? <ResultPanel title={meta.name} output={output} /> : <p className="card empty">재료의 가격과 양을 입력하면 결과가 바로 표시됩니다. ‘결과 저장’을 누르면 계산기록에 남습니다.</p>}
          <Basis formula={['재료 원가 = 구매가(부가세 제외) × 사용량 ÷ (구매량 × 수율)', '1인분 원가 = 재료 원가 합 + 소스·부재료 + 포장', '원가율 = (재료 + 소스) ÷ 판매가(부가세 제외) × 100', '간이(음식점): 판매가 × (1 − 1.5%) 로 나눔 · 면세: 판매가 그대로']} basis={['일반과세자는 부가세 포함 금액을 1.1로 나눠 통일합니다. 간이·면세는 실제 지불한 금액을 입력하세요.', '간이 1.5% = 음식점업 부가가치율 15% × 10%. 음식점이 아니면 결과가 다를 수 있습니다.', '사용량은 손질 후 실제 그릇에 들어가는 양입니다. 1kg=1,000g, 1L=1,000ml 로 환산합니다.']} />
        </div>
      </div>
    </>
  );
}
