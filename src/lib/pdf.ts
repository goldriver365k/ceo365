// 결과를 PDF 파일로 만든다. 한글 글꼴을 파일에 넣지 않도록 화면 글꼴로 그린 그림을 A4 페이지에 담는다
import { APP_NAME, saveFile } from '../platform';

/** 표 한 덩어리. 첫 칸은 왼쪽, 나머지는 오른쪽 정렬 */
export interface PdfBlock { heading?: string; head?: string[]; rows?: string[][]; strong?: number[]; notes?: string[] }
export interface PdfDoc { title: string; main?: { label: string; value: string }; blocks: PdfBlock[] }

const enc = new TextEncoder();
/** JPEG 페이지들을 담은 PDF */
export const buildPdf = (pages: { jpeg: Uint8Array; width: number; height: number }[]): Uint8Array => {
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const push = (x: string | Uint8Array) => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); length += b.length; };
  const object = (id: number, ...body: (string | Uint8Array)[]) => { offsets[id] = length; push(`${id} 0 obj\n`); body.forEach(push); push('\nendobj\n'); };
  push('%PDF-1.4\n');
  object(1, '<< /Type /Catalog /Pages 2 0 R >>');
  object(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] >>`);
  pages.forEach((p, i) => {
    const page = 3 + i * 3, content = page + 1, image = page + 2;
    const draw = 'q 595.28 0 0 841.89 0 0 cm /P Do Q';
    object(page, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /P ${image} 0 R >> >> /Contents ${content} 0 R >>`);
    object(content, `<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`);
    object(image, `<< /Type /XObject /Subtype /Image /Width ${p.width} /Height ${p.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`, p.jpeg, '\nendstream');
  });
  const count = 3 + pages.length * 3, xref = length;
  push(`xref\n0 ${count}\n0000000000 65535 f \n`);
  for (let id = 1; id < count; id++) push(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`);
  push(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const out = new Uint8Array(length);
  parts.reduce((at, b) => { out.set(b, at); return at + b.length; }, 0);
  return out;
};

const W = 1240, H = 1754, PAD = 90;
const INK = '#16203f', MUTED = '#535d7e', LINE = '#d9deea', BLUE = '#2156d9';
const font = (size: number, weight = 400) => `${weight} ${size}px "Pretendard Variable", Pretendard, sans-serif`;

/** 폭에 맞춰 줄을 나눈다 (띄어쓰기 우선, 긴 낱말은 글자 단위) */
const wrap = (g: CanvasRenderingContext2D, text: string, width: number) => {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (g.measureText(next).width <= width) { line = next; continue; }
    if (line) lines.push(line);
    line = '';
    for (const ch of word) {
      if (g.measureText(line + ch).width > width) { lines.push(line); line = ''; }
      line += ch;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [''];
};

const draw = (doc: PdfDoc, date: string) => {
  const pages: HTMLCanvasElement[] = [];
  let g!: CanvasRenderingContext2D;
  let y = 0;
  const newPage = () => {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    g = c.getContext('2d')!;
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
    g.textBaseline = 'top';
    pages.push(c);
    y = PAD;
  };
  const room = (h: number) => { if (y + h > H - PAD - 60) newPage(); };
  const rule = (color = LINE, thick = 2) => { g.fillStyle = color; g.fillRect(PAD, y, W - PAD * 2, thick); y += thick; };
  const text = (value: string, size: number, weight: number, color: string, gap = 10) => {
    g.font = font(size, weight);
    for (const line of wrap(g, value, W - PAD * 2)) {
      room(size * 1.45);
      g.font = font(size, weight); g.fillStyle = color; g.textAlign = 'left';
      g.fillText(line, PAD, y);
      y += size * 1.45;
    }
    y += gap;
  };
  const row = (cells: string[], weight: number, color: string) => {
    const size = cells.length > 3 ? 22 : 26;
    // 두 칸은 이름 45%, 여러 칸은 첫 칸을 조금 넓게
    const first = (W - PAD * 2) * (cells.length === 2 ? 0.45 : 0.28);
    const other = (W - PAD * 2 - first) / Math.max(cells.length - 1, 1);
    g.font = font(size, weight);
    const lines = cells.map((c, i) => wrap(g, c, (i ? other : first) - 16));
    const h = Math.max(...lines.map((l) => l.length)) * size * 1.4 + 20;
    room(h);
    g.font = font(size, weight); g.fillStyle = color;
    lines.forEach((l, i) => {
      g.textAlign = i ? 'right' : 'left';
      l.forEach((line, n) => g.fillText(line, i ? PAD + first + other * i : PAD, y + 10 + n * size * 1.4));
    });
    y += h;
    rule();
  };

  newPage();
  text(`${APP_NAME}  CEO365`, 24, 700, BLUE, 6);
  text(doc.title, 46, 700, INK, 0);
  text(`저장한 날: ${date}`, 22, 400, MUTED, 20);
  rule(INK, 4); y += 24;
  if (doc.main) { text(doc.main.label, 26, 500, MUTED, 0); text(doc.main.value, 60, 700, BLUE, 24); }
  for (const b of doc.blocks) {
    if (b.heading) { room(130); y += 16; text(b.heading, 30, 700, INK, 6); }
    if (b.head) row(b.head, 500, MUTED);
    b.rows?.forEach((r, i) => row(r, b.strong?.includes(i) ? 700 : 400, INK));
    if (b.notes?.length) { y += 16; b.notes.forEach((n) => text(n, 24, 400, INK, 6)); }
  }
  y += 24;
  text('계산 결과는 참고용 추정치이며 세무·노무·법률 자문이나 증빙 자료가 아닙니다.', 20, 400, MUTED);
  return pages;
};

const allText = (doc: PdfDoc) => JSON.stringify(doc) + '사장님 계산기 CEO365 저장한 날 계산 결과는 참고용 추정치이며 세무 노무 법률 자문이나 증빙 자료가 아닙니다';

export async function savePdf(doc: PdfDoc): Promise<boolean> {
  try {
    // 화면 글꼴은 필요한 글자만 나눠 받으므로 먼저 불러온다
    await Promise.all([400, 500, 700].map((w) => document.fonts?.load(font(24, w), allText(doc))));
    const now = new Date();
    const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const pages = draw(doc, date).map((c) => {
      const base64 = c.toDataURL('image/jpeg', 0.92).split(',')[1];
      return { jpeg: Uint8Array.from(atob(base64), (ch) => ch.charCodeAt(0)), width: c.width, height: c.height };
    });
    const name = `${APP_NAME}_${doc.title.replace(/[\\/:*?"<>|]+/g, ' ').trim()}_${date}.pdf`;
    await saveFile(name, buildPdf(pages), 'application/pdf');
    return true;
  } catch {
    return false;
  }
}
