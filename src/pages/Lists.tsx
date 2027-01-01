import { ChevronRight, Search, Trash2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import CalcList from '../components/CalcList';
import CategoryIcon from '../components/Icon';
import { calculators, categories, popularSlugs, supportPages } from '../data/catalog';
import { search } from '../lib/search';
import { toneOf } from '../lib/tone';
import { clearHistory, removeHistory, useFavorites, useHistory } from '../lib/storage';
import NotFound from './NotFound';

const SupportList = () => (
  <ul className="list">
    {supportPages.map((s) => (
      <li key={s.slug} className={toneOf('support')}>
        <Link to={`/support/${s.slug}`}>
          <span className="ico"><CategoryIcon name="landmark" /></span>
          <span className="body"><strong>{s.name}</strong><small>{s.description}</small></span>
          <ChevronRight className="go" aria-hidden />
        </Link>
      </li>
    ))}
  </ul>
);
const inCategory = (id: string) => calculators.filter((c) => c.category === id).map((c) => c.slug);

/** 모바일 분야 띠에 쓰는 짧은 이름 */
const chipName: Record<string, string> = { cost: '원가', labor: '급여', profit: '손익', delivery: '배달', tax: '세금', startup: '창업', finance: '자금', operation: '운영', food: '외식', support: '지원' };
const QUICK = ['직원 월급', '배달 수익', '부가세', '카드 수수료', '본전'];

function Results({ q }: { q: string }) {
  const found = search(q);
  const calcs = found.filter((i) => i.kind === 'calc').map((i) => i.slug);
  const support = found.filter((i) => i.kind === 'support');
  return (
    <section aria-label="검색 결과">
      <p className="result-count" role="status" aria-live="polite">{found.length ? <>‘{q.trim()}’ 검색 결과 <b>{found.length}개</b></> : <>‘{q.trim()}’에 맞는 계산기가 없습니다.</>}</p>
      {calcs.length > 0 && <CalcList slugs={calcs} />}
      {support.length > 0 && (
        <ul className="list" style={{ marginTop: 10 }}>
          {support.map((s) => (
            <li key={s.path} className={toneOf('support')}>
              <Link to={s.path}><span className="ico"><CategoryIcon name="landmark" /></span><span className="body"><em>{s.category}</em><strong>{s.name}</strong><small>{s.description}</small></span><ChevronRight className="go" aria-hidden /></Link>
            </li>
          ))}
        </ul>
      )}
      {found.length === 0 && (
        <>
          <h2>이런 계산기는 어떠세요?</h2>
          <CalcList slugs={popularSlugs} />
        </>
      )}
    </section>
  );
}

export function AllCalculators() {
  const [q, setQ] = useState('');
  const [active, setActive] = useState(categories[0].id);
  const input = useRef<HTMLInputElement>(null);
  // 홈의 '계산기 찾기'에서 오면 검색창에 바로 입력할 수 있게
  const focusSearch = (useLocation().state as { focus?: string } | null)?.focus === 'search';
  useEffect(() => { if (focusSearch) input.current?.focus(); }, [focusSearch]);
  const favorites = useFavorites();
  const history = useHistory();
  const mine = [...new Set([...[...history].sort((a, b) => b.at - a.at).map((h) => h.slug), ...favorites])]
    .filter((s) => calculators.some((c) => c.slug === s)).slice(0, 4);
  const searching = q.trim() !== '';

  // 스크롤 위치에 맞춰 분야 띠의 현재 분야 표시
  useEffect(() => {
    if (searching) return;
    const els = categories.map((c) => document.getElementById(`cat-${c.id}`)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver((entries) => {
      const top = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (top) setActive(top.target.id.slice(4));
    }, { rootMargin: '-140px 0px -60% 0px' });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [searching]);

  const jump = (id: string) => {
    setActive(id);
    document.getElementById(`cat-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    document.querySelector(`.cat-strip [data-id="${id}"]`)?.scrollIntoView({ inline: 'center', block: 'nearest' });
  };

  return (
    <div className="catalog">
      <h1>전체 계산기 <span className="count">{calculators.length}종</span></h1>
      <div className="search">
        <div className="search-input">
          <Search aria-hidden />
          <input ref={input} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="원가, 월급, 배달, 본전…" aria-label="계산기 검색" enterKeyHint="search" />
          {searching && <button type="button" className="icon-btn" onClick={() => { setQ(''); input.current?.focus(); }} aria-label="검색어 지우기"><X /></button>}
        </div>
        {!searching && (
          <div className="quick" role="group" aria-label="자주 찾는 검색어">
            {QUICK.map((w) => <button key={w} type="button" onClick={() => setQ(w)}>{w}</button>)}
          </div>
        )}
      </div>
      {searching ? <Results q={q} /> : (
        <>
          {mine.length > 0 && (
            <section>
              <h2>최근·즐겨찾기</h2>
              <CalcList slugs={mine} compact />
            </section>
          )}
          <nav className="cat-strip" aria-label="분야로 이동">
            {categories.map((c) => (
              <button key={c.id} type="button" data-id={c.id} className={toneOf(c.id)} aria-current={active === c.id ? 'true' : undefined} onClick={() => jump(c.id)}>
                <span className="long">{c.name}</span><span className="short" aria-hidden>{chipName[c.id]}</span>
              </button>
            ))}
          </nav>
          {categories.map((c) => (
            <section key={c.id} id={`cat-${c.id}`} className="cat-section">
              <h2 className={`with-icon ${toneOf(c.id)}`}><CategoryIcon name={c.icon} />{c.name}</h2>
              {c.id === 'support' ? <SupportList /> : <CalcList slugs={inCategory(c.id)} compact />}
            </section>
          ))}
        </>
      )}
    </div>
  );
}

export function CategoryPage() {
  const { id } = useParams();
  const cat = categories.find((c) => c.id === id);
  if (!cat) return <NotFound />;
  return (
    <>
      <h1 className={`with-icon ${toneOf(cat.id)}`}><CategoryIcon name={cat.icon} />{cat.name}</h1>
      {cat.id === 'support' ? <SupportList /> : <CalcList slugs={inCategory(cat.id)} />}
    </>
  );
}

export function Favorites() {
  const favorites = useFavorites();
  return (
    <>
      <h1>즐겨찾기</h1>
      {favorites.length ? <CalcList slugs={favorites} /> : <p className="empty card">계산기의 ☆ 버튼을 누르면 여기에 모입니다.</p>}
    </>
  );
}

export function HistoryPage() {
  const history = useHistory();
  return (
    <>
      <h1>계산기록</h1>
      <p className="muted">이 기기에만 저장되며 최근 100건까지 보관합니다.</p>
      {history.length === 0 ? <p className="empty card">아직 저장된 기록이 없습니다. 계산기에서 [계산하기]를 누르면 저장됩니다.</p> : (
        <>
          <ul className="list">
            {history.map((h) => {
              const name = calculators.find((c) => c.slug === h.slug)?.name ?? h.slug;
              return (
                <li key={h.id}>
                  <Link to={`/calculators/${h.slug}`} state={{ record: h.id }}><span><strong>{name}</strong><small>{h.summary} · {new Date(h.at).toLocaleString('ko-KR')}</small></span></Link>
                  <button className="icon-btn" onClick={() => removeHistory(h.id)} aria-label={`${name} 기록 삭제`}><Trash2 /></button>
                </li>
              );
            })}
          </ul>
          <button className="btn ghost wide" onClick={() => confirm('계산기록을 모두 삭제할까요?') && clearHistory()}>전체 삭제</button>
        </>
      )}
    </>
  );
}
