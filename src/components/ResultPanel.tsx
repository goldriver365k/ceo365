import { Copy, Share2 } from 'lucide-react';
import { useState } from 'react';
import { formatValue } from '../calc/format';
import type { Output, Result } from '../calc/types';
import { APP_NAME, copyText, shareText } from '../platform';
import type { PdfBlock, PdfDoc } from '../lib/pdf';
import PdfButton from './PdfButton';

const text = (x: Result) => formatValue(x.value, x.format, x.unit);
const tone = (x: Result) => x.tone ?? (x.signed && typeof x.value === 'number' ? (x.value < 0 ? 'loss' : x.value > 0 ? 'gain' : '') : '');

export const summarize = (o: Output) => {
  const m = o.results.find((x) => x.main) ?? o.results[0];
  return `${m.label} ${text(m)}`;
};

/** 화면의 결과를 그대로 PDF 문서로 옮긴다 */
const pdfOf = (title: string, output: Output, extra: PdfBlock[]): PdfDoc => {
  const main = output.results.find((x) => x.main) ?? output.results[0];
  const rest = output.results.filter((x) => x !== main);
  const groups = [...new Set(rest.map((x) => x.detail ?? x.section ?? ''))];
  return {
    title,
    main: { label: main.label, value: text(main) },
    blocks: [
      ...groups.map((heading) => {
        const list = rest.filter((x) => (x.detail ?? x.section ?? '') === heading);
        return { heading: heading || undefined, rows: list.map((x) => [x.label, text(x)]), strong: list.flatMap((x, i) => (x.strong ? [i] : [])) };
      }),
      ...extra,
      ...(output.insights.length ? [{ heading: '안내', notes: output.insights.map((t) => `- ${t.replace(/^⚠ /, '주의: ')}`) }] : []),
    ],
  };
};

export default function ResultPanel({ title, output, extra = [] }: { title: string; output: Output; extra?: PdfBlock[] }) {
  const [notice, setNotice] = useState('');
  const full = () => `[${APP_NAME}] ${title}\n` + output.results.map((x) => `${x.label}: ${text(x)}`).join('\n');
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
      {output.insights.length > 0 && <ul className="insights">{output.insights.map((t) => <li key={t}>{t}</li>)}</ul>}
      <PdfButton doc={() => pdfOf(title, output, extra)} />
      <div className="actions">
        <button className="btn ghost" onClick={async () => flash((await copyText(full())) ? '결과를 복사했습니다.' : '복사하지 못했습니다.')}><Copy size={18} />결과 복사</button>
        <button className="btn ghost" onClick={async () => { const s = await shareText(full()); if (s !== 'shared') flash(s === 'copied' ? '결과를 복사했습니다.' : '공유하지 못했습니다.'); }}><Share2 size={18} />공유</button>
      </div>
      <p className="notice" role="status">{notice}</p>
    </section>
  );
}
