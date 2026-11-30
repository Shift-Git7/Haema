import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// 실행 모드에 맞는 환경 변수를 읽어 개발 서버와 API 주소를 설정합니다.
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
