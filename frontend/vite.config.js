import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
  plugins: [vue()],
  base: '/client/',
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  },
  test: {
    environment: 'happy-dom'
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://comparador_seguro_coches.test',
        changeOrigin: true
      }
    }
  }
})
