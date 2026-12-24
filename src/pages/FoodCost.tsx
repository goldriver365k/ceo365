import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { addCommas, formatValue } from '../calc/format';
import { menuCost, type TaxType } from '../calc/menuCost';
import type { Output } from '../calc/types';
import Basis from '../components/Basis';
import FieldInput from '../components/Fields';
import CalcTitle from '../components/PageTitle';
import ResultPanel, { summarize } from '../components/ResultPanel';
import type { CalcMeta } from '../data/catalog';
import { focusFirstInvalid, numberError, toNumber, useResultFocus, useSaved } from './useCustomForm';

type Row = { key: string; name: string; price: string; buyWeight: string; useWeight: string; yieldPct: string; tax: TaxType };
const newRow = (p: Partial<Row> = {}): Row => ({ key: Math.random().toString(36).slice(2), name: '', price: '', buyWeight: '', useWeight: '', yieldPct: '100', tax: 'exempt', ...p });

const blank = { sauce: '', packaging: '', directTax: 'included', salePrice: '', saleTax: 'included', targetRate: '32' };
const example = { ...blank, sauce: '450', packaging: '0', salePrice: '10,000' };
const exampleRows = () => [
  newRow({ name: '돼지고기 앞다리', price: '12,000', buyWeight: '1,000', useWeight: '180', yieldPct: '90' }),
  newRow({ name: '양파', price: '2,500', buyWeight: '1,000', useWeight: '80', yieldPct: '85' }),
  newRow({ name: '쌀', price: '60,000', buyWeight: '20,000', useWeight: '100' }),
];
const taxOptions = [{ value: 'exempt', label: '면세(농·축·수산물)' }, { value: 'included', label: '부가세 포함' }, { value: 'excluded', label: '부가세 별도' }];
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

  const moneyErrors = [form.sauce, form.packaging].some((v) => numberError(v)) || numberError(form.targetRate, { positive: true, max: 100 }) || numberError(form.salePrice, { required: true, positive: true });
  const rowErrors = rows.some((r) => (Object.keys(limits) as (keyof typeof limits)[]).some((k) => numberError(r[k], limits[k])));
  const valid = !moneyErrors && !rowErrors;

  let output: Output | null = null;
  if (valid) {
    const m = menuCost({
      ingredients: rows.map((r) => ({ name: r.name, price: toNumber(r.price), buyWeight: toNumber(r.buyWeight), useWeight: toNumber(r.useWeight), yieldPct: toNumber(r.yieldPct), tax: r.tax })),
      sauce: toNumber(form.sauce), packaging: toNumber(form.packaging), directTax: form.directTax as TaxType,
      salePrice: toNumber(form.salePrice), saleTax: form.saleTax as TaxType, targetRate: toNumber(form.targetRate),
    });
    const target = toNumber(form.targetRate);
    const insights: string[] = ['모든 결과는 부가세를 뺀 금액 기준입니다(권장 판매가 제외).'];
    if (target && m.foodRate > target) insights.unshift(`⚠ 설정한 목표(${target}%)보다 원가율이 높습니다. 판매가격 변경에 따른 이익 변화를 확인하세요.`);
    else if (target) insights.unshift(`원가율이 목표(${target}%) 이내입니다.`);
    if (m.grossProfit < 0) insights.unshift('⚠ 팔수록 손해인 가격입니다.');
    const DETAIL = '재료별 원가와 세부 내역';
    output = {
      results: [
        { label: target ? `식재료 원가율 · 목표 ${target}% ${m.foodRate > target ? '초과' : '이내'}` : '식재료 원가율(소스 포함)', value: m.foodRate, format: 'percent', main: true, ...(target ? { tone: m.foodRate > target ? 'loss' as const : 'gain' as const } : {}) },
        { label: '1인분 원가', value: m.total },
        ...(target ? [{ label: `목표 원가율 판매가${form.saleTax === 'included' ? '(부가세 포함)' : ''}`, value: Math.ceil(m.targetPrice / 100 - 1e-9) * 100 }] : []),
        { label: '1개당 매출총이익', value: m.grossProfit, signed: true },
        ...(toNumber(form.packaging) > 0 ? [{ label: '포장 포함 원가율', value: m.totalRate, format: 'percent' as const }] : []),
        ...m.lines.map((l, i) => ({ label: `재료: ${l.name || `${i + 1}번`}`, value: l.cost, detail: DETAIL })),
        { label: '총 식재료 원가', value: m.food, detail: DETAIL },
        { label: '기타 직접비용(소스·포장)', value: m.direct, detail: DETAIL },
        { label: '판매가(부가세 제외)', value: m.sale, detail: DETAIL },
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
        <form noValidate onSubmit={(e) => { e.preventDefault(); setSubmitted(true); if (output) { save(form, `${summarize(output)} (1인분 원가 ${formatValue(output.results[1].value)})`, rows); reveal(); } else { setNotice(''); focusFirstInvalid(); } }}>
          <h2 className="step"><b>1</b>정보 입력</h2>
          <div className="chips">
            <button type="button" onClick={() => { setForm(example); setRows(exampleRows()); }}>예시 입력</button>
            {last && <button type="button" onClick={() => { setForm({ ...blank, ...last.raw }); setRows(last.extra as Row[]); }}>이전 값 불러오기</button>}
          </div>
          {rows.map((r, i) => (
            <fieldset className="card" key={r.key}>
              <legend>재료 {i + 1}</legend>
              {rows.length > 1 && <button type="button" className="icon-btn remove" onClick={() => setRows(rows.filter((x) => x.key !== r.key))} aria-label={`재료 ${i + 1} 삭제`}><Trash2 /></button>}
              <div className="field"><label htmlFor={`n-${r.key}`}>식재료 이름</label><input id={`n-${r.key}`} value={r.name} onChange={(e) => patch(r.key, { name: e.target.value })} /></div>
              <div className="two">
                {([['price', '구매가격', '원'], ['buyWeight', '구매 중량', 'g'], ['useWeight', '사용 중량(손질 후)', 'g'], ['yieldPct', '손질 수율', '%']] as const).map(([k, label, unit]) => (
                  <FieldInput key={k} field={{ id: `${k}-${r.key}`, label, unit, example: '' }} value={r[k]} error={submitted ? numberError(r[k], limits[k]) : null} onChange={(v) => patch(r.key, { [k]: addCommas(v) })} />
                ))}
              </div>
              <FieldInput field={{ id: `tax-${r.key}`, label: '구매가격의 부가세', type: 'select', options: taxOptions, example: '' }} value={r.tax} onChange={(v) => patch(r.key, { tax: v as TaxType })} />
            </fieldset>
          ))}
          <button type="button" className="btn ghost wide" onClick={() => setRows([...rows, newRow()])}><Plus size={18} />재료 추가</button>
          <div className="card">
            {num('sauce', '소스 및 부재료 비용(1인분)', '원')}
            {num('packaging', '포장용기 비용(1인분)', '원')}
            {sel('directTax', '소스·포장 비용의 부가세', taxOptions)}
            {num('salePrice', '판매가격', '원', { required: true, positive: true })}
            {sel('saleTax', '판매가격의 부가세', [taxOptions[1], { value: 'excluded', label: '부가세 별도·면세' }])}
            {num('targetRate', '목표 원가율', '%', { positive: true, max: 100 })}
            <div className="actions">
              <button className="btn" type="submit">결과 저장</button>
              <button type="button" className="btn ghost" onClick={() => { setForm(blank); setRows([newRow()]); setSubmitted(false); setNotice(''); }}>초기화</button>
            </div>
            <p className="notice" role="status">{notice}</p>
          </div>
        </form>
        <div ref={resultRef} className="result-col stick">
          {output ? <ResultPanel title={meta.name} output={output} /> : <p className="card empty">재료와 판매가격을 입력하면 결과가 바로 표시됩니다. ‘결과 저장’을 누르면 계산기록에 남습니다.</p>}
          <Basis formula={['재료 원가 = 구매가(부가세 제외) × 사용중량 ÷ (구매중량 × 수율)', '1인분 원가 = 재료 원가 합 + 소스·부재료 + 포장', '원가율 = (재료 + 소스) ÷ 판매가(부가세 제외) × 100']} basis={['부가세 포함 금액은 1.1로 나눠 통일합니다. 간이·면세사업자는 모두 "면세/별도"로 두면 지불한 금액 그대로 계산합니다.', '사용 중량은 손질 후 실제 그릇에 들어가는 양입니다.']} />
        </div>
      </div>
    </>
  );
}
