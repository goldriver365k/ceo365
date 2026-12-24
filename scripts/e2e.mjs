// 빌드 결과를 실제 브라우저로 점검: npm run build && npm run build:toss && npm run e2e
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { preview } from 'vite';
import { calculators, categories, supportPages } from '../src/data/catalog.ts';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require(`${execSync('npm root -g').toString().trim()}/playwright`); }

const failures = [];
const check = (ok, msg) => { if (!ok) failures.push(msg); };
const server = await preview({ preview: { port: 4173 } });
const tossServer = await preview({ mode: 'toss', build: { outDir: 'dist-toss' }, preview: { port: 4174 } });
const base = 'http://localhost:4173';
const browser = await playwright.chromium.launch();

for (const [width, height] of [[360, 740], [768, 1024], [1280, 800]]) {
  const context = await browser.newContext({ viewport: { width, height } });
  const page = await context.newPage();
  page.on('pageerror', (e) => failures.push(`${width} pageerror ${page.url()} ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && failures.push(`${width} console ${page.url()} ${m.text()}`));
  const overflow = async () => check(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${width} 가로 잘림 ${page.url()}`);

  for (const path of ['/', '/calculators', '/favorites', '/history', '/settings', '/standards', ...categories.map((c) => `/category/${c.id}`), ...supportPages.map((s) => `/support/${s.slug}`)]) {
    await page.goto(base + path);
    await page.locator('main h1, .slogan').first().waitFor();
    await overflow();
  }
  for (const c of calculators) {
    await page.goto(`${base}/calculators/${c.slug}`);
    await page.getByRole('button', { name: '예시 입력' }).click();
    await page.getByRole('button', { name: '결과 저장' }).click();
    check(await page.locator('.result-main').count() === 1, `${width} 결과 없음 ${c.slug}`);
    const text = await page.locator('main').innerText();
    check(!/NaN|Infinity|undefined/.test(text), `${width} 잘못된 값 ${c.slug}`);
    check(await page.title() === `${c.name} | 사장님계산기`, `${width} 제목 ${c.slug}`);
    await overflow();
  }
  await context.close();
}

const context = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ['clipboard-read', 'clipboard-write'] });
const page = await context.newPage();
page.on('dialog', (d) => d.accept());
// 검색은 전체 계산기 화면에 있다 (홈의 검색창은 제거)
await page.goto(`${base}/calculators`);
for (const q of ['원가', '직원', '월급', '배달', '본전', '식재료', '마진', '임대료']) {
  await page.getByRole('searchbox').fill(q);
  check(await page.locator('.search .list a').count() > 0, `검색 결과 없음 ${q}`);
}
// 즐겨찾기 저장 유지
await page.goto(`${base}/calculators/break-even`);
await page.locator('.title .star').click();
await page.reload();
check(await page.locator('.title .star.on').count() === 1, '즐겨찾기가 유지되지 않음');
await page.goto(`${base}/favorites`);
check(await page.getByText('손익분기점 계산기').count() === 1, '즐겨찾기 목록');
// 빈값 오류, 계산, 복사
await page.goto(`${base}/calculators/break-even`);
await page.getByRole('button', { name: '결과 저장' }).click();
check(await page.locator('.field .error').count() >= 3, '빈값 오류 표시');
await page.getByLabel('월 고정비').fill('9000000');
check(await page.getByLabel('월 고정비').inputValue() === '9,000,000', '천 단위 쉼표');
await page.getByRole('button', { name: '예시 입력' }).click();
await page.getByRole('button', { name: '결과 저장' }).click();
await page.getByRole('button', { name: '결과 복사' }).click();
check((await page.evaluate(() => navigator.clipboard.readText())).includes('손익분기 월매출'), '결과 복사');
// 기록 불러오기·삭제
await page.goto(`${base}/history`);
await page.locator('main .list a').first().click();
check(await page.getByLabel('월 고정비').inputValue() === '9,000,000', '기록 불러오기');
await page.goto(`${base}/history`);
await page.getByRole('button', { name: /기록 삭제/ }).click();
check(await page.locator('main .list li').count() === 0, '기록 삭제');
// 내 매장 정보
await page.goto(`${base}/settings`);
await page.getByLabel('월 임대료').fill('2500000');
await page.getByLabel('평균 객단가').fill('11000');
await page.getByRole('button', { name: '저장' }).click();
await page.goto(`${base}/calculators/monthly-profit`);
await page.getByRole('button', { name: '내 매장 정보 불러오기' }).click();
check(await page.getByLabel('임대료', { exact: false }).first().inputValue() === '2,500,000', '매장 정보 불러오기');
await page.getByRole('button', { name: '예시 입력' }).click();
await page.getByRole('button', { name: '매출 10% 증가' }).click();
check(await page.locator('table tbody tr').count() === 3, '시뮬레이션 비교표');
await page.screenshot({ path: 'docs/screenshots/monthly-profit.png', fullPage: true });
await page.goto(base);
await page.screenshot({ path: 'docs/screenshots/home-mobile.png' });
await page.goto(`${base}/calculators/food-cost`);
await page.getByRole('button', { name: '예시 입력' }).click();
await page.screenshot({ path: 'docs/screenshots/food-cost.png', fullPage: true });
// 메뉴 원가: 판매가 없이 계산, kg 단위 환산, 단위 착각 경고
await page.goto(`${base}/calculators/food-cost`);
await page.getByRole('textbox', { name: '구매금액' }).first().fill('12000');
await page.getByLabel('구매 단위').first().selectOption('g');
await page.getByLabel('구매량').first().fill('1');
await page.getByLabel('투입용량').first().fill('180');
check((await page.locator('.result').innerText()).includes('투입용량이 구매량보다 많습니다'), '단위 착각 경고');
await page.getByLabel('구매 단위').first().selectOption('kg');
check((await page.getByLabel('투입 단위').first().locator('option').allInnerTexts()).join() === 'g,kg', '투입 단위는 g·kg');
check(await page.locator('.result-main').innerText() === '2,160원', 'kg 환산');
await page.getByRole('textbox', { name: '예상 판매가' }).fill('10000');
check((await page.locator('.result').innerText()).includes('23.8%'), '원가율');
await page.getByLabel('사업자 과세유형').selectOption('exempt');
check((await page.locator('.result').innerText()).includes('21.6%'), '면세 원가율');
await page.goto(`${base}/calculators/selling-price`);
await page.getByLabel('1인분 원가').fill('3200');
await page.getByLabel('목표 원가율').fill('32');
check(await page.locator('.result-main').innerText() === '11,000원', '일반 권장가');
await page.getByLabel('사업자 과세유형').selectOption('simple');
check(await page.locator('.result-main').innerText() === '10,200원', '간이 권장가');
// PWA
await page.goto(base);
check(await page.evaluate(async () => !!(await navigator.serviceWorker.ready)), '서비스워커');
check((await (await fetch(`${base}/manifest.webmanifest`)).json()).icons.length >= 2, 'manifest');
await context.setOffline(true);
await page.goto(`${base}/calculators/margin`);
check(await page.getByRole('button', { name: '결과 저장' }).count() === 1, '오프라인 실행');
await context.setOffline(false);
// SEO 정적 파일
const html = await (await fetch(`${base}/calculators/break-even.html`)).text();
check(html.includes('<title>손익분기점 계산기 | 사장님계산기</title>') && html.includes('rel="canonical" href="https://ceo365.netlify.app/calculators/break-even"'), '정적 메타');
check((await (await fetch(`${base}/sitemap.xml`)).text()).includes('/calculators/food-cost'), 'sitemap');

// 토스 빌드: 해시 라우팅, 자체 뒤로가기 없음, 확대 비활성화
const toss = await browser.newPage({ viewport: { width: 390, height: 844 } });
toss.on('pageerror', (e) => failures.push(`toss pageerror ${e.message}`));
await toss.goto('http://localhost:4174/#/calculators/margin');
await toss.getByRole('button', { name: '예시 입력' }).click();
check(await toss.locator('.result-main').count() === 1, 'toss 계산');
check(await toss.getByRole('button', { name: '뒤로가기' }).count() === 0, 'toss 뒤로가기 중복');
check((await toss.locator('meta[name=viewport]').getAttribute('content')).includes('user-scalable=no'), 'toss 확대 비활성화');
check(await toss.locator('link[rel=manifest]').count() === 0, 'toss PWA 제거');

await browser.close();
await server.close();
await tossServer.close();
console.log(failures.length ? `실패 ${failures.length}건\n${[...new Set(failures)].slice(0, 40).join('\n')}` : `E2E 통과: 계산기 ${calculators.length}종 × 화면 3크기`);
process.exit(failures.length ? 1 : 0);
