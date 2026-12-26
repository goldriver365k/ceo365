import { useState } from 'react';
import { forecast, periods, type Period } from '../calc/forecast';
import { addCommas, parseNumber } from '../calc/format';
import { getShared, saveHomeSales } from '../lib/shared';
import { getStore, read, write } from '../lib/storage';
import { numberError, toNumber } from '../pages/useCustomForm';

type Form = { period: Period; sales: string; customers: string; spend: string; days: string };
const none: Record<string, Form> = {};
const won = (n: number) => Math.round(n).toLocaleString('ko-KR');

export default function StoreSales() {
  const [form, setForm] = useState<Form>(() => read('home', none)[getStore().id] ?? { period: 'day', sales: '', customers: '', spend: '', days: getShared().days || getStore().businessDays || '26' });
  const [notice, setNotice] = useState('');
  const set = (patch: Partial<Form>) => {
    const next = { ...form, ...patch };
    setForm(next);
    setNotice('');
    write('home', { ...read('home', none), [getStore().id]: next });
  };
  const error = (k: 'sales' | 'customers' | 'spend' | 'days') => numberError(form[k], k === 'days' ? { max: 31 } : {});
  const valid = (['sales', 'customers', 'spend', 'days'] as const).every((k) => !error(k));
  const f = valid ? forecast(form.period, toNumber(form.sales), toNumber(form.customers), toNumber(form.spend), parseNumber(form.days) || 0) : null;
  const label = periods.find((p) => p.value === form.period)!.label;

  const input = (k: 'sales' | 'customers' | 'spend' | 'days', name: string, unit: string) => (
    <div className="field">
      <label htmlFor={`home-${k}`}>{name}</label>
      <div className="input-unit">
        <input id={`home-${k}`} inputMode="decimal" autoComplete="off" value={form[k]} aria-invalid={!!error(k)} onChange={(e) => set({ [k]: addCommas(e.target.value) })} />
        <span>{unit}</span>
      </div>
      {error(k) && <small className="error">{error(k)}</small>}
    </div>
  );

  return (
    <section className="card store-sales" aria-labelledby="store-sales-title">
      <h2 id="store-sales-title">우리 매장 월 예상 매출</h2>
      <div className="chips" role="group" aria-label="입력 기간">
        {periods.map((p) => <button type="button" key={p.value} aria-pressed={form.period === p.value} onClick={() => set({ period: p.value })}>{p.label}</button>)}
      </div>
      {input('sales', `${label} 매출`, '원')}
      {input('customers', `${label} 고객수`, '명')}
      {input('spend', '객단가', '원')}
      {form.period === 'day' && input('days', '월 영업일수', '일')}
      <p className="muted">매출·고객수·객단가 중 두 가지만 넣어도 됩니다.</p>
      <div className="store-sales-result" role="status">
        {f ? (
          <>
            <p>월 예상 매출 <b>{won(f.monthlySales)}원</b></p>
            <p>{[f.monthlyCustomers !== null && `월 예상 고객 ${won(f.monthlyCustomers)}명`, f.avgSpend !== null && `객단가 ${won(f.avgSpend)}원`].filter(Boolean).join(' · ')}</p>
          </>
        ) : <p>매출을 입력하면 월 예상 매출이 나옵니다.</p>}
      </div>
      {f && <button type="button" className="btn wide" onClick={() => setNotice(saveHomeSales(form.period, f, toNumber(form.days)) ? '저장했습니다. 계산기에 자동으로 채워집니다.' : '기기 저장 공간을 사용할 수 없어 저장하지 못했습니다.')}>저장하고 계산기에 채우기</button>}
      {notice && <p className="notice">{notice}</p>}
    </section>
  );
}
