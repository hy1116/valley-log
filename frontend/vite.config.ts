import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// In development the Spring Boot server runs on 18080; proxy API and WebSocket calls to it.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://localhost:18080',
      '/ws': { target: 'ws://localhost:18080', ws: true },
    },
  },
})
