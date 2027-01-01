import { APP_NAME } from '../platform';
import { Link } from 'react-router-dom';
import Faq from '../components/Faq';
import CategoryIcon from '../components/Icon';
import HomeStatement from '../components/HomeStatement';
import { calculators, categories, popularSlugs, supportPages } from '../data/catalog';
import { useHistory } from '../lib/storage';
import { toneOf } from '../lib/tone';

/** 카드에 쓰는 짧은 이름: 목록 이름에서 '계산기'만 뺀 것 (모든 화면에서 같은 이름) */
const shortName = (name: string) => name.replace(/ ?계산기$/, '');
const RECENT_MAX = 4;
/** 분야 카드 설명: 그 분야에 실제로 있는 화면 이름 두 개 */
const examplesOf = (id: string) => (id === 'support' ? supportPages.map((s) => s.name) : calculators.filter((c) => c.category === id).map((c) => shortName(c.name))).slice(0, 2).join(', ');

function Card({ slug }: { slug: string }) {
  const c = calculators.find((x) => x.slug === slug);
  if (!c) return null;
  const cat = categories.find((x) => x.id === c.category)!;
  return (
    <li className={toneOf(c.category)}>
      <Link to={`/calculators/${slug}`} className="top-card">
        <span className="ico"><CategoryIcon name={cat.icon} size={26} /></span>
        <span className="body"><em>{cat.name}</em><strong>{shortName(c.name)}</strong><small>{c.description}</small></span>
        <span className="pill" aria-hidden>계산하기</span>
      </Link>
    </li>
  );
}

export default function Home() {
  const history = useHistory();
  // 이 기기에서 최근 계산한 계산기 (같은 계산기는 한 번만)
  const recent = [...history].sort((a, b) => b.at - a.at).map((h) => h.slug)
    .filter((s, i, all) => all.indexOf(s) === i && calculators.some((c) => c.slug === s)).slice(0, RECENT_MAX);
  return (
    <>
      <div className="intro">
        <h1 className="sr-only">{APP_NAME}</h1>
        <HomeStatement />
        <p><Link to="/glossary" className="btn ghost wide glossary-link">용어설명 (가나다 순)</Link></p>
      </div>
      {recent.length > 0 && (
        <>
          <h2>최근 쓴 계산기</h2>
          <ul className="top-grid recent">{recent.map((s) => <Card key={s} slug={s} />)}</ul>
        </>
      )}
      <h2>자주 찾는 계산기</h2>
      <ul className="top-grid">{popularSlugs.map((s) => <Card key={s} slug={s} />)}</ul>
      <h2>전체 카테고리</h2>
      <div className="categories">
        {categories.map((c) => (
          <Link key={c.id} to={`/category/${c.id}`} className={`tile ${toneOf(c.id)}`}>
            <span className="ico"><CategoryIcon name={c.icon} size={26} /></span>
            <span className="tile-name">{c.name}</span>
            <small>{examplesOf(c.id)}</small>
          </Link>
        ))}
      </div>
      <Faq />
    </>
  );
}
