import { calculators, categories, supportPages } from '../data/catalog';
import { isToss } from '../platform';

const BRAND = '사장님 계산기';

export const pageMeta = (path: string): [title: string, description: string] => {
  const [, a, b] = path.split('/');
  const calc = a === 'calculators' && calculators.find((c) => c.slug === b);
  if (calc) return [`${calc.name} | ${BRAND}`, calc.description];
  const sup = a === 'support' && supportPages.find((s) => s.slug === b);
  if (sup) return [`${sup.name} | ${BRAND}`, sup.description];
  const cat = a === 'category' && categories.find((c) => c.id === b);
  if (cat) return [`${cat.name} 계산기 | ${BRAND}`, `${BRAND}의 ${cat.name} 도구 모음입니다.`];
  if (a === 'menus') return [`저장한 메뉴 | ${BRAND}`, '저장한 판매메뉴의 원가율과 공헌이익을 비교합니다.'];
  if (a === 'ingredients') return [`식재료 단가·소스 관리 | ${BRAND}`, '식재료 단가와 직접 만든 소스·육수의 원가를 관리합니다.'];
  if (a === 'calculators') return [`전체 계산기 | ${BRAND}`, '소상공인·외식업 사장님을 위한 50가지 경영 계산기.'];
  if (a === 'glossary') return [`용어설명 | ${BRAND}`, '계산기에서 쓰는 경영·세무·노무 용어를 가나다 순으로 풀이합니다.'];
  if (a === 'standards') return [`계산 기준·출처 | ${BRAND}`, '최저임금, 4대보험, 세금 등 계산에 적용한 기준과 공식 출처입니다.'];
  return [`${BRAND} – 외식업 사장님을 위한 경영계산기 | CEO365`, '사장님의 숫자가 매장의 경쟁력입니다. 메뉴 원가, 인건비, 손익분기점, 배달 마진을 계산하는 외식업 사장님을 위한 경영계산기.'];
};

export const applyMeta = (path: string) => {
  const [title, description] = pageMeta(path);
  document.title = title;
  if (isToss) return;
  const url = (import.meta.env.VITE_SITE_URL || location.origin) + path;
  document.querySelector('meta[name="description"]')?.setAttribute('content', description);
  document.querySelector('link[rel="canonical"]')?.setAttribute('href', url);
  document.querySelector('meta[property="og:title"]')?.setAttribute('content', title);
  document.querySelector('meta[property="og:description"]')?.setAttribute('content', description);
  document.querySelector('meta[property="og:url"]')?.setAttribute('content', url);
};
