import { Fragment } from 'react';
import { validateField } from '../calc/run';
import { visibleCostFields } from '../lib/costForm';
import FieldInput from './Fields';

/** 손익분기점 계산기와 같은 고정비·인건비 입력칸 */
export default function CostFields({ raw, onChange, utilityTitle }: { raw: Record<string, string>; onChange: (id: string, value: string) => void; utilityTitle?: string }) {
  return (
    <>
      {visibleCostFields(raw).map((f) => (
        <Fragment key={f.id}>
          {f.group && <h3 className="group-title">{utilityTitle && f.id === 'electric' ? utilityTitle : f.group}</h3>}
          <FieldInput field={f} value={raw[f.id] ?? ''} error={raw[f.id] ? validateField(f, raw[f.id]) : null} onChange={(v) => onChange(f.id, v)} />
        </Fragment>
      ))}
    </>
  );
}
