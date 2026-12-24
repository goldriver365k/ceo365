import { ChevronRight, Trash2 } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import CalcList from '../components/CalcList';
import CategoryIcon from '../components/Icon';
import { calculators, categories, supportPages } from '../data/catalog';
import { clearHistory, removeHistory, useFavorites, useHistory } from '../lib/storage';
import { SearchBox } from './Home';
import NotFound from './NotFound';

const SupportList = () => (
  <ul className="list">
    {supportPages.map((s) => <li key={s.slug}><Link to={`/support/${s.slug}`}><span><strong>{s.name}</strong><small>{s.description}</small></span><ChevronRight aria-hidden /></Link></li>)}
  </ul>
);
const inCategory = (id: string) => calculators.filter((c) => c.category === id).map((c) => c.slug);

export function AllCalculators() {
  return (
    <>
      <h1>전체 계산기</h1>
      <SearchBox />
      {categories.map((c) => (
        <section key={c.id}>
          <h2 className="with-icon"><CategoryIcon name={c.icon} />{c.name}</h2>
          {c.id === 'support' ? <SupportList /> : <CalcList slugs={inCategory(c.id)} />}
        </section>
      ))}
    </>
  );
}

export function CategoryPage() {
  const { id } = useParams();
  const cat = categories.find((c) => c.id === id);
  if (!cat) return <NotFound />;
  return (
    <>
      <h1 className="with-icon"><CategoryIcon name={cat.icon} />{cat.name}</h1>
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
