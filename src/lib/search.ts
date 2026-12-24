import { calculators, categories, supportPages } from '../data/catalog';

export interface SearchItem { path: string; name: string; category: string; description: string; haystack: string; nameKey: string }

const norm = (s: string) => s.toLowerCase().replace(/[\s·ㆍ.\-]/g, '');
const catName = (id: string) => categories.find((c) => c.id === id)!.name;

const items: SearchItem[] = [
  ...calculators.map((c) => ({ path: `/calculators/${c.slug}`, name: c.name, category: catName(c.category), description: c.description, haystack: norm(`${c.name} ${c.keywords} ${catName(c.category)}`), nameKey: norm(c.name) })),
  ...supportPages.map((s) => ({ path: `/support/${s.slug}`, name: s.name, category: catName('support'), description: s.description, haystack: norm(`${s.name} ${s.keywords} 지원정보`), nameKey: norm(s.name) })),
];

export const search = (query: string): SearchItem[] => {
  const words = query.trim().split(/\s+/).map(norm).filter(Boolean);
  if (!words.length) return [];
  return items
    .filter((i) => words.every((w) => i.haystack.includes(w)))
    .sort((a, b) => Number(b.nameKey.includes(words[0])) - Number(a.nameKey.includes(words[0])));
};
