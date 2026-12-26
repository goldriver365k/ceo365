import { X } from 'lucide-react';
import { addCommas } from '../calc/format';
import { itemError, parseItems, type Item } from '../calc/items';
import type { Field } from '../calc/types';

export default function FieldInput({ field: f, value, error, onChange, disabled = false }: { field: Field; value: string; error?: string | null; onChange: (v: string) => void; disabled?: boolean }) {
  const id = `f-${f.id}`;
  if (f.type === 'items') {
    const items = parseItems(value);
    const update = (next: Item[]) => onChange(next.length ? JSON.stringify(next) : '');
    const patch = (i: number, p: Partial<Item>) => update(items.map((x, j) => (j === i ? { ...x, ...p } : x)));
    return (
      <div className="field" role="group" aria-label={f.label}>
        {items.map((item, i) => (
          <div className="item-row" key={i}>
            <input aria-label={`추가 항목 ${i + 1} 이름`} placeholder="항목 이름" value={item.name} onChange={(e) => patch(i, { name: e.target.value })} />
            <div className="input-unit">
              <input aria-label={`추가 항목 ${i + 1} 금액`} inputMode="decimal" autoComplete="off" placeholder="0" aria-invalid={!!itemError(item)} value={item.amount} onChange={(e) => patch(i, { amount: addCommas(e.target.value) })} />
              <span>원</span>
            </div>
            <button type="button" className="icon-btn" aria-label={`추가 항목 ${i + 1} 삭제`} onClick={() => update(items.filter((_, j) => j !== i))}><X aria-hidden /></button>
          </div>
        ))}
        <button type="button" className="btn ghost wide" onClick={() => update([...items, { name: '', amount: '' }])}>+ {f.label}</button>
        {f.help && <small>{f.help}</small>}
        {error && <small className="error" role="alert">{error}</small>}
      </div>
    );
  }
  const common = { id, value, disabled, 'aria-invalid': !!error, 'aria-describedby': error ? `${id}-e` : undefined };
  if (f.type === 'select' && f.buttons) {
    return (
      <div className="field" role="group" aria-labelledby={`${id}-l`}>
        <span className="field-label" id={`${id}-l`}>{f.label}</span>
        <div className="segmented">
          {f.options!.map((o) => <button type="button" key={o.value} disabled={disabled} aria-pressed={value === o.value} onClick={() => onChange(o.value)}>{o.label}</button>)}
        </div>
        {f.help && <small>{f.help}</small>}
      </div>
    );
  }
  return (
    <div className="field">
      <label htmlFor={id}>{f.label}{f.optional && <em> (선택)</em>}</label>
      {f.type === 'select' ? (
        <select {...common} onChange={(e) => onChange(e.target.value)}>
          {f.options!.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      ) : f.type === 'date' ? (
        <input {...common} type="date" onChange={(e) => onChange(e.target.value)} />
      ) : f.type === 'text' ? (
        <textarea {...common} rows={6} placeholder={f.example} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <div className="input-unit">
          <input {...common} inputMode="decimal" autoComplete="off" placeholder={f.example ? `예: ${addCommas(f.example)}` : ''} onChange={(e) => onChange(addCommas(e.target.value))} />
          {f.unit && <span>{f.unit}</span>}
        </div>
      )}
      {f.help && <small>{f.help}</small>}
      {error && <small className="error" id={`${id}-e`} role="alert">{error}</small>}
    </div>
  );
}
