import { useState } from 'react';
import { Link } from 'react-router-dom';
import { calculators } from '../data/catalog';
import { ExternalLink } from '../components/Basis';
import { glossary, taxSources } from '../data/glossary';

// 가나다 순. 숫자로 시작하는 말은 뒤에 둔다
const digit = (s: string) => Number(/^\d/.test(s));
const sorted = [...glossary].sort((a, b) => digit(a.t) - digit(b.t) || a.t.localeCompare(b.t, 'ko'));
const norm = (s: string) => s.toLowerCase().replace(/\s/g, '');

export default function Glossary() {
  const [q, setQ] = useState('');
  const key = norm(q);
  const found = sorted.filter(({ t, d, a = '' }) => !key || [t, d, a].some((s) => norm(s).includes(key)));
  return (
    <>
      <h1>용어설명</h1>
      <div className="field">
        <label htmlFor="term-search">용어 찾기</label>
        <input id="term-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="객단가, 고정비, 부가세…" />
        <small role="status">{found.length}개 용어 · 용어를 누르면 설명이 나옵니다.</small>
      </div>
      {found.length === 0 ? <p className="card empty">"{q}"에 해당하는 용어가 없습니다.</p> : (
        <div className="card glossary">
          {found.map(({ t, d, m, e, c, l }) => {
            const calc = calculators.find((x) => x.slug === c);
            return (
              <details key={t} open={key ? true : undefined}>
                <summary>{t}</summary>
                <p><b>{d}</b></p>
                <p>{m}</p>
                {e && <p className="term-example"><span>계산·예시</span>{e}</p>}
                {l && (
                  <div className="term-basis">
                    <p>근거: {l}</p>
                    <ul className="tap-list">{taxSources.links.map(([name, url]) => <li key={url}><ExternalLink url={url}>{name}</ExternalLink></li>)}</ul>
                    <p>확인일 {taxSources.checked}. 세법은 바뀔 수 있으니 신고 전에 다시 확인하세요.</p>
                  </div>
                )}
                {calc && <p className="tap-link"><Link to={`/calculators/${calc.slug}`}>{calc.name} 바로가기 →</Link></p>}
              </details>
            );
          })}
        </div>
      )}
    </>
  );
}
