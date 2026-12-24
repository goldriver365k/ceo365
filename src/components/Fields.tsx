import { addCommas } from '../calc/format';
import type { Field } from '../calc/types';

export default function FieldInput({ field: f, value, error, onChange, disabled = false }: { field: Field; value: string; error?: string | null; onChange: (v: string) => void; disabled?: boolean }) {
  const id = `f-${f.id}`;
  const common = { id, value, disabled, 'aria-invalid': !!error, 'aria-describedby': error ? `${id}-e` : undefined };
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
