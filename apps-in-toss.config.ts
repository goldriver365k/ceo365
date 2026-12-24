import { defineConfig } from '@apps-in-toss/web-framework/config';

export default defineConfig({
  // TODO: 앱인토스 콘솔에 등록한 앱 식별자와 정확히 같아야 업로드됩니다.
  appName: 'ceo365',
  permissions: [{ name: 'clipboard', access: 'write' }],
  navigationBar: { withBackButton: true, withHomeButton: true },
  webBundleDir: 'dist-toss',
});
