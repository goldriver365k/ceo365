import { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatValue } from '../calc/format';
import { emptySpec, isBlankLine, newId, newLine, prepInfo, specErrors, unitTable, type Material, type Prep, type Unit } from '../calc/recipe';
import LineList, { NumberField, SelectField, SpecFields, TextField } from '../components/LineEditor';
import { removeMaterial, removePrep, saveMaterial, savePrep, useMaterials, usePreps } from '../lib/recipeStore';

const blankMaterial = (): Material => ({ ...emptySpec(), id: newId(), category: '', supplier: '', changedAt: 0, history: [] });
const blankPrep = (): Prep => ({ id: newId(), name: '', lines: [newLine()], outQty: '', outUnit: 'L', changedAt: 0 });
const date = (at: number) => new Date(at).toLocaleDateString('ko-KR');
const failed = '기기 저장 공간을 사용할 수 없어 저장하지 못했습니다.';

/** 식재료 단가표와 직접 만드는 소스·육수·양념장 */
export default function Ingredients() {
  const materials = useMaterials();
  const preps = usePreps();
  const [material, setMaterial] = useState<Material | null>(null);
  const [prep, setPrep] = useState<Prep | null>(null);
  const [q, setQ] = useState('');
  const [notice, setNotice] = useState('');

  const submitMaterial = () => {
    if (!material) return;
    const error = !material.name.trim() ? '식재료 이름을 입력해 주세요.' : specErrors(material);
    if (error) return setNotice(error);
    const ok = saveMaterial(material);
    setNotice(ok ? '저장했습니다. 이 식재료를 쓰는 메뉴의 원가에 바로 반영됩니다.' : failed);
    if (ok) setMaterial(null);
  };
  const info = prep && prepInfo(prep, materials);
  const submitPrep = () => {
    if (!prep) return;
    if (!prep.name.trim()) return setNotice('제조품 이름을 입력해 주세요.');
    if (info?.unitCost == null) return setNotice('투입 식재료와 완성량을 확인해 주세요.');
    const ok = savePrep({ ...prep, lines: prep.lines.filter((l) => !isBlankLine(l)) });
    setNotice(ok ? '저장했습니다. 메뉴의 ‘등록한 식재료 불러오기’에서 고를 수 있습니다.' : failed);
    if (ok) setPrep(null);
  };
  const perUnit = (p: Prep) => {
    const i = prepInfo(p, materials);
    const volume = i.dim === 'volume';
    return i.unitCost === null ? '원가 확인 필요' : `총 ${formatValue(i.total!)} · 100${volume ? 'ml' : 'g'}당 ${formatValue(i.unitCost * 100)}`;
  };

  return (
    <>
      <h1>식재료 단가·소스 관리</h1>
      <nav className="subnav"><Link to="/calculators/food-cost">원가 계산기</Link><Link to="/menus">저장한 메뉴</Link></nav>
      <p className="notice" role="status">{notice}</p>

      <h2>식재료 단가표 <span className="count">{materials.length}개</span></h2>
      {material ? (
        <div className="card calc-form">
          <TextField id="m-name" label="식재료 이름" value={material.name} onChange={(v) => setMaterial({ ...material, name: v })} />
          <div className="two">
            <TextField id="m-category" label="분류" value={material.category} placeholder="예: 육류" onChange={(v) => setMaterial({ ...material, category: v })} />
            <TextField id="m-supplier" label="공급업체" value={material.supplier} onChange={(v) => setMaterial({ ...material, supplier: v })} />
          </div>
          <SpecFields id="material" spec={material} onChange={(p) => setMaterial({ ...material, ...p })} />
          <NumberField id="m-cook" label="조리 수율" unit="%" value={material.cook} opts={{ positive: true, max: 1000 }} onChange={(v) => setMaterial({ ...material, cook: v })} />
          <NumberField id="m-density" label="밀도 (선택)" unit="g/ml" value={material.density} opts={{ positive: true }} onChange={(v) => setMaterial({ ...material, density: v })} />
          <div className="line-tools">
            <button type="button" className="btn" onClick={submitMaterial}>식재료 저장</button>
            <button type="button" className="btn ghost" onClick={() => setMaterial(null)}>취소</button>
          </div>
        </div>
      ) : <button type="button" className="btn wide" onClick={() => { setMaterial(blankMaterial()); setNotice(''); }}>+ 식재료 등록</button>}
      {materials.length > 5 && <TextField id="m-search" label="식재료 검색" value={q} onChange={setQ} />}
      {materials.filter((m) => `${m.name} ${m.category} ${m.supplier}`.includes(q.trim())).map((m) => (
        <article className="card menu-card" key={m.id} aria-label={m.name}>
          <strong>{m.name}</strong> <small>{[m.category, m.supplier].filter(Boolean).join(' · ')}</small>
          <div>{formatValue(Number(m.price.replace(/,/g, '')))} / {m.buyQty}{unitTable[m.buyUnit].label} · 가격 변경일 {date(m.changedAt)}</div>
          {m.history.length > 0 && (
            <details className="more-fields"><summary>가격 변경 이력 {m.history.length}건</summary>
              <ul>{m.history.map((h, i) => <li key={i}>{date(h.at)}부터 {formatValue(Number(h.price.replace(/,/g, '')))} / {h.buyQty}{unitTable[h.buyUnit].label}</li>)}</ul>
            </details>
          )}
          <div className="line-tools">
            <button type="button" className="btn ghost" onClick={() => { setMaterial(m); setNotice(''); window.scrollTo(0, 0); }}>수정</button>
            <button type="button" className="btn ghost" onClick={() => { if (confirm(`'${m.name}'을(를) 삭제할까요? 사용 중인 메뉴에는 마지막 단가가 남습니다.`)) removeMaterial(m.id); }}>삭제</button>
          </div>
        </article>
      ))}

      <h2>소스·육수·양념장 <span className="count">{preps.length}개</span></h2>
      {prep ? (
        <div className="calc-form">
          <div className="card"><TextField id="p-name" label="제조품 이름" value={prep.name} placeholder="예: 짬뽕 육수" onChange={(v) => setPrep({ ...prep, name: v })} /></div>
          <LineList key={prep.id} lines={prep.lines} onChange={(lines) => setPrep((p) => p && { ...p, lines })} materials={materials} preps={preps} allowPrep={false} addLabel="투입 식재료 추가" />
          <div className="card">
            <div className="two">
              <NumberField id="p-out" label="제조 완료량" unit={unitTable[prep.outUnit].label} value={prep.outQty} opts={{ positive: true }} onChange={(v) => setPrep({ ...prep, outQty: v })} />
              <SelectField id="p-unit" label="완료량 단위" value={prep.outUnit} options={(['g', 'kg', 'ml', 'L'] as Unit[]).map((u) => ({ value: u, label: u }))} onChange={(v) => setPrep({ ...prep, outUnit: v as Unit })} />
            </div>
            <p className="row-cost">총 제조원가 <strong>{info?.total == null ? '-' : formatValue(info.total)}</strong></p>
            <div className="line-tools">
              <button type="button" className="btn" onClick={submitPrep}>제조품 저장</button>
              <button type="button" className="btn ghost" onClick={() => setPrep(null)}>취소</button>
            </div>
          </div>
        </div>
      ) : <button type="button" className="btn wide" onClick={() => { setPrep(blankPrep()); setNotice(''); }}>+ 소스·육수 등록</button>}
      {preps.map((p) => (
        <article className="card menu-card" key={p.id} aria-label={p.name}>
          <strong>{p.name}</strong> <small>완성 {p.outQty}{unitTable[p.outUnit].label}</small>
          <div>{perUnit(p)}</div>
          <div className="line-tools">
            <button type="button" className="btn ghost" onClick={() => { setPrep(p); setNotice(''); }}>수정</button>
            <button type="button" className="btn ghost" onClick={() => { if (confirm(`'${p.name}'을(를) 삭제할까요? 사용 중인 메뉴에는 마지막 원가가 남습니다.`)) removePrep(p.id); }}>삭제</button>
          </div>
        </article>
      ))}
    </>
  );
}
