import { Link } from 'react-router-dom';
import { calculators, categories, type CalcMeta } from '../data/catalog';
import CategoryIcon from './Icon';

const siblings = (meta: CalcMeta) => calculators.filter((c) => c.category === meta.category);

const Items = ({ meta }: { meta: CalcMeta }) => (
  <ul>
    {siblings(meta).map((c) => <li key={c.slug}><Link to={`/calculators/${c.slug}`} aria-current={c.slug === meta.slug ? 'page' : undefined}>{c.name}</Link></li>)}
  </ul>
);

/** PC: 왼쪽 목록 */
export function Sidebar({ meta }: { meta: CalcMeta }) {
  const cat = categories.find((c) => c.id === meta.category)!;
  return (
    <aside className="sidebar" aria-label={`${cat.name} 계산기`}>
      <p className="with-icon"><CategoryIcon name={cat.icon} size={20} />{cat.name}</p>
      <Items meta={meta} />
      <p className="other">다른 분야</p>
      <ul>{categories.filter((c) => c.id !== cat.id).map((c) => <li key={c.id}><Link to={`/category/${c.id}`}>{c.name}</Link></li>)}</ul>
    </aside>
  );
}

/** 모바일: 접이식 선택 메뉴 */
export function Switcher({ meta }: { meta: CalcMeta }) {
  const cat = categories.find((c) => c.id === meta.category)!;
  return (
    <details className="switcher">
      <summary>{cat.name} 계산기 {siblings(meta).length}종 · 다른 계산기 선택</summary>
      <Items meta={meta} />
    </details>
  );
}

export function Related({ meta }: { meta: CalcMeta }) {
  const list = siblings(meta);
  const at = list.findIndex((c) => c.slug === meta.slug);
  const next = [1, 2, 3].map((i) => list[(at + i) % list.length]);
  return (
    <section>
      <h2>관련 계산기</h2>
      <div className="related">
        {next.map((c) => <Link key={c.slug} to={`/calculators/${c.slug}`}><em>{categories.find((x) => x.id === c.category)!.name}</em><strong>{c.name}</strong><small>{c.description}</small></Link>)}
      </div>
    </section>
  );
}
