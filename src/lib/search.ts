import { calculators, categories, supportPages } from '../data/catalog';

export interface SearchItem { path: string; slug: string; kind: 'calc' | 'support'; name: string; category: string; description: string; haystack: string; nameKey: string; initials: string[]; tokens: string[] }

const norm = (s: string) => s.toLowerCase().replace(/[\s·ㆍ.\-]/g, '');
const catName = (id: string) => categories.find((c) => c.id === id)!.name;

/** 한글 초성: 가 → ㄱ */
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const initialsOf = (s: string) => [...s].map((ch) => {
  const code = ch.charCodeAt(0) - 0xac00;
  return code >= 0 && code < 11172 ? CHO[Math.floor(code / 588)] : ch;
}).join('');
const isInitials = (w: string) => /^[ㄱ-ㅎ]+$/.test(w);

/** 자주 쓰는 줄임말·오타 → 검색어 */
const ALIASES: Record<string, string> = {
  종소세: '종합소득세', 부가새: '부가세', 부과세: '부가세', 부가치세: '부가가치세', 원천세: '원천징수',
  사대보험: '4대보험', 주휴: '주휴수당', 퇴직굼: '퇴직금', 인근비: '인건비', 월새: '월세', 손익분기점: '손익분기',
};

const build = (path: string, slug: string, kind: SearchItem['kind'], name: string, category: string, description: string, keywords: string): SearchItem => {
  const all = `${name} ${keywords} ${category}`;
  const tokens = all.split(/[\s·,]+/).map(norm).filter((t) => t.length >= 2);
  return { path, slug, kind, name, category, description, haystack: norm(all), nameKey: norm(name), tokens, initials: [norm(name.replace(/ ?계산기$/, '')), ...tokens.filter((t) => t !== '계산기')].map(initialsOf) };
};

const items: SearchItem[] = [
  ...calculators.map((c) => build(`/calculators/${c.slug}`, c.slug, 'calc', c.name, catName(c.category), c.description, c.keywords)),
  ...supportPages.map((s) => build(`/support/${s.slug}`, s.slug, 'support', s.name, catName('support'), s.description, `${s.keywords} 지원정보`)),
];

/** 글자 하나 차이(바꾸기·빼기·더하기)까지 같은 말로 본다 */
const near = (a: string, b: string) => {
  if (Math.abs(a.length - b.length) > 1 || a.length < 2) return false;
  let i = 0; let j = 0; let diff = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++diff > 1) return false;
    if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
  }
  return diff + (a.length - i) + (b.length - j) <= 1;
};

const matches = (i: SearchItem, w: string, fuzzy: boolean) =>
  isInitials(w) ? i.initials.some((t) => t.includes(w)) : i.haystack.includes(w) || (fuzzy && i.tokens.some((t) => near(w, t) || (t.length > w.length && near(w, t.slice(0, w.length)))));

/** 이름에 든 검색어가 많을수록, 이름이 검색어로 시작할수록 위로 */
const score = (i: SearchItem, words: string[]) =>
  words.reduce((s, w) => s + (isInitials(w) ? (i.initials[0].includes(w) ? 2 : 0) : i.nameKey.includes(w) ? 2 : 0), 0) + (i.nameKey.startsWith(words[0]) ? 1 : 0);

export const search = (query: string): SearchItem[] => {
  const words = query.trim().split(/\s+/).map(norm).filter(Boolean).map((w) => (ALIASES[w] ? norm(ALIASES[w]) : w));
  if (!words.length) return [];
  const run = (fuzzy: boolean) => items.filter((i) => words.every((w) => matches(i, w, fuzzy)));
  const exact = run(false);
  const found = exact.length ? exact : run(true);
  return found.map((i, n) => ({ i, n, s: score(i, words) })).sort((a, b) => b.s - a.s || a.n - b.n).map((x) => x.i);
};
