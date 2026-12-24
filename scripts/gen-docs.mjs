// 코드의 계산 정의에서 docs/calculations.md 생성. 실행: node scripts/gen-docs.mjs
import { writeFileSync } from 'node:fs';
import { createServer } from 'vite';

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const { calculators, categories } = await vite.ssrLoadModule('/src/data/catalog.ts');
const { definitions } = await vite.ssrLoadModule('/src/calculators/index.ts');
const std = await vite.ssrLoadModule('/src/data/standards.ts');

const custom = {
  'food-cost': { formula: ['공급가액 = 판매가격(부가세 포함) ÷ 1.1', '재료 원가 = 실제 구매원가 ÷ (구매량 × 선택한 기준의 수율) × 투입량', '1인분 원가 = (식재료 + 양념류 + 소스·육수) ÷ 기준 인분', '원가율 = 1인분 원가 ÷ 공급가액 × 100', '권장 판매가 = 원가 ÷ 목표 원가율 × 1.1 (100·500·1,000원 올림)', '공헌이익 = 부가세 제외 순매출 − 식재료 원가 − 기타 변동비'], basis: ['일반과세자·판매가 부가세 포함 고정', '매입 부가세는 공제 가능하면 제외, 불가능하면 포함'] },
  'monthly-profit': { formula: ['영업이익 = 월매출 − 총운영비', '손익분기 매출 = 고정비 ÷ (1 − 변동비 ÷ 매출)', '하루 필요 고객 = 손익분기 일매출 ÷ 객단가 (올림)'], basis: ['변동비: 식재료비, 카드·배달 수수료, 로열티', '소득세·부가세 납부액, 대출 원금 제외. 감가상각비 포함'] },
};

let md = `# 계산식 및 데이터 기준\n\n> \`node scripts/gen-docs.mjs\` 로 생성합니다. 직접 수정하지 마세요. 기준 최종 업데이트: ${std.LAST_UPDATED}\n\n## 법정 기준\n\n| 항목 | ${std.YEARS.join(' | ')} |\n|---|${std.YEARS.map(() => '---').join('|')}|\n`;
const row = (label, f) => `| ${label} | ${std.YEARS.map((y) => f(std.standards[y])).join(' | ')} |\n`;
md += row('최저임금(원)', (s) => s.minimumWage.toLocaleString('ko-KR'));
md += row('국민연금 합계(%)', (s) => s.pension.total);
md += row('국민연금 기준소득월액 하한~상한(원)', (s) => `${s.pension.floor.toLocaleString('ko-KR')}~${s.pension.ceiling.toLocaleString('ko-KR')}`);
md += row('건강보험 합계(%)', (s) => s.health.total);
md += row('장기요양, 보수 대비(%)', (s) => s.longTermCareOfIncome);
md += row('고용보험 실업급여 합계(%)', (s) => s.employment.unemployment);
md += `\n- ${std.standards[2027].employment.note}\n- 국민연금 상·하한은 2026.7.~2027.6. 적용분입니다. 2027년 7월 전에 새 고시로 갱신해야 합니다. 2026년 상반기분 계산에는 직전 상·하한(40만~637만원)이 따로 반영되어 있지 않습니다.\n\n## 공식 출처\n\n`;
md += Object.values(std.sources).map((s) => `- [${s.name}](${encodeURI(s.url)}) — 적용: ${s.effective}`).join('\n');
md += `\n\n**확인 수준:** 2026-12-24에 웹 검색 결과(공식 기관 도메인)로 확인했습니다. 법령 원문 페이지는 자동 도구로 본문이 열리지 않아 조문을 직접 대조하지 못했습니다. 출시 전에 원문 대조를 권장합니다.\n\n## 계산기별 계산식\n`;
for (const cat of categories.filter((c) => c.id !== 'support')) {
  md += `\n### ${cat.name}\n`;
  for (const c of calculators.filter((x) => x.category === cat.id)) {
    const d = definitions[c.slug] ?? custom[c.slug];
    md += `\n#### ${c.name} (\`/calculators/${c.slug}\`)\n\n${[...d.formula, ...(d.basis ?? [])].map((f) => `- ${f}`).join('\n')}\n`;
  }
}
writeFileSync('docs/calculations.md', md);
await vite.close();
