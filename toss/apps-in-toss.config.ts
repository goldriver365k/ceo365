import { defineConfig } from '@apps-in-toss/web-framework/config';

export default defineConfig({
  // 앱인토스 콘솔에 등록한 앱 ID(appName)와 정확히 같아야 업로드됩니다.
  appName: 'ceo365',
  // 결과 복사에만 사용
  permissions: [{ name: 'clipboard', access: 'write' }],
  // 상단은 토스 공통 내비게이션 바(뒤로가기·홈·더보기·닫기)를 사용
  navigationBar: { withBackButton: true, withHomeButton: true },
  webBundleDir: 'dist',
});
