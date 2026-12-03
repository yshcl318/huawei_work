import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Vite 构建配置
// - dev server 端口 5173
// - /api 代理转发到后端 API 网关 (http://localhost:3000)，避免开发环境跨域
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    open: true,
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true
      }
    }
  },
  resolve: {
    alias: {
      '@': '/src'
    }
  }
})