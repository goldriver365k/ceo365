import { Copy, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatValue } from '../calc/format';
import {
  allUnits, calcLine, cashPaid, isBlankLine, isCount, newId, newLine, specOf, unitTable, useUnitsFor,
  type Basis, type Line, type Material, type Prep, type Spec, type Tax, type Unit,
} from '../calc/recipe';
import { numberError, toNumber } from '../pages/useCustomForm';
import { saveMaterial } from '../lib/recipeStore';
import FieldInput from './Fields';

export const taxOptions = [{ value: 'exempt', label: '면세' }, { value: 'included', label: '부가세 포함' }, { value: 'excluded', label: '부가세 별도' }];
const unitOptions = (list: Unit[]) => list.map((value) => ({ value, label: unitTable[value].label }));
const basisOptions = [{ value: 'raw', label: '손질 전 중량' }, { value: 'trimmed', label: '손질 후 중량' }, { value: 'cooked', label: '조리 후 중량' }];

export function NumberField({ id, label, unit, value, onChange, opts, help }: { id: string; label: string; unit?: string; value: string; onChange: (v: string) => void; opts?: Parameters<typeof numberError>[1]; help?: string }) {
  return <FieldInput field={{ id, label, unit, example: '', help }} value={value} error={value ? numberError(value, opts) : null} onChange={onChange} />;
}
export function SelectField({ id, label, value, options, onChange }: { id: string; label: string; value: string; options: { value: string; label: string }[]; onChange: (v: string) => void }) {
  return <FieldInput field={{ id, label, type: 'select', options, example: '' }} value={value} onChange={onChange} />;
}
export function TextField({ id, label, value, onChange, placeholder, list }: { id: string; label: string; value: string; onChange: (v: string) => void; placeholder?: string; list?: string }) {
  return <div className="field"><label htmlFor={id}>{label}</label><input id={id} value={value} placeholder={placeholder} list={list} onChange={(e) => onChange(e.target.value)} /></div>;
}

/** 부가세가 붙는 금액의 공제 여부 */
export function Deductible({ tax, checked, onChange }: { tax: Tax; checked: boolean; onChange: (v: boolean) => void }) {
  if (tax === 'exempt') return null;
  return <label className="check"><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />매입 부가세 공제 가능</label>;
}

/** 구매 정보와 수율 입력 (메뉴·소스·단가표 공용) */
export function SpecFields({ id, spec, onChange }: { id: string; spec: Spec; onChange: (p: Partial<Spec>) => void }) {
  return (
    <>
      <div className="two">
        <NumberField id={`qty-${id}`} label="구매량" unit={unitTable[spec.buyUnit].label} value={spec.buyQty} opts={{ positive: true }} onChange={(v) => onChange({ buyQty: v })} />
        <SelectField id={`unit-${id}`} label="구매 단위" value={spec.buyUnit} options={unitOptions(allUnits)} onChange={(v) => onChange({ buyUnit: v as Unit })} />
      </div>
      {isCount(spec.buyUnit) && (
        <div className="two">
          <NumberField id={`pack-${id}`} label={`1${unitTable[spec.buyUnit].label}당 내용량 (선택)`} unit={unitTable[spec.packUnit].label} value={spec.packQty} opts={{ positive: true }} onChange={(v) => onChange({ packQty: v })} />
          <SelectField id={`packunit-${id}`} label="내용량 단위" value={spec.packUnit} options={unitOptions(['g', 'kg', 'ml', 'L', 'ea'])} onChange={(v) => onChange({ packUnit: v as Unit })} />
        </div>
      )}
      <div className="two">
        <NumberField id={`price-${id}`} label="구매금액" unit="원" value={spec.price} onChange={(v) => onChange({ price: v })} help={spec.tax === 'excluded' && toNumber(spec.price) > 0 ? `결제금액 ${formatValue(cashPaid(toNumber(spec.price), spec.tax))}` : undefined} />
        <SelectField id={`tax-${id}`} label="부가세 구분" value={spec.tax} options={taxOptions} onChange={(v) => onChange({ tax: v as Tax })} />
      </div>
      <Deductible tax={spec.tax} checked={spec.deductible} onChange={(v) => onChange({ deductible: v })} />
      <NumberField id={`trim-${id}`} label="손질 수율" unit="%" value={spec.trim} opts={{ positive: true, max: 100 }} onChange={(v) => onChange({ trim: v })} />
    </>
  );
}

function LineForm({ line, result, materials, preps, onChange }: { line: Line; result: ReturnType<typeof calcLine>; materials: Material[]; preps: Prep[]; onChange: (p: Partial<Line>) => void }) {
  const s = result.line;
  const linked = line.kind === 'food' && materials.some((m) => m.id === line.refId);
  const prep = line.kind === 'prep' ? preps.find((p) => p.id === line.refId) : undefined;
  const units: Unit[] = line.kind === 'prep'
    ? ((prep ? unitTable[prep.outUnit].dim : line.unitDim) === 'volume' ? ['ml', 'L'] : ['g', 'kg', 'mg'])
    : useUnitsFor(s);
  /** 구매 단위를 바꾸면 투입 단위를 그에 맞춘다 */
  const patchSpec = (p: Partial<Spec>) => {
    const list = useUnitsFor({ ...line, ...p });
    onChange(list.includes(line.useUnit) ? p : { ...p, useUnit: list[0] });
  };
  const register = () => {
    const m: Material = { ...specOf(line), id: newId(), category: '', supplier: '', changedAt: Date.now(), history: [] };
    if (saveMaterial(m)) onChange({ refId: m.id });
  };
  return (
    <>
      {line.kind === 'prep' ? <p className="linked">직접 만든 소스·육수: <strong>{result.name}</strong></p> : (
        <>
          <TextField id={`name-${line.id}`} label="식재료 이름" value={s.name} onChange={(v) => !linked && onChange({ name: v })} />
          {linked ? (
            <p className="linked">단가표 연동 중 · {formatValue(toNumber(s.price))} / {s.buyQty}{unitTable[s.buyUnit].label} · 손질 수율 {s.trim}%<br />
              <Link to="/ingredients">단가표에서 수정</Link> · <button type="button" className="btn ghost mini" onClick={() => onChange({ ...specOf(s), refId: undefined })}>연동 해제</button></p>
          ) : <SpecFields id={line.id} spec={line} onChange={patchSpec} />}
        </>
      )}
      <div className="two">
        <NumberField id={`use-${line.id}`} label="투입량" unit={unitTable[line.useUnit].label} value={line.useQty} onChange={(v) => onChange({ useQty: v })} />
        <SelectField id={`useunit-${line.id}`} label="투입 단위" value={line.useUnit} options={unitOptions(units)} onChange={(v) => onChange({ useUnit: v as Unit })} />
      </div>
      <p className="row-cost" aria-live="polite">이 재료 원가 <strong>{result.cost === null ? '-' : formatValue(result.cost)}</strong></p>
      {line.kind === 'food' && (
        <details className="more-fields">
          <summary>상세 설정 (투입량 기준·조리 수율)</summary>
          <SelectField id={`basis-${line.id}`} label="투입량 기준" value={line.basis} options={basisOptions} onChange={(v) => onChange({ basis: v as Basis })} />
          {!linked && (
            <>
              <NumberField id={`cook-${line.id}`} label="조리 수율" unit="%" value={line.cook} opts={{ positive: true, max: 1000 }} onChange={(v) => onChange({ cook: v })} help="쌀·건면처럼 늘어나면 100%를 넘게 입력" />
              <NumberField id={`density-${line.id}`} label="밀도 (선택)" unit="g/ml" value={line.density} opts={{ positive: true }} onChange={(v) => patchSpec({ density: v })} help="무게와 부피를 서로 환산할 때만 입력" />
              <button type="button" className="btn ghost mini wide" onClick={register} disabled={!line.name}>식재료 단가표에 등록</button>
            </>
          )}
        </details>
      )}
    </>
  );
}

/** 식재료 목록: 입력을 마친 줄은 한 줄 요약으로 접는다 */
export default function LineList({ lines, onChange, materials, preps, allowPrep = true, initiallyOpen = true, addLabel = '식재료 추가' }: {
  lines: Line[]; onChange: (lines: Line[]) => void; materials: Material[]; preps: Prep[]; allowPrep?: boolean; initiallyOpen?: boolean; addLabel?: string;
}) {
  const [open, setOpen] = useState<string[]>(() => (initiallyOpen ? lines.filter(isBlankLine).map((l) => l.id) : []));
  const patch = (id: string, p: Partial<Line>) => onChange(lines.map((l) => (l.id === id ? { ...l, ...p } : l)));
  const add = (line: Line, edit: boolean) => {
    // 비어 있는 입력칸은 새 줄로 바꾼다
    onChange([...lines.filter((l) => !isBlankLine(l)), line]);
    setOpen((o) => (edit ? [...o, line.id] : o));
  };
  const load = (value: string) => {
    const [kind, id] = value.split(':');
    const m = materials.find((x) => x.id === id);
    const p = preps.find((x) => x.id === id);
    if (kind === 'm' && m) add(newLine({ ...specOf(m), refId: m.id, useUnit: useUnitsFor(m)[0] }), true);
    if (kind === 'p' && p) add(newLine({ kind: 'prep', refId: p.id, name: p.name, useUnit: unitTable[p.outUnit].dim === 'volume' ? 'ml' : 'g' }), true);
  };
  return (
    <>
      {lines.map((line, i) => {
        const result = calcLine(line, materials, preps);
        const editing = open.includes(line.id) || isBlankLine(line);
        if (!editing) {
          return (
            <div className="line" key={line.id}>
              <button type="button" className="line-summary" onClick={() => setOpen([...open, line.id])}>
                <strong>{result.name}</strong>
                <span>{result.line.useQty}{unitTable[line.useUnit].label}</span>
                <span>{line.kind === 'prep' ? '제조' : `${result.line.trim}%`}</span>
                <strong>{result.cost === null ? '확인 필요' : formatValue(result.cost)}</strong>
                {/* 화면 낭독기용: 보이는 내용 뒤에 동작을 읽는다 */}
                <span className="sr-only"> 수정</span>
              </button>
            </div>
          );
        }
        return (
          <div className="card line" key={line.id} role="group" aria-label={`식재료 ${i + 1}`}>
            <h3>식재료 {i + 1}</h3>
            <LineForm line={line} result={result} materials={materials} preps={preps} onChange={(p) => patch(line.id, p)} />
            {result.error && !isBlankLine(line) && <p className="error" role="alert">{result.error}</p>}
            <div className="line-tools">
              <button type="button" className="btn" disabled={!!result.error} onClick={() => setOpen(open.filter((x) => x !== line.id))}>입력 완료</button>
              <button type="button" className="btn ghost" disabled={isBlankLine(line)} onClick={() => { const id = newId(); onChange([...lines.slice(0, i + 1), { ...line, id }, ...lines.slice(i + 1)]); setOpen([...open, id]); }}><Copy size={16} />복제</button>
              <button type="button" className="btn ghost" onClick={() => onChange(lines.length > 1 ? lines.filter((l) => l.id !== line.id) : [newLine()])}><Trash2 size={16} />삭제</button>
            </div>
          </div>
        );
      })}
      <button type="button" className="btn ghost wide" onClick={() => add(newLine(), true)}>+ {addLabel}</button>
      {(materials.length > 0 || (allowPrep && preps.length > 0)) && (
        <div className="field">
          <label htmlFor="load-registered">등록한 식재료 불러오기</label>
          <select id="load-registered" value="" onChange={(e) => load(e.target.value)}>
            <option value="">선택하세요</option>
            {materials.map((m) => <option key={m.id} value={`m:${m.id}`}>{m.name}</option>)}
            {allowPrep && preps.map((p) => <option key={p.id} value={`p:${p.id}`}>[직접 제조] {p.name}</option>)}
          </select>
        </div>
      )}
    </>
  );
}

