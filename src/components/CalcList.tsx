import { ChevronRight, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { calculators, categories } from '../data/catalog';
import { toneOf } from '../lib/tone';
import CategoryIcon from './Icon';
import { toggleFavorite, useFavorites } from '../lib/storage';

/** grouped: 분야 제목 아래에 놓일 때는 카드의 분야 이름을 생략한다 */
export default function CalcList({ slugs, grouped = false }: { slugs: string[]; grouped?: boolean }) {
  const favorites = useFavorites();
  return (
    <ul className="list">
      {slugs.map((slug) => {
        const c = calculators.find((x) => x.slug === slug);
        if (!c) return null;
        const on = favorites.includes(slug);
        const cat = categories.find((x) => x.id === c.category)!;
        return (
          <li key={slug} className={toneOf(c.category)}>
            <Link to={`/calculators/${slug}`}>
              <span className="ico"><CategoryIcon name={cat.icon} /></span>
              <span className="body">{!grouped && <em>{cat.name}</em>}<strong>{c.name}</strong><small>{c.description}</small></span>
              <ChevronRight className="go" aria-hidden />
            </Link>
            <button className={`icon-btn star ${on ? 'on' : ''}`} onClick={() => toggleFavorite(slug)} aria-pressed={on} aria-label={`${c.name} 즐겨찾기`}><Star fill={on ? 'currentColor' : 'none'} /></button>
          </li>
        );
      })}
    </ul>
  );
}
