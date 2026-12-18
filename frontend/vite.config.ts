import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// 개발할 때 Spring Boot 서버는 18080에서 돈다. API와 WebSocket 호출을 그쪽으로 넘긴다.
export default defineConfig({
  plugins: [react()],
  // 운영자 사이트(admin.html)는 별도 페이지이고, 전용 호스트에서만 내보낸다.
  build: { rollupOptions: { input: ['index.html', 'admin.html'] } },
  server: {
    proxy: {
      '/api': 'http://localhost:18080',
      '/manifest.json': 'http://localhost:18080',
      '/ws': { target: 'ws://localhost:18080', ws: true },
    },
  },
})
