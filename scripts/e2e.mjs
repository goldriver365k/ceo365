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
const tossServer = await preview({ configFile: 'toss/vite.config.ts', mode: 'toss', preview: { port: 4174 } });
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
    check(await page.title() === `${c.name} | 사장님 계산기`, `${width} 제목 ${c.slug}`);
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
  check(await page.locator('section[aria-label="검색 결과"] .list a').count() > 0, `검색 결과 없음 ${q}`);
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
await page.waitForTimeout(500); // 첫 오류 칸으로 포커스가 옮겨간 뒤 입력
await page.getByLabel('월 임대료').fill('2000000');
check(await page.getByLabel('월 임대료').inputValue() === '2,000,000', '천 단위 쉼표');
await page.getByRole('button', { name: '+ 항목 추가' }).click();
await page.getByLabel('추가 항목 1 금액').fill('100000');
check(await page.getByLabel('추가 항목 1 금액').inputValue() === '100,000', '항목 추가');
await page.getByLabel('임대료 방식').selectOption('rate');
check(await page.getByLabel('월 임대료').count() === 0 && await page.getByLabel('임대 수수료율').count() === 1, '임대료 방식 전환');
await page.getByRole('button', { name: '예시 입력' }).click();
await page.getByRole('button', { name: '결과 저장' }).click();
await page.getByRole('button', { name: '결과 복사' }).click();
check((await page.evaluate(() => navigator.clipboard.readText())).includes('손익분기 월매출'), '결과 복사');
// 기록 불러오기·삭제
await page.goto(`${base}/history`);
await page.locator('main .list a').first().click();
check(await page.getByLabel('월 임대료').inputValue() === '2,000,000' && await page.getByLabel('추가 항목 1 이름').inputValue() === '보험료' && await page.getByLabel('인건비 입력 방식').inputValue() === 'calc' && await page.getByLabel('정규직 1인 월급').inputValue() === '2,700,000', '기록 불러오기');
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
check(await page.getByLabel('월 임대료').inputValue() === '2,500,000', '매장 정보 불러오기');
await page.getByRole('button', { name: '예시 입력' }).click();
await page.getByRole('button', { name: '매출 10% 증가' }).click();
check(await page.locator('table tbody tr').count() === 3, '시뮬레이션 비교표');
await page.screenshot({ path: 'docs/screenshots/monthly-profit.png', fullPage: true });
await page.goto(base);
await page.screenshot({ path: 'docs/screenshots/home-mobile.png' });
await page.goto(`${base}/calculators/food-cost`);
await page.getByRole('button', { name: '예시 입력' }).click();
await page.screenshot({ path: 'docs/screenshots/food-cost.png', fullPage: true });
// 판매메뉴 원가: 작업지시서 검증 데이터
page.removeAllListeners('dialog');
page.on('dialog', (d) => d.accept());
await page.goto(`${base}/calculators/food-cost`);
check(await page.getByRole('group', { name: /식재료/ }).count() === 1, '처음 식재료 입력창 1개');
check(await page.getByLabel('사업자 과세유형').count() === 0 && await page.getByLabel('판매가의 부가세').count() === 0, '삭제한 선택 항목');
await page.getByRole('button', { name: '예시 입력' }).click();
const resultText = await page.locator('.result').innerText();
for (const v of ['36.8%', '9,091원', '909원', '3,344원', '32.0%', '+4.8%p', '2,909원', '435원', '5,747원', '11,500원', '3%p 넘게 초과']) check(resultText.includes(v), `검증값 ${v}`);
check((await page.locator('.line-summary').first().innerText()).replace(/\s+/g, ' ') === '돼지고기 180g 90% 2,400원 수정', '식재료 요약');
check((await page.locator('.costbar').innerText()).includes('3,344원'), '하단 고정 원가');
// 요약을 눌러 수정하면 실시간 반영, 음수 방지
await page.getByRole('button', { name: /^돼지고기.*수정$/ }).click();
await page.getByLabel('투입량', { exact: true }).fill('90');
check((await page.locator('.costbar').innerText()).includes('2,144원'), '실시간 계산');
await page.getByLabel('투입량', { exact: true }).fill('-5');
check(await page.locator('.result').count() === 0, '음수 입력 차단');
await page.getByLabel('투입량', { exact: true }).fill('180');
check(await page.getByLabel('투입량', { exact: true }).getAttribute('inputmode') === 'decimal', '숫자 키패드');
await page.getByRole('button', { name: '복제' }).click();
check((await page.locator('.costbar').innerText()).includes('5,744원'), '식재료 복제');
await page.getByRole('button', { name: '삭제' }).first().click();
check((await page.locator('.costbar').innerText()).includes('3,344원'), '식재료 삭제');
// 단가표 등록 → 메뉴 저장 → 단가 변경 연동, 저장 이력 보존
await page.getByRole('button', { name: /^돼지고기.*수정$/ }).click().catch(() => {});
await page.getByText('상세 설정 (투입량 기준·조리 수율)').first().click();
await page.getByRole('button', { name: '식재료 단가표에 등록' }).first().click();
await page.getByRole('button', { name: '메뉴 저장' }).click();
check((await page.locator('.calc-form .notice').innerText()).includes('메뉴를 저장'), '메뉴 저장');
await page.getByRole('button', { name: '결과 저장' }).click();
await page.goto(`${base}/ingredients`);
await page.getByRole('article', { name: '돼지고기' }).getByRole('button', { name: '수정' }).click();
await page.getByLabel('구매금액').fill('24000');
await page.getByRole('button', { name: '식재료 저장' }).click();
check(await page.getByText('가격 변경 이력 1건').count() === 1, '가격 이력');
// 소스·육수
await page.getByRole('button', { name: '+ 소스·육수 등록' }).click();
await page.getByLabel('제조품 이름').fill('짬뽕 육수');
await page.getByLabel('식재료 이름').fill('육수 재료');
await page.getByLabel('구매량').fill('1');
await page.getByLabel('구매금액').fill('24000');
await page.getByLabel('투입량', { exact: true }).fill('1');
await page.getByLabel('투입 단위').selectOption('kg');
await page.getByLabel('제조 완료량').fill('20');
await page.getByRole('button', { name: '제조품 저장' }).click();
check((await page.getByRole('article', { name: '짬뽕 육수' }).innerText()).includes('24,000원'), '제조원가');
await page.goto(`${base}/menus`);
let card = page.getByRole('article', { name: '제육볶음' });
check(!(await card.locator('dl').innerText()).includes('36.8%'), '단가 변경 연동');
await card.getByText('저장 이력').click();
check((await card.innerText()).includes('3,344원'), '당시 단가 보존');
await card.getByRole('button', { name: '복제' }).click();
check(await page.getByRole('article').count() === 2, '메뉴 복제');
await page.getByLabel('메뉴 검색').fill('복사본');
check(await page.getByRole('article').count() === 1, '메뉴 검색');
await page.getByRole('article').getByRole('button', { name: '삭제' }).click();
await page.getByLabel('메뉴 검색').fill('');
check(await page.getByRole('article').count() === 1, '메뉴 삭제');
await page.getByRole('button', { name: '불러오기' }).click();
await page.getByLabel('등록한 식재료 불러오기').selectOption({ label: '[직접 제조] 짬뽕 육수' });
await page.getByLabel('투입량', { exact: true }).fill('500');
check((await page.locator('.row-cost').innerText()).includes('600원'), '육수 500ml 원가');
// 기록은 당시 단가로, 이전 버전 기록은 원본 보존
await page.goto(`${base}/history`);
await page.locator('main .list a', { hasText: '메뉴 원가' }).first().click();
await page.locator('.costbar').waitFor();
check((await page.locator('.costbar').innerText()).includes('3,344원'), '기록 당시 단가');
const legacy = JSON.stringify([{ id: 'old1', slug: 'food-cost', at: 1, summary: '이전 기록', raw: { biz: 'simple', sauce: '450', salePrice: '10,000', targetRate: '32' }, extra: [{ name: '돼지', price: '12,000', buyWeight: '1,000', useWeight: '180', yieldPct: '90', tax: 'exempt' }] }]);
await page.evaluate((v) => localStorage.setItem('ceo365:history', v), legacy);
await page.goto(`${base}/history`);
await page.locator('main .list a').first().click();
await page.locator('.costbar').waitFor();
check(await page.getByText('원본 기록은 그대로 보존').count() === 1 && (await page.locator('.costbar').innerText()).includes('2,850원'), '이전 기록 불러오기');
check(await page.evaluate(() => localStorage.getItem('ceo365:history')) === legacy, '이전 기록 원본 보존');
// 화면 넘침 없음
for (const width of [360, 1280]) {
  await page.setViewportSize({ width, height: 800 });
  for (const path of ['calculators/food-cost', 'menus', 'ingredients']) {
    await page.goto(`${base}/${path}`);
    if (path.startsWith('calc')) await page.getByRole('button', { name: '예시 입력' }).click();
    check(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `넘침 ${width} ${path}`);
  }
}
await page.setViewportSize({ width: 390, height: 844 });
// 시급 계산기: 주/월 근무일 선택
await page.goto(`${base}/calculators/wage`);
await page.getByLabel('시급', { exact: true }).fill('11000');
await page.getByLabel('월 총 근무시간').fill('80');
check(await page.locator('.preview strong').innerText() === '880,000원' && await page.getByLabel('하루 근로시간').count() === 0, '기본급 미리보기');
check((await page.locator('.result').innerText()).includes('1,056,000원'), '간편 주휴수당 포함');
await page.getByRole('button', { name: '정확한 계산' }).click();
for (const [i, h] of ['12', '18', '10', '20'].entries()) await page.getByLabel(`${i + 1}주차 소정근로시간`).fill(h);
check((await page.locator('.result').innerText()).includes('132,000원'), '주별 근무시간 주휴수당');
await page.getByRole('button', { name: '월급제 (직원)' }).click();
await page.getByLabel('월급여(세전)').fill('2500000');
await page.getByLabel('공제 방식').selectOption('withholding');
check(await page.locator('.result-main').innerText() === '2,417,500원' && await page.getByLabel('월 총 근무시간').count() === 0, '월급제 실지급액');
// 목표 매출: 손익분기점과 같은 고정비 입력
await page.goto(`${base}/calculators/target-sales`);
await page.getByRole('button', { name: '예시 입력' }).click();
check(await page.getByLabel('점주 하루 근무시간').count() === 1 && await page.getByLabel('예상 월 인건비').count() === 0 && await page.getByRole('button', { name: '+ 항목 추가' }).count() === 1, '목표 매출 고정비 항목');
await page.getByLabel('인건비 입력 방식').selectOption('direct');
check(await page.locator('.result-main').innerText() === '21,666,667원', '목표 월매출');
// 평균 객단가: 기간 매출 ÷ 영수증 수 / 직접 입력
await page.goto(`${base}/calculators/break-even`);
await page.getByRole('button', { name: '예시 입력' }).click();
check(await page.getByLabel('평균 객단가', { exact: true }).count() === 0 && (await page.locator('.result').innerText()).includes('12,000원'), '영수증 기준 객단가');
await page.getByLabel('영수증 발행 수').fill('3000');
check((await page.locator('.result').innerText()).includes('10,400원'), '건수 변경 반영');
await page.getByLabel('평균 객단가 입력 방식').selectOption('direct');
check(await page.getByLabel('평균 객단가', { exact: true }).count() === 1 && await page.getByLabel('영수증 발행 수').count() === 0, '직접 입력 방식');
// 계산기 간 자료 공유
await page.goto(`${base}/calculators/break-even`);
await page.getByRole('button', { name: '예시 입력' }).click();
await page.getByRole('button', { name: '결과 저장' }).click();
await page.goto(`${base}/calculators/monthly-profit`);
check(await page.getByLabel('월매출').inputValue() === '31,200,000' && await page.getByLabel('전기요금').inputValue() === '400,000' && await page.getByLabel('임대료 방식').count() === 1 && await page.locator('.shared-note').count() === 1, '자료 공유');
await page.getByRole('button', { name: '가져온 값 지우고 다시 입력' }).click();
check(await page.getByLabel('월매출').inputValue() === '' && await page.locator('.shared-note').count() === 0, '다시 입력');
// 손익계산서는 손익분기점에 저장한 고정비를 그대로 보여 준다
await page.goto(`${base}/`);
check(!(await page.getByLabel('기간 매출').isVisible()), '손익계산서 막대는 닫힌 채 시작');
await page.locator('#statement-title').click();
// 손익계산서의 유틸리티는 1일~오늘 동안 쓴 금액으로 바꿔 보여 준다
const periodShare = await page.evaluate(() => { const d = new Date(); return d.getDate() / new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); });
check(await page.getByLabel('전기요금').inputValue() === Math.round(400_000 * periodShare).toLocaleString('ko-KR') && await page.getByLabel('임대료 방식').count() === 1, '손익분기점 고정비 연동');
// 첫 화면 손익계산서 (저장값 없이 시작)
await page.evaluate(() => localStorage.clear());
await page.reload();
await page.locator('#statement-title').click();
await page.getByLabel('시작일').fill('2026-11-01');
await page.getByLabel('마지막 날').fill('2026-11-10');
await page.getByLabel('매출 금액 기준').selectOption('excl');
await page.getByLabel('기간 매출').fill('10000000');
await page.getByLabel('고객수(영수증 발행 수)').fill('800');
await page.getByLabel('월 임대료').fill('2000000');
check((await page.locator('.statement').innerText()).includes('28,000,000원'), '월 예상 손익');
// 손익분기점과 같은 임대료 칸: 수수료 방식
await page.getByLabel('임대료 방식').selectOption('rate');
await page.getByLabel('임대 수수료율').fill('10');
check((await page.locator('.statement').innerText()).includes('27,000,000원'), '수수료 임대료');
await page.getByLabel('임대료 방식').selectOption('fixed');
await page.getByLabel('매출 금액 기준').selectOption('incl');
check((await page.locator('.statement').innerText()).includes('27,272,727'), '부가세 포함 매출');
await page.getByLabel('매출 금액 기준').selectOption('excl');
check(await page.getByRole('heading', { name: '우리 매장 한 달 예상 손익계산서' }).count() === 1, '예상 손익계산서 제목');
await page.getByLabel('마지막 날').fill('2026-11-30');
check(await page.getByRole('heading', { name: '우리 매장 한 달 손익계산서' }).count() === 1, '한 달 자료 제목');
await page.getByLabel('마지막 날').fill('2026-11-10');
await page.getByLabel('정규직 인원').fill('2');
await page.getByLabel('정규직 1인 월급').fill('2500000');
await page.getByLabel('4대보험·퇴직금').selectOption('no');
check((await page.locator('.statement').innerText()).includes('23,000,000원'), '직원 정보 인건비 반영');
await page.getByLabel('인건비 입력 방식').selectOption('direct');
await page.getByLabel('예상 월 인건비').fill('5000000');
check((await page.locator('.statement').innerText()).includes('23,000,000원'), '직접 입력 인건비');
await page.reload();
await page.locator('#statement-title').click();
check(await page.getByLabel('기간 매출').inputValue() === '10,000,000', '손익계산서 유지');
await page.goto(`${base}/calculators/average-spend`);
check(await page.getByLabel('기간 매출').inputValue() === '30,000,000', '손익계산서 반영');
await page.goto(`${base}/`);
await page.locator('#statement-title').click();
await page.getByRole('button', { name: '전체 지우기' }).click(); // 확인창은 위의 공통 처리기가 수락
check((await page.getByLabel('기간 매출').inputValue()) === '' && (await page.locator('.statement').count()) === 0, '손익계산서 전체 지우기');
await page.reload();
await page.locator('#statement-title').click();
check((await page.getByLabel('기간 매출').inputValue()) === '' && (await page.locator('.statement').count()) === 0, '지운 뒤 새로 열어도 빈칸');
// 용어설명
await page.goto(`${base}/`);
await page.getByRole('link', { name: '용어설명 (가나다 순)' }).click();
await page.locator('.glossary summary').first().waitFor();
const terms = await page.locator('.glossary summary').allInnerTexts();
check(terms.length > 70 && terms[0] === '가맹비' && terms.at(-1) === '4대보험', `용어 순서 ${terms[0]} ${terms.at(-1)}`);
await page.getByText('가맹비', { exact: true }).click();
check(await page.getByText('프랜차이즈에 가입할 때 본부에 내는 돈.').isVisible(), '용어를 누르면 설명');
await page.getByLabel('용어 찾기').fill('부가세');
check(await page.locator('.glossary details p').first().isVisible(), '찾으면 설명 펼침');
check((await page.locator('.glossary summary').allInnerTexts()).includes('부가가치세'), '용어 찾기');
await page.getByLabel('용어 찾기').fill('zzz');
check(await page.locator('.glossary').count() === 0, '용어 없음');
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
check(html.includes('<title>손익분기점 계산기 | 사장님 계산기</title>') && html.includes('rel="canonical" href="https://ceo365.netlify.app/calculators/break-even"'), '정적 메타');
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
check(await toss.locator('.header .brand').count() === 0 && await toss.locator('.header .toss-title').count() === 1, 'toss 자체 로고 중복 제거');
// 토스에서도 계산기 50종이 모두 결과를 낸다
for (const c of calculators) {
  await toss.goto(`http://localhost:4174/#/calculators/${c.slug}`);
  await toss.getByRole('button', { name: '예시 입력' }).click();
  check(await toss.locator('.result-main').count() === 1, `toss 결과 없음 ${c.slug}`);
  check(!/NaN|Infinity|undefined/.test(await toss.locator('main').innerText()), `toss 잘못된 값 ${c.slug}`);
  check(await toss.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `toss 가로 잘림 ${c.slug}`);
}
// 경로로 들어오면 해당 화면, 뒤로가기는 이전 화면
await toss.goto('http://localhost:4174/calculators/margin');
await toss.locator('.title').first().waitFor();
check(toss.url().endsWith('/#/calculators/margin'), `toss 경로 진입 ${toss.url()}`);
await toss.goto('http://localhost:4174/#/');
await toss.getByRole('link', { name: '용어설명 (가나다 순)' }).click();
await toss.goBack();
check(toss.url().endsWith('/#/'), 'toss 뒤로가기');

await browser.close();
await server.close();
await tossServer.close();
console.log(failures.length ? `실패 ${failures.length}건\n${[...new Set(failures)].slice(0, 40).join('\n')}` : `E2E 통과: 계산기 ${calculators.length}종 × 화면 3크기`);
process.exit(failures.length ? 1 : 0);
