import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// base './' : GitHub Pages 하위 경로에서도 동작 / singlefile : dist/index.html 하나로 실행
// --mode store : 어린이용 스토어 앱. 온라인·채팅(Firebase) 모듈을 빈 모듈로 바꿔 넣는다
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [viteSingleFile()],
  resolve: { alias: mode === 'store' ? [{ find: /^\.\/net\/together$/, replacement: fileURLToPath(new URL('./src/net/together.offline.ts', import.meta.url)) }] : [] },
  build: { target: 'es2022', chunkSizeWarningLimit: 4000, assetsInlineLimit: 10_000_000 },
}));
