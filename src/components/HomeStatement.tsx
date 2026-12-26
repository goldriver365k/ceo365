import { useState } from 'react';
import { addCommas, parseNumber } from '../calc/format';
import { fixedLines, periodOf, statement, variableLines, type StatementForm } from '../calc/statement';
import { getShared, saveStatement, staffIds } from '../lib/shared';
import { validateField, visibleFields } from '../calc/run';
import { laborFields, staffOf } from '../calculators/profit';
import { defaultYear, standards } from '../data/standards';
import FieldInput from './Fields';
import { getStore, read, write } from '../lib/storage';
import { numberError } from '../pages/useCustomForm';

type Saved = { month: string; form: StatementForm };
const none: Record<string, Saved> = {};
const won = (n: number) => Math.round(n).toLocaleString('ko-KR');
const percent = (part: number, whole: number) => `${((part / whole) * 100).toFixed(1)}%`;
const two = (n: number) => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };

/** 새 달이 되면 고정비·영업일수는 두고 기간·매출·변동비를 비운다 */
const startForm = (): StatementForm => {
  const now = today(), month = now.slice(0, 7);
  const saved = read('home', none)[getStore().id];
  // 인건비 방식: 이전에 금액을 넣었으면 직접 입력, 아니면 직원 정보로 계산
  const withLabor = (form: StatementForm): StatementForm => {
    if (form.laborMode) return form;
    if (form.labor) return { ...form, laborMode: 'direct' };
    const shared = getShared();
    return { ...Object.fromEntries(staffIds.map((id) => [id, shared[id] ?? ''])), ...form, laborMode: 'calc' } as StatementForm;
  };
  if (saved?.month === month) return withLabor(saved.form);
  const keep = Object.fromEntries([...fixedLines.map(([id]) => id), 'laborMode', ...staffIds].map((id) => [id, saved?.form[id] ?? '']));
  return withLabor({ ...keep, start: `${month}-01`, end: now, days: saved?.form.days || getShared().days || getStore().businessDays || '26' } as StatementForm);
};

// 예시 숫자는 입력값으로 보일 수 있어 첫 화면에서는 비운다
const staffFields = { fields: laborFields().map((f) => ({ ...f, group: undefined, storeKey: undefined, example: '' })) };
const staffError = (form: StatementForm) => visibleFields(staffFields as never, form).some((f) => f.id !== 'labor' && f.type !== 'select' && validateField(f, form[f.id] ?? ''));
/** 직원 정보로 계산하는 방식이면 계산한 금액을 인건비 칸에 넣는다 */
const withStaffCost = (form: StatementForm) => {
  if (form.laborMode !== 'calc') return { form, staff: null };
  const n = (id: string) => parseNumber(form[id] ?? '') || 0;
  const year = defaultYear(new Date(form.start || today()));
  const staff = staffError(form) ? null : staffOf({ n, s: (id) => form[id] ?? '' }, standards[year]);
  return { form: { ...form, labor: staff && staff.total ? won(staff.total) : '' } as StatementForm, staff };
};

export default function HomeStatement() {
  const [form, setForm] = useState<StatementForm>(startForm);
  const [failed, setFailed] = useState(false);
  const errorOf = (k: string) => numberError(form[k] ?? '', k === 'days' ? { max: 31 } : {});
  const period = periodOf(form.start, form.end);
  const keys = ['sales', 'receipts', 'days', ...variableLines.map((l) => l[0]), ...fixedLines.map((l) => l[0])];
  const effective = withStaffCost(form);
  const s = keys.every((k) => !errorOf(k)) && !(form.laborMode === 'calc' && staffError(form)) ? statement(effective.form) : null;

  const set = (id: string, value: string) => {
    const next: StatementForm = { ...form, [id]: value };
    setForm(next);
    const ok = write('home', { ...read('home', none), [getStore().id]: { month: today().slice(0, 7), form: next } });
    // 오류가 없으면 바로 모든 계산기에 반영한다
    const valid = keys.every((k) => !numberError(next[k] ?? '', k === 'days' ? { max: 31 } : {})) && !(next.laborMode === 'calc' && staffError(next));
    const after = withStaffCost(next).form;
    setFailed(valid ? !(saveStatement(effective.form, after, statement(after)) && ok) : !ok);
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

  return (
    <section className="card store-sales" aria-labelledby="statement-title">
      <h2 id="statement-title">우리 매장 {period && period.days < period.monthDays ? '한 달 예상 손익계산서' : '이번 달 손익계산서'}</h2>
      <div className="two">{date('start', '시작일')}{date('end', '마지막 날')}</div>
      <p className="muted">{period ? `${period.days}일 자료${period.days < period.monthDays ? ` → 한 달(${period.monthDays}일) 예상으로 계산합니다.` : '입니다.'}` : '마지막 날은 시작일과 같거나 뒤여야 합니다.'}</p>
      {input('sales', '기간 매출', '원')}
      {input('receipts', '고객수(영수증 발행 수)', '건')}
      <p className="home-spend">객단가 <b>{sales > 0 && receipts > 0 ? `${won(sales / receipts)}원` : '-'}</b></p>
      {input('days', '월 영업일수', '일')}
      <h3 className="group-title">변동비 (기간 동안 쓴 금액)</h3>
      {variableLines.map(([id, label]) => input(id, label, '원', sales > 0 && form[id] && !errorOf(id) ? `매출의 ${percent(parseNumber(form[id]) ?? 0, sales)}` : undefined))}
      <p className="home-spend">변동비율 <b>{sales > 0 ? percent(variableLines.reduce((sum, [id]) => sum + (parseNumber(form[id] ?? '') || 0), 0), sales) : '-'}</b></p>
      <h3 className="group-title">고정비 (한 달 금액)</h3>
      {fixedLines.filter(([id]) => id !== 'labor').map(([id, label]) => input(id, label, '원'))}
      <h3 className="group-title">인건비 (매장 총인건비)</h3>
      {visibleFields(staffFields as never, form).map((f) => (
        <FieldInput key={f.id} field={f} value={form[f.id] ?? ''} error={form[f.id] ? validateField(f, form[f.id]) : null} onChange={(v) => set(f.id, v)} />
      ))}
      <p className="home-spend">매장 총인건비(월) <b>{effective.form.labor ? `${effective.form.labor}원` : '-'}</b></p>
      {effective.staff && effective.staff.total > 0 && (
        <p className="muted">점주 {won(effective.staff.owner)}원 · 정규직 {won(effective.staff.ft)}원 · 아르바이트 {won(effective.staff.pt)}원 · 4대보험·퇴직금 {won(effective.staff.burden)}원</p>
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
          <p className="muted">입력하지 않은 비용은 0원입니다. 소득세·대출 원금은 빼기 전 금액입니다.</p>
        </div>
      ) : <p className="muted">매출을 입력하면 손익계산서가 만들어집니다.</p>}
      <p className="muted">{failed ? '기기 저장 공간을 사용할 수 없어 저장하지 못했습니다.' : '입력한 값은 이 기기에 저장되고 계산기에 자동으로 채워집니다.'}</p>
    </section>
  );
}
