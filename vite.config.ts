import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';

/** 토스 빌드: 확대 비활성화(검수 항목), 웹 검색·PWA 용 태그 제거 */
const tossHtml = (): Plugin => ({
  name: 'toss-html',
  transformIndexHtml: (html) =>
    html
      .replace('viewport-fit=cover', 'viewport-fit=cover, maximum-scale=1.0, user-scalable=no')
      .replace(/\s*<(link rel="(canonical|icon|apple-touch-icon)"|meta (property="og:|name="twitter:))[^>]*>/g, ''),
});

export default defineConfig(({ mode }) => {
  const toss = mode === 'toss';
  return {
    publicDir: toss ? false : 'public',
    build: { outDir: toss ? 'dist-toss' : 'dist' },
    plugins: [
      react(),
      toss
        ? tossHtml()
        : VitePWA({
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
  };
});
