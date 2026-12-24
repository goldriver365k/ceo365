import { Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { toggleFavorite, useFavorites } from '../lib/storage';
import { categories, type CalcMeta } from '../data/catalog';
import { toneOf } from '../lib/tone';

export default function CalcTitle({ meta }: { meta: CalcMeta }) {
  const on = useFavorites().includes(meta.slug);
  const cat = categories.find((c) => c.id === meta.category)!;
  return (
    <div className={toneOf(meta.category)}>
      <nav className="breadcrumb" aria-label="현재 위치"><Link to="/">홈</Link><span aria-hidden>›</span><Link to={`/category/${cat.id}`}>{cat.name}</Link></nav>
      <span className="badge">{cat.name}</span>
      <div className="title">
        <div><h1>{meta.name}</h1><p>{meta.description}</p></div>
        <button className={`icon-btn star ${on ? 'on' : ''}`} onClick={() => toggleFavorite(meta.slug)} aria-pressed={on} aria-label="즐겨찾기"><Star fill={on ? 'currentColor' : 'none'} /></button>
      </div>
    </div>
  );
}
