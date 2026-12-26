import { describe, expect, it } from 'vitest';
import { buildPdf } from '../src/lib/pdf';

describe('PDF 만들기', () => {
  it('페이지 수와 위치표가 맞다', () => {
    const page = { jpeg: new Uint8Array([255, 216, 255, 217]), width: 10, height: 10 };
    const text = new TextDecoder('latin1').decode(buildPdf([page, page]));
    expect(text.startsWith('%PDF-1.4')).toBe(true);
    expect(text).toContain('/Count 2');
    const xref = Number(text.match(/startxref\n(\d+)/)![1]);
    expect(text.slice(xref, xref + 4)).toBe('xref');
    const offsets = [...text.slice(xref).matchAll(/(\d{10}) 00000 n/g)].map((m) => Number(m[1]));
    offsets.forEach((o, i) => expect(text.slice(o).startsWith(`${i + 1} 0 obj`)).toBe(true));
  });
});
