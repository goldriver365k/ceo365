import { useState } from 'react';
import { addCommas, parseNumber } from '../calc/format';
import { fixedLines, periodOf, statement, variableLines, type StatementForm } from '../calc/statement';
import { getShared, saveStatement } from '../lib/shared';
import { getStore, read, write } from '../lib/storage';
import { numberError } from '../pages/useCustomForm';

type Saved = { month: string; form: StatementForm };
const none: Record<string, Saved> = {};
const won = (n: number) => Math.round(n).toLocaleString('ko-KR');
const two = (n: number) => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };

/** 새 달이 되면 고정비·영업일수는 두고 기간·매출·변동비를 비운다 */
const startForm = (): StatementForm => {
  const now = today(), month = now.slice(0, 7);
  const saved = read('home', none)[getStore().id];
  if (saved?.month === month) return saved.form;
  const keep = Object.fromEntries(fixedLines.map(([id]) => [id, saved?.form[id] ?? '']));
  return { ...keep, start: `${month}-01`, end: now, days: saved?.form.days || getShared().days || getStore().businessDays || '26' } as StatementForm;
};

export default function HomeStatement() {
  const [form, setForm] = useState<StatementForm>(startForm);
  const [failed, setFailed] = useState(false);
  const errorOf = (k: string) => numberError(form[k] ?? '', k === 'days' ? { max: 31 } : {});
  const period = periodOf(form.start, form.end);
  const keys = ['sales', 'receipts', 'days', ...variableLines.map((l) => l[0]), ...fixedLines.map((l) => l[0])];
  const s = keys.every((k) => !errorOf(k)) ? statement(form) : null;

  const set = (id: string, value: string) => {
    const next: StatementForm = { ...form, [id]: value };
    setForm(next);
    const ok = write('home', { ...read('home', none), [getStore().id]: { month: today().slice(0, 7), form: next } });
    // 오류가 없으면 바로 모든 계산기에 반영한다
    const valid = keys.every((k) => !numberError(next[k] ?? '', k === 'days' ? { max: 31 } : {}));
    setFailed(valid ? !(saveStatement(form, next, statement(next)) && ok) : !ok);
  };

  const input = (id: string, label: string, unit: string) => (
    <div className="field" key={id}>
      <label htmlFor={`home-${id}`}>{label}</label>
      <div className="input-unit">
        <input id={`home-${id}`} inputMode="decimal" autoComplete="off" value={form[id] ?? ''} aria-invalid={!!errorOf(id)} onChange={(e) => set(id, addCommas(e.target.value))} />
        <span>{unit}</span>
      </div>
      {errorOf(id) && <small className="error">{errorOf(id)}</small>}
    </div>
  );
  const date = (id: 'start' | 'end', label: string) => (
    <div className="field">
      <label htmlFor={`home-${id}`}>{label}</label>
      <input id={`home-${id}`} type="date" value={form[id]} onChange={(e) => set(id, e.target.value)} />
    </div>
  );
  const row = (label: string, a: number, b: number, strong = false) => (
    <tr key={label} className={strong ? 'strong' : undefined}><th scope="row">{label}</th><td>{won(a)}</td><td>{won(b)}</td></tr>
  );
  const receipts = parseNumber(form.receipts ?? '') || 0, sales = parseNumber(form.sales ?? '') || 0;

  return (
    <section className="card store-sales" aria-labelledby="statement-title">
      <h2 id="statement-title">우리 매장 이번 달 손익계산서</h2>
      <div className="two">{date('start', '시작일')}{date('end', '마지막 날')}</div>
      <p className="muted">{period ? `${period.days}일 자료${period.days < period.monthDays ? ` → 한 달(${period.monthDays}일) 예상으로 계산합니다.` : '입니다.'}` : '마지막 날은 시작일과 같거나 뒤여야 합니다.'}</p>
      {input('sales', '기간 매출', '원')}
      {input('receipts', '고객수(영수증 발행 수)', '건')}
      <p className="home-spend">객단가 <b>{sales > 0 && receipts > 0 ? `${won(sales / receipts)}원` : '-'}</b></p>
      {input('days', '월 영업일수', '일')}
      <details>
        <summary>변동비 입력 (기간 동안 쓴 금액)</summary>
        {variableLines.map(([id, label]) => input(id, label, '원'))}
      </details>
      <details>
        <summary>고정비 입력 (한 달 금액)</summary>
        {fixedLines.map(([id, label]) => input(id, label, '원'))}
      </details>
      {s ? (
        <div className="statement" role="status">
          <p>월 예상 {s.month.profit < 0 ? '영업손실' : '영업이익'} <b className={s.month.profit < 0 ? 'loss' : undefined}>{won(s.month.profit)}원</b></p>
          <table>
            <thead><tr><th>구분(원)</th><th>입력 기간</th><th>월 예상</th></tr></thead>
            <tbody>
              {row('매출', s.actual.sales, s.month.sales, true)}
              {s.variable.filter((x) => x.month).map((x) => row(x.label, x.period, x.month))}
              {row('매출총이익', s.actual.gross, s.month.gross, true)}
              {s.fixed.filter((x) => x.month).map((x) => row(x.label, x.period, x.month))}
              {row('영업이익', s.actual.profit, s.month.profit, true)}
            </tbody>
          </table>
          <p className="muted">
            {[`영업이익률 ${s.margin.toFixed(1)}%`, s.receipts !== null && `월 예상 고객 ${won(s.receipts)}건`, s.bep !== null && s.month.fixed > 0 && `손익분기 월매출 ${won(s.bep)}원`].filter(Boolean).join(' · ')}
          </p>
          <p className="muted">입력하지 않은 비용은 0원입니다. 소득세·대출 원금은 빼기 전 금액입니다.</p>
        </div>
      ) : <p className="muted">매출을 입력하면 손익계산서가 만들어집니다.</p>}
      <p className="muted">{failed ? '기기 저장 공간을 사용할 수 없어 저장하지 못했습니다.' : '입력한 값은 이 기기에 저장되고 계산기에 자동으로 채워집니다.'}</p>
    </section>
  );
}
