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
for (const [size, name] of [[192, 'icon-192'], [512, 'icon-512'], [180, 'apple-touch-icon'], [600, '../docs/toss-app-logo-600']])
  await shot(size, size, svg.replace('<svg ', `<svg width="${size}" height="${size}" `), `public/${name}.png`);
await shot(1200, 630, `<div style="width:1200px;height:630px;background:#172149;color:#fff;display:flex;flex-direction:column;justify-content:center;padding:0 96px;box-sizing:border-box">
<div style="font-size:44px;font-weight:700;color:#7aa5ff">CEO365</div><div style="font-size:120px;font-weight:800">사장님365</div>
<div style="font-size:48px;font-weight:600">사장님의 성공을 함께합니다.</div><div style="font-size:36px;margin-top:12px;color:#7aa5ff">원가 · 인건비 · 손익분기점 · 배달 마진 무료 계산기</div></div>`, 'public/og.png');
await browser.close();
