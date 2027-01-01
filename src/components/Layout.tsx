import { Calculator, ChevronLeft, Clock, Home, Settings, Star } from 'lucide-react';
import { useEffect } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { APP_NAME, isToss } from '../platform';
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
          {/* 하단 탭에서 바로 가는 화면(홈·전체 계산기·즐겨찾기·계산기록)에는 뒤로가기를 두지 않는다 */}
          {!isToss && !['/', '/calculators', '/favorites', '/history'].includes(pathname) && (
            <button className="icon-btn" onClick={() => (key === 'default' ? navigate('/') : navigate(-1))} aria-label="뒤로가기"><ChevronLeft /></button>
          )}
          {/* 토스는 내비게이션 바에 로고·이름이 있으므로 자체 로고를 다시 두지 않는다 */}
          {isToss ? <p className="toss-title">외식업 사장님을 위한 경영계산기</p> : <Link to="/" className="brand"><span className="brand-mark" aria-hidden /><span className="brand-text"><span>사장님 계산기 <small>CEO365</small></span><span className="brand-sub">외식업 사장님을 위한 경영계산기</span></span></Link>}
          <nav className="topnav" aria-label="주요 메뉴">
            <NavLink to="/" end>홈</NavLink>
            <NavLink to="/calculators" end>전체 계산기</NavLink>
            <NavLink to="/favorites">즐겨찾기</NavLink>
            <NavLink to="/history">계산기록</NavLink>
          </nav>
          <Link to="/settings" className="icon-btn" aria-label="설정"><Settings /></Link>
        </div>
      </header>
      <main className="wrap"><Outlet /></main>
      <footer className="footer">
        <div className="wrap">
          <p className="footer-brand">{APP_NAME} <span>CEO365</span></p>
          <p>외식업 사장님을 위한 경영계산기</p>
          <p>계산 결과는 참고용 추정치이며 세무·노무·법률 자문이나 증빙 자료가 아닙니다.</p>
          <p>입력한 값은 이 기기에만 저장되며 서버로 전송하지 않습니다.</p>
          <p className="footer-links"><Link to="/glossary">용어설명</Link><Link to="/standards">계산 기준·출처</Link></p>
        </div>
      </footer>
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
