import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './': Electron(file://)과 Tauri(tauri://, http://tauri.localhost) 양쪽에서 상대 경로로 로드한다.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { outDir: 'dist', emptyOutDir: true, target: 'es2022' },
  server: { port: 5173, strictPort: true },
});
