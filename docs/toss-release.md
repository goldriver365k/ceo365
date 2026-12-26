# 앱인토스 출시 준비

## 완료
- `@apps-in-toss/web-framework` 3.13.0, `apps-in-toss.config.ts`
- `npm run build:toss` → `ceo365.ait` 생성 확인 (URL을 여는 방식이 아닌 번들 배포)
- 토스 빌드 분리: 해시 라우팅, PWA·검색용 태그 제거, 확대 비활성화, 자체 뒤로가기 버튼 제거, 라이트 모드
- 공유 `Share.sendMessage`, 복사 `Clipboard.setText`, 외부 링크 `openURL`, 하단 `SafeArea`

## 확인하지 못한 것 (토스 앱 실기기 필요)
- [ ] 시스템 뒤로가기: 하위 화면은 이전 화면으로, 첫 화면은 미니앱 종료
- [ ] 안전영역, 하단 메뉴 잘림, 키보드가 올라온 상태
- [ ] 복사(클립보드 권한), 공유, 외부 링크
- [ ] 앱 종료 후 즐겨찾기·기록 유지 (브라우저 저장소 사용. 유지되지 않으면 SDK `Storage`로 교체)
- [ ] 삭제 확인창(`confirm`) 동작
- [ ] 상단: 토스 내비게이션 바 아래의 자체 헤더(로고·설정)가 검수 기준에 맞는지

## 직접 진행해야 하는 절차
1. https://apps-in-toss.toss.im/ 에서 가입하고 워크스페이스를 만듭니다. 사업자 정보 등록과 약관 동의가 필요할 수 있습니다.
2. 미니앱 등록: 표시 이름 `사장님 계산기 – CEO365`, 앱 식별자(appName) `ceo365`, 로고 `docs/toss-app-logo-600.png`, 카테고리·소개문·고객센터 정보.
3. 등록된 식별자가 `ceo365`가 아니면 `apps-in-toss.config.ts`의 `appName`을 바꿉니다.
4. `npm run build:toss` 후 콘솔에 `ceo365.ait`를 업로드합니다(또는 `npx ait deploy`).
5. 콘솔의 QR로 토스 앱에서 위 항목을 테스트합니다.
6. [비게임 검수 체크리스트](https://developers-apps-in-toss.toss.im/checklist/app-nongame.md)를 확인하고 검수를 요청합니다.

## 광고
광고 코드는 넣지 않았습니다. 정책과 이용 자격 확인 후 `src/platform` 에서 추가합니다.
