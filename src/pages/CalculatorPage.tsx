import { Fragment, useState } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { exampleRaw, initialRaw, runCalculator, validateField, visibleFields } from '../calc/run';
import type { Raw, StoreKey } from '../calc/types';
import { addCommas } from '../calc/format';
import { definitions } from '../calculators';
import Basis from '../components/Basis';
import { Related, Sidebar, Switcher } from '../components/CalcNav';
import { toneOf } from '../lib/tone';
import FieldInput from '../components/Fields';
import SharedNotice from '../components/SharedNotice';
import { fill, getShared, saveShared, useShared } from '../lib/shared';
import LiveBar from '../components/LiveBar';
import CalcTitle from '../components/PageTitle';
import ResultPanel, { summarize } from '../components/ResultPanel';
import { calculators, type CalcMeta } from '../data/catalog';
import { defaultYear, standards, YEARS } from '../data/standards';
import { addHistory, getHistory, useHistory, useStoreInfo } from '../lib/storage';
import FoodCost from './FoodCost';
import MonthlyProfit from './MonthlyProfit';
import NotFound from './NotFound';
import { focusFirstInvalid, useResultFocus } from './useCustomForm';

export default function CalculatorPage() {
  const { slug = '' } = useParams();
  const { key } = useLocation();
  const meta = calculators.find((c) => c.slug === slug);
  if (!meta) return <NotFound />;
  const body =
    slug === 'food-cost' ? <FoodCost key={key} meta={meta} />
    : slug === 'monthly-profit' ? <MonthlyProfit key={key} meta={meta} />
    : definitions[slug] ? <Declarative key={key} meta={meta} />
    : <><CalcTitle meta={meta} /><p className="card empty">준비 중인 계산기입니다.</p></>;
  return (
    <div className={`shell ${toneOf(meta.category)}`}>
      <Sidebar meta={meta} />
      <div className="shell-main">
        {body}
        <Switcher key={slug} meta={meta} />
        <Related meta={meta} />
      </div>
    </div>
  );
}

function Declarative({ meta }: { meta: CalcMeta }) {
  const calc = definitions[meta.slug];
  const recordId = (useLocation().state as { record?: string } | null)?.record;
  const saved = getHistory().find((h) => h.id === recordId);
  // 저장한 기록을 연 것이 아니면 다른 계산기에서 저장한 자료를 먼저 채운다
  const [shared, setShared] = useState<Raw>(() => (saved ? {} : fill(getShared(), meta.slug)));
  const [raw, setRaw] = useState<Raw>(() => ({ ...initialRaw(calc), ...shared, ...(saved && (calc.migrate?.(saved.raw) ?? saved.raw)) }));
  const pool = useShared();
  const [year, setYear] = useState(() => Number(saved?.raw._year) || defaultYear());
  const [submitted, setSubmitted] = useState(false);
  const [notice, setNotice] = useState('');
  const { ref: resultRef, reveal } = useResultFocus();
  const store = useStoreInfo();
  const history = useHistory();
  const last = history.find((h) => h.slug === meta.slug);

  const result = runCalculator(calc, raw, { std: standards[year] });
  const storeFields = calc.fields.filter((f) => f.storeKey && store[f.storeKey as StoreKey]);
  const set = (id: string, v: string) => setRaw((p) => ({ ...p, [id]: v }));
  const available = fill(pool, meta.slug);
  // 가져온 값을 그대로 두고 있는 칸(선택 상자 제외)
  const sharedLabels = visibleFields(calc, raw).filter((f) => f.type !== 'select' && shared[f.id] && raw[f.id] === shared[f.id]).map((f) => f.label);
  const loadShared = () => { setShared(available); setRaw((p) => ({ ...p, ...available })); setNotice(''); };
  const clearShared = () => {
    const blank = initialRaw(calc);
    setRaw((p) => ({ ...p, ...Object.fromEntries(Object.keys(shared).filter((id) => p[id] === shared[id]).map((id) => [id, blank[id] ?? ''])) }));
    setShared({});
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (result.status !== 'ok') {
      setNotice('');
      if (result.status === 'invalid') focusFirstInvalid();
      return;
    }
    const ok = addHistory({ slug: meta.slug, raw: { ...raw, ...(calc.usesYear ? { _year: String(year) } : {}) }, summary: summarize(result.output) });
    const value = (label: string) => { const x = result.output.results.find((y) => y.label === label); return typeof x?.value === 'number' ? Math.round(x.value) : undefined; };
    saveShared(meta.slug, raw, visibleFields(calc, raw).map((f) => f.id), {
      labor: meta.slug === 'break-even' || meta.slug === 'target-sales' ? value('인건비') : undefined,
      avgSpend: meta.slug === 'break-even' || meta.slug === 'target-sales' || meta.slug === 'average-spend' ? value('평균 객단가') : undefined,
      fixedTotal: value('월 고정비 합계'),
      targetSales: meta.slug === 'target-sales' ? value('목표 월매출') : undefined,
      invest: meta.slug === 'startup-cost' ? Number(result.output.results[0].value) : undefined,
    });
    setNotice(ok ? '계산기록에 저장했습니다. 같은 자료를 쓰는 계산기에도 채워집니다.' : '기기 저장 공간을 사용할 수 없어 기록을 저장하지 못했습니다.');
    reveal();
  };

  return (
    <>
      <CalcTitle meta={meta} />
      <div className="calc">
        <form className="card" onSubmit={submit} noValidate>
          <h2 className="step"><b>1</b>정보 입력</h2>
          <div className="chips">
            <button type="button" className="example" onClick={() => { setRaw(exampleRaw(calc)); setNotice(''); }}>예시 입력</button>
            {last && <button type="button" onClick={() => { setRaw({ ...initialRaw(calc), ...(calc.migrate?.(last.raw) ?? last.raw) }); if (last.raw._year) setYear(Number(last.raw._year)); }}>이전 값 불러오기</button>}
            {storeFields.length > 0 && <button type="button" onClick={() => setRaw((p) => {
              const loaded = Object.fromEntries(storeFields.map((f) => [f.id, addCommas(store[f.storeKey as StoreKey])]));
              // 저장한 월 인건비·객단가를 불러오면 직접 입력 방식으로 보여 준다
              return {
                ...p, ...loaded,
                ...(loaded.labor && 'laborMode' in p ? { laborMode: 'direct' } : {}),
                ...(loaded.spend && 'spendMode' in p ? { spendMode: 'direct' } : {}),
              };
            })}>내 매장 정보 불러오기</button>}
            {Object.keys(available).length > 0 && !sharedLabels.length && <button type="button" onClick={loadShared}>저장 자료 불러오기</button>}
          </div>
          <SharedNotice labels={sharedLabels} onClear={clearShared} />
          {calc.usesYear && (
            <div className="field">
              <label htmlFor="year">적용 기준 연도</label>
              <select id="year" value={year} onChange={(e) => setYear(Number(e.target.value))}>{YEARS.map((y) => <option key={y} value={y}>{y}년</option>)}</select>
              <small>{year}년 최저임금 {standards[year].minimumWage.toLocaleString('ko-KR')}원</small>
            </div>
          )}
          {visibleFields(calc, raw).map((f) => {
            const value = raw[f.id] ?? '';
            const error = submitted || value ? validateField(f, value) : null;
            return (
              <Fragment key={f.id}>
                {f.group && <h3 className="group-title">{f.group}</h3>}
                <FieldInput field={f} value={value} error={error} onChange={(v) => set(f.id, v)} />
                {f.preview?.(raw) && <p className="preview"><span>{f.preview(raw)!.label}</span><strong>{f.preview(raw)!.value}</strong></p>}
              </Fragment>
            );
          })}
          {result.status === 'ok' && <LiveBar output={result.output} onShow={reveal} />}
          <div className="actions">
            <button className="btn" type="submit">결과 저장</button>
            <button className="btn ghost" type="button" onClick={() => { setRaw(initialRaw(calc)); setSubmitted(false); setNotice(''); }}>초기화</button>
          </div>
          <p className="notice" role="status">{notice}</p>
        </form>
        <div ref={resultRef} className="result-col stick">
          {result.status === 'ok' && <ResultPanel title={meta.name} output={result.output} />}
          {result.status === 'error' && <p className="card error" role="alert">{result.message}</p>}
          {result.status === 'invalid' && <p className="card empty">값을 입력하면 결과가 바로 표시됩니다. ‘결과 저장’을 누르면 계산기록에 남습니다.</p>}
          <Basis formula={calc.formula} basis={calc.basis} keys={calc.sources} />
        </div>
      </div>
    </>
  );
}
