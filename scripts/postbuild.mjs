// 계산기별 정적 HTML(고유 title·description·canonical·OG), sitemap.xml, robots.txt 생성
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { calculators, categories, supportPages } from '../src/data/catalog.ts';

const site = (process.env.SITE_URL || process.env.URL || 'https://ceo365.netlify.app').replace(/\/$/, '');
const template = readFileSync('dist/index.html', 'utf8').replaceAll('https://ceo365.netlify.app', site);
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

const pages = [
  ...calculators.map((c) => [`/calculators/${c.slug}`, c.name, c.description]),
  ...categories.map((c) => [`/category/${c.id}`, `${c.name} 계산기`, `사장님 계산기의 ${c.name} 도구 모음입니다.`]),
  ...supportPages.map((s) => [`/support/${s.slug}`, s.name, s.description]),
  ['/calculators', '전체 계산기', '소상공인·외식업 사장님을 위한 50가지 경영 계산기.'],
  ['/glossary', '용어설명', '계산기에서 쓰는 경영·세무·노무 용어를 가나다 순으로 풀이합니다.'],
  ['/standards', '계산 기준·출처', '최저임금, 4대보험, 세금 등 계산에 적용한 기준과 공식 출처입니다.'],
];

const set = (html, pattern, value) => html.replace(pattern, (_, a, b) => a + esc(value) + b);
for (const [path, name, description] of pages) {
  const title = `${name} | 사장님 계산기`;
  let html = template.replace(/<title>.*?<\/title>/, `<title>${esc(title)}</title>`);
  html = set(html, /(<meta name="description" content=")[^"]*(")/, description);
  html = set(html, /(<meta property="og:title" content=")[^"]*(")/, title);
  html = set(html, /(<meta property="og:description" content=")[^"]*(")/, description);
  html = set(html, /(<meta property="og:url" content=")[^"]*(")/, site + path);
  html = set(html, /(<link rel="canonical" href=")[^"]*(")/, site + path);
  // JavaScript 를 실행하지 않는 검색로봇용 본문
  html = html.replace('<div id="root"></div>', `<div id="root"><h1>${esc(name)}</h1><p>${esc(description)}</p><a href="/">사장님 계산기 홈</a></div>`);
  mkdirSync(`dist${path.slice(0, path.lastIndexOf('/'))}`, { recursive: true });
  writeFileSync(`dist${path}.html`, html);
}
writeFileSync('dist/index.html', template);

const urls = ['/', ...pages.map(([p]) => p)].map((p) => `  <url><loc>${site}${p}</loc></url>`).join('\n');
writeFileSync('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
writeFileSync('dist/robots.txt', `User-agent: *\nAllow: /\nSitemap: ${site}/sitemap.xml\n`);
console.log(`postbuild: ${pages.length} pages, site=${site}`);
