// 공식 기관 안내 경로만 담는다. 개별 공고를 추가할 때는 원문의 공고일·신청기간을 그대로 옮긴다.
export const SUPPORT_CHECKED = '2026-12-24';

export interface SupportItem { title: string; summary: string; source: string; announced: string; period: string; url: string }

const always = { announced: '상시 안내 (개별 공고마다 다름)', period: '개별 공고 확인' };
const bizinfo: SupportItem = { title: '기업마당', summary: '중앙부처·지자체·공공기관의 지원사업 공고를 모아 검색할 수 있습니다.', source: '기업마당(bizinfo.go.kr)', ...always, url: 'https://www.bizinfo.go.kr/' };
const semas: SupportItem = { title: '소상공인시장진흥공단', summary: '소상공인 지원사업(자금·교육·컨설팅·판로) 안내를 제공합니다.', source: '소상공인시장진흥공단', ...always, url: 'https://www.semas.or.kr/' };

export const supportInfo: Record<string, SupportItem[]> = {
  government: [bizinfo, semas],
  'policy-loan': [
    { title: '소상공인정책자금 신청', summary: '정책자금 융자 공고 확인과 온라인 신청을 하는 곳입니다. 2027년 세부 공고는 이 앱의 확인일 기준으로 확인하지 못했습니다.', source: '소상공인시장진흥공단', ...always, url: 'https://ols.semas.or.kr/' },
    { title: '2026년 소상공인 정책자금 융자사업 공고 (참고)', summary: '2026년도 공고입니다. 예산 소진·변경 공고로 조건이 달라졌거나 접수가 끝났을 수 있습니다.', source: '중소벤처기업부 공고 제2025-656호 / 기업마당', announced: '2025-12-29', period: '2026-01-05부터 (마감 여부는 원문 확인)', url: 'https://www.bizinfo.go.kr/web/lay1/bbs/S1T122C128/AS/74/view.do?pblancId=PBLN_000000000117021' },
  ],
  employment: [{ title: '고용24', summary: '고용장려금·지원금 안내와 신청을 할 수 있는 고용노동부 통합 서비스입니다.', source: '고용노동부 고용24', ...always, url: 'https://www.work24.go.kr/' }],
  startup: [{ title: 'K-Startup 창업지원포털', summary: '예비창업자·창업기업 대상 지원사업 공고를 확인할 수 있습니다.', source: '창업진흥원 K-Startup', ...always, url: 'https://www.k-startup.go.kr/' }, bizinfo],
  education: [semas, { title: '소상공인24', summary: '소상공인 교육·컨설팅 등 지원사업 신청 서비스입니다.', source: '소상공인24', ...always, url: 'https://www.sbiz24.kr/' }],
};
