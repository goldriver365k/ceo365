import { useEffect, useState } from 'react';
import { addCommas, parseNumber } from '../calc/format';
import { periodOf, statement, supplyOf, utilityLines, variableLines, type StatementForm } from '../calc/statement';
import { legacyCosts } from '../calc/legacyCosts';
import { getShared, clearStatement, saveStatement, saveUtilities, utilityToPeriod } from '../lib/shared';
import { costError, costIds, costsOf } from '../lib/costForm';
import { getStore, read, write } from '../lib/storage';
import { numberError } from '../pages/useCustomForm';
import CostFields from './CostFields';
import PdfButton from './PdfButton';

type Saved = { month: string; form: StatementForm };
const none: Record<string, Saved> = {};
const won = (n: number) => Math.round(n).toLocaleString('ko-KR');
const percent = (part: number, whole: number) => `${((part / whole) * 100).toFixed(1)}%`;
const two = (n: number) => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };

/** 새 달이 되면 고정비·영업일수는 두고 기간·매출·변동비를 비운다. 고정비·인건비는 계산기와 같은 자료를 쓴다 */
const startForm = (): StatementForm => {
  const now = today(), month = now.slice(0, 7);
  const saved = read('home', none)[getStore().id];
  const old = legacyCosts(saved?.form ?? {});
  const kept: Record<string, string> = saved?.month === month ? old : Object.fromEntries(['vat', 'days', ...costIds].map((id) => [id, old[id] ?? '']));
  const shared = legacyCosts(getShared());
  const fromShared = costIds.some((id) => shared[id]) ? Object.fromEntries(costIds.map((id) => [id, shared[id] ?? ''])) : {};
  const form: Record<string, string> & { start?: string } = { start: `${month}-01`, end: now, ...kept, ...fromShared };
  // 유틸리티는 손익계산서에서는 기간 금액, 계산기에서는 한 달 금액이다
  const period = periodOf(form.start ?? '', (form as Record<string, string>).end);
  const factor = period ? period.monthDays / period.days : 1;
  const values = form as Record<string, string>;
  for (const [id] of utilityLines) {
    const mine = saved?.month === month ? old[id] : undefined;
    if (Object.keys(fromShared).length) values[id] = utilityToPeriod(mine, shared[id], factor);
    else if (saved?.month !== month) values[id] = '';
  }
  return {
    ...form,
    utilityBasis: 'period',
    days: shared.days || form.days || getStore().businessDays || '26',
    // 예전에 넣은 매출·인건비 금액은 그대로 계산한다
    vat: form.vat || (form.sales ? 'excl' : 'incl'),
    rentType: form.rentType || 'fixed',
    laborMode: form.laborMode || (form.labor ? 'direct' : 'calc'),
  } as unknown as StatementForm;
};

/** 직원 정보로 계산하는 방식이면 계산한 금액을 인건비 칸에 넣는다 */
const withStaffCost = (form: StatementForm) => {
  if (form.laborMode !== 'calc') return { form, staff: null };
  const { staff } = costsOf(form);
  return { form: { ...form, labor: staff && staff.total ? won(staff.total) : '' } as StatementForm, staff };
};

export default function HomeStatement() {
  const [form, setForm] = useState<StatementForm>(startForm);
  const [failed, setFailed] = useState(false);
  const errorOf = (k: string) => numberError(form[k] ?? '', k === 'days' ? { max: 31 } : {});
  const period = periodOf(form.start, form.end);
  const keys = ['sales', 'receipts', 'days', ...variableLines.map((l) => l[0])];
  const validate = (f: StatementForm) => keys.every((k) => !numberError(f[k] ?? '', k === 'days' ? { max: 31 } : {})) && !costError(f);
  const effective = withStaffCost(form);
  const s = validate(form) ? statement(form) : null;

  useEffect(() => {
    const saved = read('home', none)[getStore().id];
    if (saved && !saved.form.utilityBasis && saved.month === today().slice(0, 7)) saveUtilities(form);
  }, []); // 처음 열 때 한 번만

  const set = (id: string, value: string) => {
    const next: StatementForm = { ...form, [id]: value };
    setForm(next);
    const ok = write('home', { ...read('home', none), [getStore().id]: { month: today().slice(0, 7), form: next } });
    // 오류가 없으면 바로 모든 계산기에 반영한다
    const valid = validate(next);
    setFailed(valid ? !(saveStatement(effective.form, withStaffCost(next).form, statement(next)) && ok) : !ok);
  };

  const clearAll = () => {
    if (!confirm('손익계산서에 입력한 값을 모두 지울까요?\n계산기에 함께 쓰던 매출·비용·인건비도 비워집니다. 계산기록과 저장한 메뉴는 남습니다.')) return;
    setFailed(!clearStatement());
    setForm(startForm());
  };

  const input = (id: string, label: string, unit: string, hint?: string) => (
    <div className="field" key={id}>
      <label htmlFor={`home-${id}`}>{label}</label>
      <div className="input-unit">
        <input id={`home-${id}`} inputMode="decimal" autoComplete="off" value={form[id] ?? ''} aria-invalid={!!errorOf(id)} onChange={(e) => set(id, addCommas(e.target.value))} />
        <span>{unit}</span>
      </div>
      {errorOf(id) && <small className="error">{errorOf(id)}</small>}
      {hint && <small>{hint}</small>}
    </div>
  );
  const date = (id: 'start' | 'end', label: string) => (
    <div className="field">
      <label htmlFor={`home-${id}`}>{label}</label>
      <input id={`home-${id}`} type="date" value={form[id]} onChange={(e) => set(id, e.target.value)} />
    </div>
  );
  const row = (label: string, a: number, b: number, sales: number, strong = false) => (
    <tr key={label} className={strong ? 'strong' : undefined}><th scope="row">{label}</th><td>{won(a)}</td><td>{won(b)}</td><td>{percent(b, sales)}</td></tr>
  );
  const receipts = parseNumber(form.receipts ?? '') || 0, sales = parseNumber(form.sales ?? '') || 0;
  const supply = supplyOf(sales, form.vat);
  const businessDays = parseNumber(form.days ?? '') || 0;
  const utility = period ? utilityLines.reduce((sum, [id]) => sum + (parseNumber(form[id] ?? '') || 0), 0) * (period.monthDays / period.days) : 0;

  return (
    <section className="card store-sales" aria-labelledby="statement-title">
      <details>
      <summary>
        <h2 id="statement-title">우리 매장 {period && period.days < period.monthDays ? '한 달 예상 손익계산서' : '한 달 손익계산서'}</h2>
        <small>{s ? `월 ${period && period.days < period.monthDays ? '예상 ' : ''}${s.month.profit < 0 ? '영업손실' : '영업이익'} ${won(s.month.profit)}원` : '눌러서 매출과 비용을 입력하세요'}</small>
      </summary>
      <div className="two">{date('start', '시작일')}{date('end', '마지막 날')}</div>
      <p className="muted">{period ? `${period.days}일 자료${period.days < period.monthDays ? ` → 한 달(${period.monthDays}일) 예상으로 계산합니다.` : '입니다.'}` : '마지막 날은 시작일과 같거나 뒤여야 합니다.'}</p>
      <div className="field">
        <label htmlFor="home-vat">매출 금액 기준</label>
        <select id="home-vat" value={form.vat} onChange={(e) => set('vat', e.target.value)}>
          <option value="incl">부가세 포함 금액</option>
          <option value="excl">부가세 제외 금액</option>
        </select>
        <small>간이·면세 사업자는 ‘부가세 제외 금액’을 고르면 입력한 그대로 계산합니다.</small>
      </div>
      {input('sales', '기간 매출', '원', form.vat === 'incl' && sales > 0 && !errorOf('sales') ? `부가세 제외 ${won(supply)}원 · 부가세 ${won(sales - supply)}원` : undefined)}
      {input('receipts', '고객수(영수증 발행 수)', '건')}
      <p className="home-spend">객단가(부가세 제외) <b>{sales > 0 && receipts > 0 ? `${won(supply / receipts)}원` : '-'}</b></p>
      {input('days', '월 영업일수', '일')}
      <h3 className="group-title">변동비 (기간 동안 쓴 금액)</h3>
      {variableLines.map(([id, label]) => input(id, label, '원', sales > 0 && form[id] && !errorOf(id) ? `매출의 ${percent(parseNumber(form[id]) ?? 0, supply)}` : undefined))}
      <p className="home-spend">변동비율 <b>{sales > 0 ? percent(variableLines.reduce((sum, [id]) => sum + (parseNumber(form[id] ?? '') || 0), 0), supply) : '-'}</b></p>
      <p className="muted">아래 임대료·관리비·추가 항목·인건비는 한 달 금액입니다. 유틸리티만 입력 기간에 쓴 금액을 넣으면 1일 비용 × 월 영업일수로 바꿔 계산기에 넘깁니다.</p>
      <CostFields raw={form} onChange={set} utilityTitle="2. 유틸리티 (입력 기간에 쓴 금액)" />
      {utility > 0 && period && (
        <p className="home-spend">유틸리티 한 달 환산 <b>{won(utility)}원</b></p>
      )}
      {utility > 0 && period && businessDays > 0 && <p className="muted">하루 {won(utility / businessDays)}원 × 월 영업일수 {businessDays}일</p>}
      <p className="home-spend">매장 인건비(월) <b>{effective.form.labor ? `${effective.form.labor}원` : '-'}</b></p>
      {effective.staff && effective.staff.total > 0 && (
        <p className="muted">점주 {won(effective.staff.owner)}원, 정규직 {won(effective.staff.ft)}원, 아르바이트 {won(effective.staff.pt)}원, 4대보험·퇴직금 {won(effective.staff.burden)}원</p>
      )}
      {s && (
        <PdfButton doc={() => ({
          title: `우리 매장 ${period && period.days < period.monthDays ? '한 달 예상 ' : ''}손익계산서`,
          main: { label: `월 예상 ${s.month.profit < 0 ? '영업손실' : '영업이익'}`, value: `${won(s.month.profit)}원` },
          blocks: [
            { rows: [['입력 기간', `${form.start} ~ ${form.end} (${period!.days}일)`], ['월 영업일수', `${form.days}일`], ...(s.receipts !== null ? [['월 예상 고객', `${won(s.receipts)}건`], ['객단가(부가세 제외)', `${won(s.avgSpend!)}원`]] : []), ...(s.bep !== null && s.month.fixed > 0 ? [['손익분기 월매출', `${won(s.bep)}원`]] : [])] },
            {
              heading: '손익계산서', head: ['구분(원)', '입력 기간', '월 예상', '비율'],
              rows: [
                ['매출', s.actual.sales, s.month.sales] as const,
                ...s.variable.filter((x) => x.month).map((x) => [x.label, x.period, x.month] as const),
                ['변동비 합계', s.actual.variable, s.month.variable] as const,
                ['매출총이익', s.actual.gross, s.month.gross] as const,
                ...s.fixed.filter((x) => x.month).map((x) => [x.label, x.period, x.month] as const),
                ['영업이익', s.actual.profit, s.month.profit] as const,
              ].map(([label, a, b]) => [label, won(a), won(b), percent(b, s.month.sales)]),
              notes: ['매출은 부가세를 뺀 금액입니다. 입력하지 않은 비용은 0원이며, 소득세·대출 원금은 빼기 전 금액입니다.'],
            },
          ],
        })} />
      )}
      {s && (
        <div className="costbar livebar">
          <span>월 {period && period.days < period.monthDays ? '예상 ' : ''}{s.month.profit < 0 ? '영업손실' : '영업이익'}<strong className={s.month.profit < 0 ? 'loss' : undefined}>{won(s.month.profit)}원</strong></span>
          <button type="button" onClick={(e) => e.currentTarget.closest('details')?.querySelector('.statement')?.scrollIntoView({ block: 'start' })}>표 보기</button>
        </div>
      )}
      {s ? (
        <div className="statement" role="status">
          <p>월 예상 {s.month.profit < 0 ? '영업손실' : '영업이익'} <b className={s.month.profit < 0 ? 'loss' : undefined}>{won(s.month.profit)}원</b></p>
          <table>
            <thead><tr><th>구분(원)</th><th>입력 기간</th><th>월 예상</th><th>비율</th></tr></thead>
            <tbody>
              {row('매출', s.actual.sales, s.month.sales, s.month.sales, true)}
              {s.variable.filter((x) => x.month).map((x) => row(x.label, x.period, x.month, s.month.sales))}
              {row('변동비 합계', s.actual.variable, s.month.variable, s.month.sales, true)}
              {row('매출총이익', s.actual.gross, s.month.gross, s.month.sales, true)}
              {s.fixed.filter((x) => x.month).map((x) => row(x.label, x.period, x.month, s.month.sales))}
              {row('영업이익', s.actual.profit, s.month.profit, s.month.sales, true)}
            </tbody>
          </table>
          <p className="muted">
            {[s.receipts !== null && `월 예상 고객 ${won(s.receipts)}건`, s.bep !== null && s.month.fixed > 0 && `손익분기 월매출 ${won(s.bep)}원`].filter(Boolean).join(' · ')}
          </p>
          <p className="muted">매출은 부가세를 뺀 금액입니다. 비용도 부가세를 뺀 금액으로 넣으면 더 정확합니다. 입력하지 않은 비용은 0원입니다. 소득세·대출 원금은 빼기 전 금액입니다.</p>
        </div>
      ) : <p className="muted">매출을 입력하면 손익계산서가 만들어집니다.</p>}
      <button type="button" className="btn danger wide" onClick={clearAll}>전체 지우기</button>
      <p className="muted">{failed ? '기기 저장 공간을 사용할 수 없어 저장하지 못했습니다.' : '입력한 값은 이 기기에 저장되고 계산기에 자동으로 채워집니다.'}</p>
      </details>
    </section>
  );
}
