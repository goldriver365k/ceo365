import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { formatValue } from '../calc/format';
import { calcMenu, newDraft, newId } from '../calc/recipe';
import { SelectField, TextField } from '../components/LineEditor';
import PdfButton from '../components/PdfButton';
import { duplicateMenu, removeMenu, useMaterials, useMenus, usePreps } from '../lib/recipeStore';

const money = (v: number | null) => (v === null ? '-' : formatValue(v));
const rate = (v: number | null) => (v === null ? '-' : `${v.toFixed(1)}%`);

/** 저장한 메뉴: 최신 단가로 다시 계산해 비교한다 */
export default function Menus() {
  const menus = useMenus();
  const materials = useMaterials();
  const preps = usePreps();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [store, setStore] = useState('');
  const [category, setCategory] = useState('');
  const [sort, setSort] = useState('recent');
  const options = (values: string[]) => [{ value: '', label: '전체' }, ...[...new Set(values.filter(Boolean))].map((v) => ({ value: v, label: v }))];
  const rows = menus
    .map((m) => ({ m, d: { ...newDraft(), ...m.draft } }))
    .map((x) => ({ ...x, r: calcMenu(x.d, materials, preps) }))
    .filter(({ d }) => d.menuName.includes(q.trim()) && (!store || d.store === store) && (!category || d.category === category));
  if (sort === 'price') rows.sort((a, b) => (b.r.price ?? 0) - (a.r.price ?? 0));
  if (sort === 'rate') rows.sort((a, b) => (b.r.rate ?? -1) - (a.r.rate ?? -1));
  if (sort === 'contribution') rows.sort((a, b) => (b.r.contribution ?? -Infinity) - (a.r.contribution ?? -Infinity));
  return (
    <>
      <h1>저장한 메뉴 <span className="count">{menus.length}개</span></h1>
      <nav className="subnav"><Link to="/calculators/food-cost">원가 계산기</Link><Link to="/ingredients">식재료 단가·소스 관리</Link></nav>
      {menus.length === 0 ? <p className="card empty">저장한 메뉴가 없습니다. 원가 계산기에서 ‘메뉴 저장’을 눌러 주세요.</p> : (
        <div className="card">
          <TextField id="menu-search" label="메뉴 검색" value={q} onChange={setQ} />
          <div className="two">
            <SelectField id="f-store" label="매장별" value={store} options={options(menus.map((m) => m.draft.store))} onChange={setStore} />
            <SelectField id="f-category" label="카테고리별" value={category} options={options(menus.map((m) => m.draft.category))} onChange={setCategory} />
          </div>
          <SelectField id="f-sort" label="비교 정렬" value={sort} options={[{ value: 'recent', label: '최근 저장순' }, { value: 'price', label: '판매가격 높은순' }, { value: 'rate', label: '원가율 높은순' }, { value: 'contribution', label: '공헌이익 큰순' }]} onChange={setSort} />
        </div>
      )}
      {rows.length > 0 && (
        <PdfButton doc={() => ({
          title: '저장한 메뉴 원가 비교',
          blocks: [{ head: ['메뉴', '판매가격', '원가', '원가율', '공헌이익'], rows: rows.map(({ d, r }) => [d.menuName, money(r.price), money(r.ok ? r.food : null), rate(r.rate), money(r.ok ? r.contribution : null)]), notes: ['저장한 메뉴를 현재 식재료 단가로 다시 계산한 값입니다.'] }],
        })} />
      )}
      {rows.map(({ m, d, r }) => (
        <article className="card menu-card" key={m.id} aria-label={d.menuName}>
          <h2>{d.menuName}</h2>
          <small>{[d.store, d.category].filter(Boolean).join(' · ')}</small>
          <dl>
            <div><dt>판매가격</dt><dd>{money(r.price)}</dd></div>
            <div><dt>원가율</dt><dd className={r.status === 'bad' ? 'loss' : r.status === 'warn' ? 'warn' : 'gain'}>{rate(r.rate)}</dd></div>
            <div><dt>공헌이익</dt><dd>{money(r.ok ? r.contribution : null)}</dd></div>
          </dl>
          {!r.ok && <p className="error">입력값 확인이 필요합니다. {r.errors[0]}</p>}
          {m.snapshots.length > 0 && (
            <details className="more-fields">
              <summary>저장 이력 (당시 단가 기준)</summary>
              <ul>{m.snapshots.map((s) => <li key={s.at}>{new Date(s.at).toLocaleString('ko-KR')} · 원가 {money(s.food)} · 원가율 {rate(s.rate)}<br /><small>{s.lines.map((l) => `${l.name} ${money(l.cost)}`).join(', ')}</small></li>)}</ul>
            </details>
          )}
          <div className="line-tools">
            <button type="button" className="btn" onClick={() => navigate('/calculators/food-cost', { state: { menu: m.id } })}>불러오기</button>
            <button type="button" className="btn ghost" onClick={() => duplicateMenu(m.id, newId())}>복제</button>
            <button type="button" className="btn ghost" onClick={() => { if (confirm(`'${d.menuName}' 메뉴를 삭제할까요?`)) removeMenu(m.id); }}>삭제</button>
          </div>
        </article>
      ))}
    </>
  );
}
