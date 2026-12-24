import { Star } from 'lucide-react';
import { toggleFavorite, useFavorites } from '../lib/storage';
import type { CalcMeta } from '../data/catalog';

export default function CalcTitle({ meta }: { meta: CalcMeta }) {
  const on = useFavorites().includes(meta.slug);
  return (
    <div className="title">
      <div><h1>{meta.name}</h1><p>{meta.description}</p></div>
      <button className={`icon-btn star ${on ? 'on' : ''}`} onClick={() => toggleFavorite(meta.slug)} aria-pressed={on} aria-label="즐겨찾기"><Star fill={on ? 'currentColor' : 'none'} /></button>
    </div>
  );
}
