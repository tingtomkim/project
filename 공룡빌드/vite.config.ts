import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// base './' : GitHub Pages 하위 경로에서도 동작
// singlefile : dist/index.html 하나만 더블클릭해도 실행(서버 불필요)
export default defineConfig({
  base: './',
  plugins: [react(), viteSingleFile()],
  build: { target: 'es2022', chunkSizeWarningLimit: 4000 },
});
