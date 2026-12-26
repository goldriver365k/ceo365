import { Link } from 'react-router-dom';
import { LAST_UPDATED, sources, type SourceKey } from '../data/standards';
import { openExternal } from '../platform';

export const ExternalLink = ({ url, children }: { url: string; children: React.ReactNode }) => (
  <a href={url} rel="noopener noreferrer" target="_blank" onClick={(e) => { e.preventDefault(); void openExternal(url); }}>{children}</a>
);

export default function Basis({ formula, basis, keys }: { formula: string[]; basis?: string[]; keys?: SourceKey[] }) {
  return (
    <>
    <p className="tap-link"><Link to="/glossary">용어설명 보기</Link></p>
    <details className="card">
      <summary>계산식과 적용 기준</summary>
      <ul>{formula.map((f) => <li key={f}>{f}</li>)}</ul>
      {basis && <ul>{basis.map((f) => <li key={f}>{f}</li>)}</ul>}
      {keys && (
        <>
          <p>공식 출처 (최종 업데이트 {LAST_UPDATED})</p>
          <ul className="tap-list">{keys.map((k) => <li key={k}><ExternalLink url={sources[k].url}>{sources[k].name}</ExternalLink> · 적용 {sources[k].effective}</li>)}</ul>
          <p className="tap-link"><Link to="/standards">적용 기준값 모두 보기</Link></p>
        </>
      )}
      <p className="muted">이 결과는 참고용 추정치이며 세무·노무·법률 자문을 대신하지 않습니다.</p>
    </details>
    </>
  );
}
