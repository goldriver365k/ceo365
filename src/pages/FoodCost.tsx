import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { addCommas, formatValue } from '../calc/format';
import { bizOptions, ingredientCost, menuCost, units, useUnits, type BizType, type TaxType, type Unit } from '../calc/menuCost';
import type { Output } from '../calc/types';
import Basis from '../components/Basis';
import FieldInput from '../components/Fields';
import CalcTitle from '../components/PageTitle';
import ResultPanel, { summarize } from '../components/ResultPanel';
import type { CalcMeta } from '../data/catalog';
import { focusFirstInvalid, numberError, toNumber, useResultFocus, useSaved } from './useCustomForm';

type Row = { key: string; name: string; price: string; buyWeight: string; useWeight: string; yieldPct: string; tax: TaxType; unit?: Unit; useUnit?: Unit };
const newRow = (p: Partial<Row> = {}): Row => ({ key: Math.random().toString(36).slice(2), name: '', price: '', buyWeight: '', useWeight: '', yieldPct: '100', tax: 'exempt', unit: 'kg', useUnit: 'g', ...p });
/** 주재료 1칸 + 투입재료 4칸 */
const startRows = () => Array.from({ length: 5 }, () => newRow());

const blank = { menuName: '', biz: 'general', sauce: '', packaging: '', directTax: 'included', salePrice: '', saleTax: 'included', targetRate: '32' };
const example = { ...blank, menuName: '제육볶음', sauce: '450', packaging: '0', salePrice: '10,000' };
const exampleRows = () => [
  newRow({ name: '돼지고기 앞다리', price: '12,000', buyWeight: '1', useWeight: '180', yieldPct: '90' }),
  newRow({ name: '양파', price: '2,500', buyWeight: '1', useWeight: '80', yieldPct: '85' }),
  newRow({ name: '쌀', price: '60,000', buyWeight: '20', useWeight: '100' }),
  newRow(), newRow(),
];
const taxOptions = [{ value: 'exempt', label: '면세(농·축·수산물)' }, { value: 'included', label: '부가세 포함' }, { value: 'excluded', label: '부가세 별도' }];
// 단위가 없는 이전 기록은 g, 투입 단위가 없으면 구매 단위의 기본 단위로 본다
const buyUnit = (r: Row): Unit => r.unit ?? 'g';
const inUnit = (r: Row): Unit => r.useUnit ?? useUnits[buyUnit(r)][0];
const buyAmount = (r: Row) => toNumber(r.buyWeight) * units[buyUnit(r)].factor;
const useAmount = (r: Row) => toNumber(r.useWeight) * units[inUnit(r)].factor;
const toOptions = (list: Unit[]) => list.map((value) => ({ value, label: units[value].label }));
const isEmpty = (r: Row) => !r.name && !r.price && !r.buyWeight && !r.useWeight;
const rowTitle = (i: number) => (i === 0 ? '주재료' : `투입재료 ${i}`);
const limits: Record<'price' | 'buyWeight' | 'useWeight' | 'yieldPct', Parameters<typeof numberError>[1]> = {
  buyWeight: { required: true, positive: true }, price: { required: true }, useWeight: { required: true }, yieldPct: { required: true, positive: true, max: 100 },
};
const rowValid = (r: Row) => (Object.keys(limits) as (keyof typeof limits)[]).every((k) => !numberError(r[k], limits[k]));

export default function FoodCost({ meta }: { meta: CalcMeta }) {
  const { saved, last, notice, setNotice, save } = useSaved(meta.slug);
  const [form, setForm] = useState<typeof blank>(() => ({ ...blank, ...saved?.raw }));
  const [rows, setRows] = useState<Row[]>(() => (saved?.extra as Row[] | undefined) ?? startRows());
  const [submitted, setSubmitted] = useState(false);
  const { ref: resultRef, reveal } = useResultFocus();
  const set = (k: keyof typeof blank, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const patch = (key: string, p: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...p } : r)));

  const moneyErrors = [form.sauce, form.packaging].some((v) => numberError(v)) || numberError(form.targetRate, { positive: true, max: 100 }) || numberError(form.salePrice, { positive: true });
  const filled = rows.map((r, i) => ({ r, title: r.name || rowTitle(i) })).filter((x) => !isEmpty(x.r));
  const valid = !moneyErrors && filled.every((x) => rowValid(x.r)) && (filled.length > 0 || toNumber(form.sauce) > 0);
  const biz = form.biz as BizType;
  const general = biz === 'general';
  let output: Output | null = null;
  if (valid) {
    const m = menuCost({
      ingredients: filled.map(({ r, title }) => ({ name: title, price: toNumber(r.price), buyWeight: buyAmount(r), useWeight: useAmount(r), yieldPct: toNumber(r.yieldPct), tax: r.tax })),
      sauce: toNumber(form.sauce), packaging: toNumber(form.packaging), directTax: form.directTax as TaxType,
      salePrice: toNumber(form.salePrice), saleTax: form.saleTax as TaxType, targetRate: toNumber(form.targetRate), biz,
    });
    const target = toNumber(form.targetRate);
    const sold = m.sale > 0;
    const targetPrice = target ? Math.ceil(m.targetPrice / 100 - 1e-9) * 100 : 0;
    const insights: string[] = [];
    filled.forEach(({ r, title }) => {
      if (useAmount(r) > buyAmount(r)) insights.push(`⚠ ${title}: 투입용량이 구매량보다 많습니다. 단위(kg·g 등)를 확인해 주세요.`);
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
        ...m.lines.map((l) => ({ label: l.name, value: l.cost, detail: DETAIL })),
        { label: '총 식재료 원가', value: m.food, detail: DETAIL },
        { label: '양념류·포장', value: m.direct, detail: DETAIL },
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
        <form noValidate onSubmit={(e) => { e.preventDefault(); setSubmitted(true); if (output) { const cost = output.results.find((x) => x.label === '1인분 원가' && !x.main); save(form, (form.menuName ? `${form.menuName} · ` : '') + summarize(output) + (cost ? ` (1인분 원가 ${formatValue(cost.value)})` : ''), rows); reveal(); } else { setNotice(''); focusFirstInvalid(); } }}>
          <h2 className="step"><b>1</b>정보 입력</h2>
          <div className="chips">
            <button type="button" onClick={() => { setForm(example); setRows(exampleRows()); }}>예시 입력</button>
            {last && <button type="button" onClick={() => { setForm({ ...blank, ...last.raw }); setRows(last.extra as Row[]); }}>이전 값 불러오기</button>}
          </div>
          <div className="card">
            {sel('biz', '사업자 과세유형', bizOptions)}
            <div className="field"><label htmlFor="menuName">메뉴 이름<em> (선택)</em></label><input id="menuName" value={form.menuName} placeholder="예: 제육볶음" onChange={(e) => set('menuName', e.target.value)} /></div>
            {num('salePrice', '예상 판매가', '원', { positive: true })}
            {general && sel('saleTax', '판매가의 부가세', [taxOptions[1], { value: 'excluded', label: '부가세 별도' }])}
            {num('targetRate', '목표 원가율', '%', { positive: true, max: 100 })}
          </div>
          {rows.map((r, i) => {
            const cost = !isEmpty(r) && rowValid(r) ? ingredientCost({ name: '', price: toNumber(r.price), buyWeight: buyAmount(r), useWeight: useAmount(r), yieldPct: toNumber(r.yieldPct), tax: general ? r.tax : 'exempt' }) : null;
            const field = (k: keyof typeof limits, label: string, unit: string) => (
              <FieldInput field={{ id: `${k}-${r.key}`, label, unit, example: '' }} value={r[k]} error={submitted && !isEmpty(r) ? numberError(r[k], limits[k]) : null} onChange={(v) => patch(r.key, { [k]: addCommas(v) })} />
            );
            const pick = (id: string, label: string, list: Unit[], value: Unit, change: (u: Unit) => void) => (
              <FieldInput field={{ id: `${id}-${r.key}`, label, type: 'select', options: toOptions(list), example: '' }} value={value} onChange={(v) => change(v as Unit)} />
            );
            return (
              <fieldset className="card" key={r.key}>
                <legend>{rowTitle(i)}</legend>
                {i > 0 && rows.length > 2 && <button type="button" className="icon-btn remove" onClick={() => setRows(rows.filter((x) => x.key !== r.key))} aria-label={`${rowTitle(i)} 삭제`}><Trash2 /></button>}
                <div className="field"><label htmlFor={`n-${r.key}`}>재료 이름</label><input id={`n-${r.key}`} value={r.name} onChange={(e) => patch(r.key, { name: e.target.value })} /></div>
                <div className="two">
                  {field('buyWeight', '구매량', units[buyUnit(r)].label)}
                  {pick('unit', '구매 단위', Object.keys(units) as Unit[], buyUnit(r), (u) => patch(r.key, { unit: u, useUnit: useUnits[u][0] }))}
                </div>
                {field('price', '구매금액', '원')}
                <div className="two">
                  {field('useWeight', '투입용량', units[inUnit(r)].label)}
                  {pick('useUnit', '투입 단위', useUnits[buyUnit(r)], inUnit(r), (u) => patch(r.key, { useUnit: u }))}
                </div>
                <p className="row-cost" aria-live="polite">이 재료 원가 <strong>{cost === null ? '-' : formatValue(cost)}</strong></p>
                <details className="row-more">
                  <summary>손질 수율{general ? '·부가세' : ''} (현재 {r.yieldPct || '-'}%{general ? `, ${taxOptions.find((o) => o.value === r.tax)!.label}` : ''})</summary>
                  {field('yieldPct', '손질 수율', '%')}
                  {general && <FieldInput field={{ id: `tax-${r.key}`, label: '구매금액의 부가세', type: 'select', options: taxOptions, example: '' }} value={r.tax} onChange={(v) => patch(r.key, { tax: v as TaxType })} />}
                </details>
              </fieldset>
            );
          })}
          <button type="button" className="btn ghost wide" onClick={() => setRows([...rows, newRow()])}><Plus size={18} />투입재료 추가</button>
          <div className="card">
            {num('sauce', '양념류 합계(1인분)', '원', {}, '간장·고춧가루·마늘·식용유 등은 합쳐서 한 금액으로 입력')}
            {num('packaging', '포장용기 비용(1인분)', '원')}
            {general && sel('directTax', '양념류·포장 비용의 부가세', taxOptions)}
            <div className="actions">
              <button className="btn" type="submit">결과 저장</button>
              <button type="button" className="btn ghost" onClick={() => { setForm(blank); setRows(startRows()); setSubmitted(false); setNotice(''); }}>초기화</button>
            </div>
            <p className="notice" role="status">{notice}</p>
          </div>
        </form>
        <div ref={resultRef} className="result-col stick">
          {output ? <ResultPanel title={form.menuName ? `${meta.name} - ${form.menuName}` : meta.name} output={output} /> : <p className="card empty">재료의 구매량·금액과 투입용량을 입력하면 결과가 바로 표시됩니다. ‘결과 저장’을 누르면 계산기록에 남습니다.</p>}
          <Basis formula={['재료 원가 = 구매가(부가세 제외) × 투입용량 ÷ (구매량 × 수율)', '1인분 원가 = 주재료·투입재료 원가 합 + 양념류 + 포장', '원가율 = (재료 + 소스) ÷ 판매가(부가세 제외) × 100', '간이(음식점): 판매가 × (1 − 1.5%) 로 나눔 · 면세: 판매가 그대로']} basis={['일반과세자는 부가세 포함 금액을 1.1로 나눠 통일합니다. 간이·면세는 실제 지불한 금액을 입력하세요.', '간이 1.5% = 음식점업 부가가치율 15% × 10%. 음식점이 아니면 결과가 다를 수 있습니다.', '투입용량은 손질 후 실제 그릇에 들어가는 양입니다. 1kg=1,000g, 1L=1,000ml 로 환산합니다.']} />
        </div>
      </div>
    </>
  );
}
