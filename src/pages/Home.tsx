import { ArrowRight, Search } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import CategoryIcon from '../components/Icon';
import { calculators, categories, popularSlugs } from '../data/catalog';
import { search } from '../lib/search';

const short: Record<string, string> = { 'food-cost': '메뉴 원가', 'break-even': '손익분기점', 'labor-cost': '인건비', 'delivery-profit': '배달 마진', 'monthly-profit': '월 순이익', 'selling-price': '적정 판매가격' };

export function SearchBox() {
  const [q, setQ] = useState('');
  const found = search(q);
  return (
    <div className="search">
      <div className="search-input"><Search aria-hidden /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="원가, 월급, 배달, 본전…" aria-label="계산기 검색" /></div>
      {q.trim() && (
        <ul className="list">
          {found.length === 0 && <li className="empty">"{q}"에 해당하는 계산기가 없습니다.</li>}
          {found.map((i) => <li key={i.path}><Link to={i.path}><span><strong>{i.name}</strong><small>{i.category}</small></span><ArrowRight aria-hidden /></Link></li>)}
        </ul>
      )}
    </div>
  );
}

export default function Home() {
  return (
    <>
      <p className="slogan">사장님의 성공을 함께합니다.<small>계산부터 매장 경영까지</small></p>
      <SearchBox />
      <Link to="/calculators/monthly-profit" className="hero">
        <strong>우리 가게, 얼마나 남을까?</strong>
        <span>매장 손익 계산기 바로가기 <ArrowRight size={20} aria-hidden /></span>
      </Link>
      <h2>자주 찾는 계산기</h2>
      <div className="grid popular">
        {popularSlugs.map((s) => {
          const c = calculators.find((x) => x.slug === s)!;
          return <Link key={s} to={`/calculators/${s}`} className="tile"><CategoryIcon name={categories.find((x) => x.id === c.category)!.icon} /><span>{short[s] ?? c.name}</span></Link>;
        })}
      </div>
      <h2>전체 카테고리</h2>
      <div className="grid categories">
        {categories.map((c) => <Link key={c.id} to={`/category/${c.id}`} className="tile"><CategoryIcon name={c.icon} size={28} /><span>{c.name}</span></Link>)}
      </div>
    </>
  );
}
