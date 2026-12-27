import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';

// 웹(Netlify) 전용 설정. 토스 미니앱은 toss/vite.config.ts 에서 따로 빌드한다
export default defineConfig({
  build: { outDir: 'dist' },
  plugins: [
      react(),
      VitePWA({
            registerType: 'autoUpdate',
            includeAssets: ['icon.svg', 'favicon-32.png', 'apple-touch-icon.png'],
            manifest: {
              name: '사장님 계산기 | CEO365', short_name: '사장님 계산기', lang: 'ko', description: '외식업 사장님을 위한 경영계산기',
              theme_color: '#2563E2', background_color: '#F7F9FD', display: 'standalone', start_url: '/',
              icons: [
                { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
                { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
                { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
              ],
            },
            workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'], globIgnores: ['**/og.png', '**/*.subset.*.woff2'], navigateFallback: '/index.html',
              runtimeCaching: [{ urlPattern: /\.woff2$/, handler: 'CacheFirst', options: { cacheName: 'fonts', expiration: { maxEntries: 120 } } }] },
          }),
  ],
  test: { include: ['tests/**/*.test.ts'] },
});
