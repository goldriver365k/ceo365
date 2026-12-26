import { Copy, Share2, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { formatValue } from '../calc/format';
import type { Output, Result } from '../calc/types';
import { copyText, shareText } from '../platform';

const text = (x: Result) => formatValue(x.value, x.format, x.unit);
const tone = (x: Result) => x.tone ?? (x.signed && typeof x.value === 'number' ? (x.value < 0 ? 'loss' : x.value > 0 ? 'gain' : '') : '');

export const summarize = (o: Output) => {
  const m = o.results.find((x) => x.main) ?? o.results[0];
  return `${m.label} ${text(m)}`;
};

export default function ResultPanel({ title, output }: { title: string; output: Output }) {
  const [notice, setNotice] = useState('');
  const full = () => `[사장님계산기] ${title}\n` + output.results.map((x) => `${x.label}: ${text(x)}`).join('\n');
  const flash = (m: string) => { setNotice(m); setTimeout(() => setNotice(''), 2500); };
  const [main, ...rest] = [...output.results].sort((a, b) => Number(!!b.main) - Number(!!a.main));
  return (
    <section className="card result" aria-label="계산 결과">
      <h2 className="step" tabIndex={-1}><b>2</b>계산 결과</h2>
      <p className="result-label">{main.label}</p>
      <p className={`result-main ${tone(main)}`}>{text(main)}</p>
      {[...new Set(rest.filter((x) => !x.detail).map((x) => x.section ?? ''))].map((section) => (
        <div key={section}>
          {section && <h3>{section}</h3>}
          <dl>
            {rest.filter((x) => !x.detail && (x.section ?? '') === section).map((x, i) => (
              <div key={x.label + i} className={x.strong ? 'strong' : undefined}><dt>{x.label}</dt><dd className={tone(x)}>{text(x)}</dd></div>
            ))}
          </dl>
        </div>
      ))}
      {[...new Set(rest.filter((x) => x.detail).map((x) => x.detail!))].map((d) => (
        <details key={d} className="result-detail">
          <summary>{d}</summary>
          <dl>{rest.filter((x) => x.detail === d).map((x, i) => <div key={x.label + i}><dt>{x.label}</dt><dd className={tone(x)}>{text(x)}</dd></div>)}</dl>
        </details>
      ))}
      {output.insights.length > 0 && <ul className="insights">{output.insights.map((t) => (t.startsWith('⚠ ')
        ? <li key={t} className="warn"><TriangleAlert size={16} role="img" aria-label="주의" />{t.slice(2)}</li>
        : <li key={t}>{t}</li>))}</ul>}
      <div className="actions">
        <button className="btn ghost" onClick={async () => flash((await copyText(full())) ? '결과를 복사했습니다.' : '복사하지 못했습니다.')}><Copy size={18} />결과 복사</button>
        <button className="btn ghost" onClick={async () => { const s = await shareText(full()); if (s !== 'shared') flash(s === 'copied' ? '결과를 복사했습니다.' : '공유하지 못했습니다.'); }}><Share2 size={18} />공유</button>
      </div>
      <p className="notice" role="status">{notice}</p>
    </section>
  );
}
