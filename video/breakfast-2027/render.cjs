// 천원의 아침밥 타이포그래피 영상 렌더러
// 준비: npm i --no-save @fontsource/noto-sans-kr  (ffmpeg, playwright 필요)
// 실행: python3 sound.py && node render.cjs        (2:3 포스터 비율)
//       python3 sound.py && node render.cjs 9x16   (릴스·쇼츠용)
//       끝에 en 을 붙이면 영어 버전 (예: node render.cjs 9x16 en)
const fs = require('fs'), path = require('path');
const { spawn } = require('child_process');
const { chromium } = require('playwright');

const FONT = process.env.FONT_DIR || path.dirname(require.resolve('@fontsource/noto-sans-kr/900.css'));
const FPS = 30, DUR = 12;
const TALL = process.argv.includes('9x16');
const LANG = process.argv.includes('en') ? 'en' : 'ko';
const HEIGHT = TALL ? 1920 : 1620;
const OUT = `breakfast-2027${LANG === 'en' ? '-en' : ''}${TALL ? '-9x16' : ''}.mp4`;

function page_main(LANG) {
  const BG = LANG === 'en' ? '#0A66E8' : '#E50012', CREAM = '#FFFBF0', YELLOW = '#FFD400', INK = '#0E0A07';
  const c = document.getElementById('c'), x = c.getContext('2d');
  const clamp = v => Math.max(0, Math.min(1, v));
  const prog = (t, a, d) => clamp((t - a) / d);
  const out = p => 1 - Math.pow(1 - p, 4);
  const inn = p => p * p * p;
  const back = p => 1 + 2.7 * Math.pow(p - 1, 3) + 1.7 * Math.pow(p - 1, 2);

  // 글자를 빈틈없이 잘라, 원본 포스터의 글자 영역(box)에 그대로 맞춘다
  function make(str, [x0, y0, x1, y1], color) {
    const S = 600, m = document.createElement('canvas').getContext('2d');
    m.font = `900 ${S}px "Noto Sans KR"`;
    let pen = 0; const gs = [];
    for (const ch of str) {
      const t = m.measureText(ch);
      if (ch !== ' ') {
        const l = Math.floor(-t.actualBoundingBoxLeft), r = Math.ceil(t.actualBoundingBoxRight);
        const a = Math.ceil(t.actualBoundingBoxAscent), d = Math.ceil(t.actualBoundingBoxDescent);
        const g = document.createElement('canvas'); g.width = r - l; g.height = a + d;
        const gx = g.getContext('2d'); gx.font = m.font; gx.fillStyle = color; gx.fillText(ch, -l, a);
        gs.push({ img: g, x: pen + l, y: -a, w: r - l, h: a + d });
      }
      pen += t.width;
    }
    const L = Math.min(...gs.map(g => g.x)), T = Math.min(...gs.map(g => g.y));
    const R = Math.max(...gs.map(g => g.x + g.w)), B = Math.max(...gs.map(g => g.y + g.h));
    const sx = (x1 - x0) / (R - L), sy = (y1 - y0) / (B - T);
    return gs.map(g => ({ img: g.img, w: g.w * sx, h: g.h * sy,
      cx: x0 + (g.x - L + g.w / 2) * sx, cy: y0 + (g.y - T + g.h / 2) * sy }));
  }
  // 여러 글자를 하나의 덩어리로 묶는다
  function word(str, box, color) {
    const [x0, y0, x1, y1] = box;
    const g = document.createElement('canvas'); g.width = (x1 - x0) * 3; g.height = (y1 - y0) * 3;
    const gx = g.getContext('2d'); gx.scale(3, 3); gx.translate(-x0, -y0);
    for (const q of make(str, box, color)) gx.drawImage(q.img, q.cx - q.w / 2, q.cy - q.h / 2, q.w, q.h);
    return { img: g, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
  }
  function put(g, { dx = 0, dy = 0, sx = 1, sy = 1, rot = 0, a = 1 } = {}) {
    if (a <= 0) return;
    x.save(); x.globalAlpha = a; x.translate(g.cx + dx, g.cy + dy); x.rotate(rot); x.scale(sx, sy);
    x.drawImage(g.img, -g.w / 2, -g.h / 2, g.w, g.h); x.restore();
  }

  let E;
  window.setup = async () => {
    const all = '2027 1.4 월요일 천원의 아침밥 시작! 모인관 1층 밥심 | 08:00~09:30'
      + ' JAN MON ₩1,000 BREAKFAST STARTS! Bapsim, Moin Hall 1F 08:00–09:30';
    await document.fonts.load('900 100px "Noto Sans KR"', all);
    await document.fonts.ready;
    if (![...document.fonts].some(f => f.status === 'loaded')) throw new Error('글꼴 로드 실패');
    E = {
      year: make('2027', [255, 45, 743, 180], YELLOW),
      one: make('1', [83, 215, 288, 721], CREAM)[0],
      dot: make('.', [344, 580, 436, 730], CREAM)[0],
      four: make('4', [475, 215, 719, 721], CREAM)[0],
      day: [make('월', [782, 216, 940, 374], CREAM)[0], make('요', [781, 393, 943, 551], CREAM)[0],
            make('일', [782, 571, 936, 731], CREAM)[0]],
      won: make('천원의', [54, 770, 464, 970], CREAM),
      rice: make('아침밥', [527, 770, 946, 969], CREAM),
      si: make('시', [58, 1005, 380, 1305], INK)[0],
      jak: make('작', [426, 1005, 781, 1304], INK)[0],
      bang: make('!', [828, 1030, 913, 1279], INK)[0],
      place: make('모인관 1층 밥심', [52, 1395, 470, 1445], CREAM),
      pipe: make('|', [511, 1395, 519, 1458], CREAM),
      time: make('08:00~09:30', [556, 1400, 947, 1443], CREAM),
    };
    if (LANG === 'en') Object.assign(E, {
      one: word('JAN', [55, 215, 490, 721], CREAM),
      dot: null,
      four: make('4', [578, 215, 742, 721], CREAM)[0],
      day: [make('M', [782, 216, 940, 374], CREAM)[0], make('O', [782, 393, 940, 551], CREAM)[0],
            make('N', [782, 571, 940, 731], CREAM)[0]],
      won: make('₩1,000', [200, 752, 800, 878], CREAM),
      rice: make('BREAKFAST', [55, 898, 945, 1012], CREAM),
      si: word('STA', [55, 1050, 455, 1300], INK),
      jak: word('RTS', [463, 1050, 855, 1300], INK),
      bang: make('!', [878, 1050, 945, 1300], INK)[0],
      place: make('Bapsim, Moin Hall 1F', [40, 1402, 515, 1446], CREAM),
      pipe: make('|', [538, 1395, 546, 1458], CREAM),
      time: make('08:00–09:30', [569, 1402, 960, 1443], CREAM),
    });
  };

  // 화면이 흔들리는 순간: [시각, 세기]
  const HITS = [[1.75, 22], [2.75, 26], [6.25, 40], [6.75, 30], [7.25, 24], [8.0, 10]];

  window.draw = t => {
    // 9:16에서는 포스터를 조금 줄여, 앱 버튼·설명글에 가리지 않는 위치에 둔다
    const tall = c.height === 1920, k = c.width / 1000;
    x.setTransform(k, 0, 0, k, 0, 0);
    x.globalAlpha = 1; x.fillStyle = BG; x.fillRect(0, 0, 1000, c.height / k);
    if (tall) { x.translate(50, 140); x.scale(0.9, 0.9); }

    x.save();
    let sh = 0; for (const [h, p] of HITS) if (t >= h) sh += p * Math.exp(-(t - h) * 14);
    x.translate(Math.sin(t * 97) * sh, Math.cos(t * 83) * sh);

    // 2027 — 한 글자씩 위에서 떨어진다
    E.year.forEach((g, i) => {
      const p = prog(t, 0.25 + i * 0.25, 0.4);
      if (p > 0) put(g, { dy: (1 - back(p)) * -260 });
    });

    // 1 . 4 — 화면을 꽉 채우며 내리꽂힌다
    const slam = (g, at) => {
      const p = prog(t, at - 0.25, 0.25); if (p <= 0) return;
      const q = inn(p), s = 1 + (1 - q) * 3.2;
      const sq = t > at ? 0.14 * Math.exp(-(t - at) * 12) * Math.cos((t - at) * 30) : 0;
      put(g, { dx: (500 - g.cx) * (1 - q), dy: (700 - g.cy) * (1 - q), sx: s * (1 + sq), sy: s * (1 - sq), a: clamp(p * 3) });
    };
    slam(E.one, 1.75);
    const d = prog(t, 2.0, 0.5);
    if (d > 0 && E.dot) put(E.dot, { dy: -Math.abs(Math.cos(d * Math.PI * 2.5)) * (1 - d) * 420 });
    slam(E.four, 2.75);

    // 월 요 일 — 오른쪽에서 차례로
    E.day.forEach((g, i) => {
      const p = prog(t, 3.25 + i * 0.25, 0.35);
      if (p > 0) put(g, { dx: (1 - back(p)) * 300 });
    });

    // 천원의 — 뒤집히며 등장 / 아침밥 — 아래에서 솟구침
    E.won.forEach((g, i) => {
      const p = prog(t, 4.25 + i * 0.5 / (E.won.length - 1), 0.35);
      if (p > 0) put(g, { sx: back(p), sy: 1 + (1 - out(p)) * 0.6, a: clamp(p * 4) });
    });
    E.rice.forEach((g, i) => {
      const at = 5.25 + i * 0.5 / (E.rice.length - 1), p = prog(t, at, 0.4);
      if (p <= 0) return;
      const s = back(p);
      put(g, { dy: (1 - s) * 200 + g.h * (1 - s) / 2, sy: Math.max(0, s), a: clamp(p * 4) });
    });

    // 시 작 ! — 가장 크게
    const boom = (g, at, r) => {
      const p = prog(t, at - 0.2, 0.2); if (p <= 0) return;
      const q = inn(p), s = 1 + (1 - q) * 5;
      let beat = 0; // 마지막 구간: 박자에 맞춰 두근
      if (t >= 9 && t < 11) beat = 0.07 * Math.exp(-((t - 9) % 0.5) * 12);
      put(g, { sx: s + beat, sy: s + beat, rot: (1 - q) * r, a: clamp(p * 2.5) });
    };
    boom(E.si, 6.25, -0.5);
    boom(E.jak, 6.75, 0.5);
    const b = prog(t, 7.25, 1.0);
    if (b <= 0) boom(E.bang, 7.25, 0.9);
    else {
      let wob = Math.sin(b * 26) * 0.28 * (1 - b);
      if (t >= 9 && t < 11) wob += Math.sin((t - 9) * Math.PI * 4) * 0.08;
      boom(E.bang, 7.25, 0.9);
      if (wob) { x.fillStyle = BG; x.fillRect(E.bang.cx - E.bang.w / 2 - 20, E.bang.cy - E.bang.h / 2 - 25, E.bang.w + 60, E.bang.h + 45); put(E.bang, { rot: wob }); }
    }

    // 하단 정보 띠
    const bar = prog(t, 7.75, 0.35);
    if (bar > 0) {
      const dy = (1 - out(bar)) * 180;
      x.fillStyle = INK; x.fillRect(-100, 1350 + dy, 1200, tall ? 150 : 220);
      E.place.forEach((g, i) => { const p = prog(t, 8.0 + i * 0.36 / (E.place.length - 1), 0.25); if (p > 0) put(g, { dy: dy + (1 - back(p)) * 60, a: p }); });
      E.pipe.forEach(g => put(g, { dy, sy: out(prog(t, 8.3, 0.25)) }));
      E.time.forEach((g, i) => { const p = prog(t, 8.45 + i * 0.045, 0.2); if (p > 0) put(g, { sx: 2 - out(p), sy: 2 - out(p), a: p }); });
    }
    x.restore();

    // 섬광
    for (const [at, k] of [[6.25, 0.85], [11.0, 0.6]])
      if (t >= at) { x.globalAlpha = k * Math.exp(-(t - at) * 14); x.fillStyle = CREAM; x.setTransform(1, 0, 0, 1, 0, 0); x.fillRect(0, 0, c.width, c.height); }
    x.globalAlpha = 1;
  };
}

(async () => {
  const css = fs.readFileSync(path.join(FONT, '900.css'), 'utf8').replace(/url\(\.\/files\/([^)]+\.woff2)\)/g,
    (_, f) => `url(data:font/woff2;base64,${fs.readFileSync(path.join(FONT, 'files', f)).toString('base64')})`);
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setContent(`<style>${css}</style><canvas id="c" width="1080" height="${HEIGHT}"></canvas>`);
  await page.evaluate(`(${page_main})('${LANG}')`);
  await page.evaluate(() => window.setup());

  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-',
    '-i', 'sound.wav', '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', '-shortest', OUT],
    { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let i = 0; i < FPS * DUR; i++) {
    const url = await page.evaluate(t => { window.draw(t); return document.getElementById('c').toDataURL('image/png'); }, i / FPS);
    if (!ff.stdin.write(Buffer.from(url.split(',')[1], 'base64'))) await new Promise(r => ff.stdin.once('drain', r));
  }
  ff.stdin.end();
  await new Promise(r => ff.on('close', r));
  await browser.close();
})();
