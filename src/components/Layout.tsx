import { Calculator, ChevronLeft, Clock, Home, Settings, Star } from 'lucide-react';
import { useEffect } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { isToss } from '../platform';
import { applyMeta } from '../lib/meta';

export default function Layout() {
  const { pathname, key } = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    window.scrollTo(0, 0);
    applyMeta(pathname);
  }, [pathname]);
  return (
    <>
      <header className="header">
        <div className="wrap">
          {/* 토스에서는 공통 내비게이션 바의 뒤로가기를 사용한다 */}
          {!isToss && pathname !== '/' && (
            <button className="icon-btn" onClick={() => (key === 'default' ? navigate('/') : navigate(-1))} aria-label="뒤로가기"><ChevronLeft /></button>
          )}
          <Link to="/" className="brand"><span className="logo">CEO<b>365</b></span><span className="brand-name">사장님365</span></Link>
          <Link to="/settings" className="icon-btn" aria-label="설정"><Settings /></Link>
        </div>
      </header>
      <main className="wrap"><Outlet /></main>
      <nav className="tabbar" aria-label="하단 메뉴">
        <div className="wrap">
          <NavLink to="/" end><Home />홈</NavLink>
          <NavLink to="/calculators" end><Calculator />전체 계산기</NavLink>
          <NavLink to="/favorites"><Star />즐겨찾기</NavLink>
          <NavLink to="/history"><Clock />계산기록</NavLink>
        </div>
      </nav>
    </>
  );
}
