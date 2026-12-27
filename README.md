# 사장님 계산기 (CEO365)

**외식업 사장님을 위한 경영계산기** 소상공인·외식업용 경영 계산기 50종과 지원정보 안내.

## 실행
```bash
npm install
npm run dev
```

| 명령 | 내용 |
|---|---|
| `npm run build` | 웹(Netlify) 빌드: `dist/`, PWA, 계산기별 HTML, sitemap, robots |
| `npm run build:toss` | 토스 미니앱 번들 `toss/ceo365.ait` (처음 한 번 `npm --prefix toss install`) |
| `npm test` | 단위 테스트 |
| `npm run e2e` | 브라우저 점검 (두 빌드 후 실행, Playwright 필요) |

## 구조
| 경로 | 역할 |
|---|---|
| `src/calc/` | 계산 로직(화면과 분리) |
| `src/calculators/` | 계산기 정의(입력·계산·설명) |
| `src/data/` | 목록, 법정 요율, 지원정보 |
| `src/pages/`, `src/components/` | 화면 |
| `src/platform/` | 웹·토스 차이 |
| `src/lib/` | 기기 저장, 검색, 메타 |

새 계산기: `src/data/catalog.ts`에 항목을 추가하고 `src/calculators/`에 정의를 추가합니다.

## Netlify 배포
1. Netlify에서 **Add new site → Import an existing project → GitHub → ceo365** 선택 (설정은 `netlify.toml`에서 읽습니다).
2. **Site configuration → Change site name**에 `ceo365` 입력. 사용할 수 없으면 `ceo365-kr`, `sajangnim365` 등을 사용합니다.
3. canonical·sitemap 주소는 Netlify가 주는 `URL` 값을 따릅니다. 독립 도메인 연결 시 환경변수 `SITE_URL`을 설정하고 다시 배포합니다.
4. 검색 등록: Google Search Console, 네이버 서치어드바이저에 사이트를 추가하고 `/sitemap.xml`을 제출합니다.

## 문서
- [구현 현황과 테스트 결과](docs/status.md)
- [계산식·데이터 기준](docs/calculations.md)
- [앱인토스 출시 준비](docs/toss-release.md)

## 기준 갱신
`src/data/standards.ts`를 고치고 `changeHistory`에 기록한 뒤 `node scripts/gen-docs.mjs`와 `npm test`를 실행합니다.
