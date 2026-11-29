import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react()],
    server: {
      proxy: {
        '/api': 'http://localhost:3000',
      },
    },
    define: {
      __API_BASE_URL__: JSON.stringify(env.API_BASE_URL || 'http://localhost:3000'),
    },
  }
})
