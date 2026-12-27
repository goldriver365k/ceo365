// 아이콘 PNG 와 공유 이미지 생성 (한 번 실행해 public/ 에 커밋). 실행: node scripts/assets.mjs
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const svg = readFileSync('public/icon.svg', 'utf8');
const font = readFileSync('node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2').toString('base64');
const browser = await chromium.launch();
const shot = async (width, height, body, path) => {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.setContent(`<style>@font-face{font-family:P;src:url(data:font/woff2;base64,${font})}body{margin:0;font-family:P}svg{display:block}</style>${body}`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path });
  await page.close();
};
// 로고(육각형, 투명 배경)를 흰 바탕 정사각형 아이콘 안에 배치. 마스크 아이콘은 안드로이드가 원 등으로 잘라도 육각형이 남도록 작게
const icon = (size, scale) => `<div style="width:${size}px;height:${size}px;background:#fff;display:grid;place-items:center">${svg.replace('<svg ', `<svg width="${Math.round(size * scale)}" height="${Math.round(size * scale)}" `)}</div>`;
for (const [size, name, scale] of [[192, 'icon-192', 0.82], [512, 'icon-512', 0.82], [512, 'icon-maskable-512', 0.6], [180, 'apple-touch-icon', 0.8], [600, '../docs/toss-app-logo-600', 0.82]])
  await shot(size, size, icon(size, scale), `public/${name}.png`);
// 토스 콘솔 다크모드용 로고: 같은 육각형을 남색 배경에 (둥근 모서리·투명 배경 불가)
await shot(600, 600, icon(600, 0.82).replace('background:#fff', 'background:#172149'), 'docs/toss-app-logo-dark-600.png');
// 브라우저 탭용 PNG (SVG를 못 읽는 브라우저 대비)
const fav = await browser.newPage({ viewport: { width: 32, height: 32 } });
await fav.setContent(`<style>body{margin:0}svg{display:block}</style>${svg.replace('<svg ', '<svg width="32" height="32" ')}`);
await fav.screenshot({ path: 'public/favicon-32.png', omitBackground: true });
await fav.close();
await shot(1200, 630, `<div style="width:1200px;height:630px;background:#172149;color:#fff;display:flex;flex-direction:column;justify-content:center;padding:0 96px;box-sizing:border-box">
<div style="display:flex;align-items:center;gap:20px;font-size:44px;font-weight:700;color:#ffb067">${svg.replace('<svg ', '<svg width="72" height="72" ')}CEO365</div><div style="font-size:120px;font-weight:800">사장님 계산기</div>
<div style="font-size:48px;font-weight:600">외식업 사장님을 위한 경영계산기</div></div>`, 'public/og.png');
await browser.close();
