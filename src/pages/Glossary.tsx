import { useState } from 'react';
import { glossary } from '../data/glossary';

// 가나다 순. 숫자로 시작하는 말은 뒤에 둔다
const digit = (s: string) => Number(/^\d/.test(s));
const sorted = [...glossary].sort(([a], [b]) => digit(a) - digit(b) || a.localeCompare(b, 'ko'));
const norm = (s: string) => s.toLowerCase().replace(/\s/g, '');

export default function Glossary() {
  const [q, setQ] = useState('');
  const key = norm(q);
  const found = sorted.filter(([term, desc, alias = '']) => !key || [term, desc, alias].some((s) => norm(s).includes(key)));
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
          {found.map(([term, desc]) => (
            // 찾는 중에는 설명을 펼쳐 보여 준다
            <details key={term} open={key ? true : undefined}><summary>{term}</summary><p>{desc}</p></details>
          ))}
        </div>
      )}
    </>
  );
}
