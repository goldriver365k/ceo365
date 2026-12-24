import { useState } from 'react';
import { calculators, categories } from '../data/catalog';
import { toneOf } from '../lib/tone';
import CalcList from './CalcList';

const groups = categories.filter((c) => c.id !== 'support');
const PREVIEW = 2;

export default function HomeCatalog() {
  const [filter, setFilter] = useState('all');
  return (
    <section>
      <h2>전체 계산기 <span className="count">{calculators.length}종</span></h2>
      <div className="chips" role="group" aria-label="분야 선택">
        {[{ id: 'all', name: '전체' }, ...groups].map((c) => (
          <button key={c.id} type="button" className={c.id === 'all' ? '' : toneOf(c.id)} aria-pressed={filter === c.id} onClick={() => setFilter(c.id)}>{c.name}</button>
        ))}
      </div>
      {groups.filter((c) => filter === 'all' || filter === c.id).map((c) => {
        const slugs = calculators.filter((x) => x.category === c.id).map((x) => x.slug);
        const shown = filter === 'all' ? slugs.slice(0, PREVIEW) : slugs;
        return (
          <div className="group" key={c.id}>
            <CalcList slugs={shown} />
            {shown.length < slugs.length && (
              <button type="button" className={`more ${toneOf(c.id)}`} onClick={() => setFilter(c.id)}>{c.name} {slugs.length - shown.length}개 더 보기</button>
            )}
          </div>
        );
      })}
    </section>
  );
}
