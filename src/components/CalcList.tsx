import { ChevronRight, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { calculators } from '../data/catalog';
import { toggleFavorite, useFavorites } from '../lib/storage';

export default function CalcList({ slugs }: { slugs: string[] }) {
  const favorites = useFavorites();
  return (
    <ul className="list">
      {slugs.map((slug) => {
        const c = calculators.find((x) => x.slug === slug);
        if (!c) return null;
        const on = favorites.includes(slug);
        return (
          <li key={slug}>
            <Link to={`/calculators/${slug}`}><span><strong>{c.name}</strong><small>{c.description}</small></span><ChevronRight aria-hidden /></Link>
            <button className={`icon-btn star ${on ? 'on' : ''}`} onClick={() => toggleFavorite(slug)} aria-pressed={on} aria-label={`${c.name} 즐겨찾기`}><Star fill={on ? 'currentColor' : 'none'} /></button>
          </li>
        );
      })}
    </ul>
  );
}
