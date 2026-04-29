import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  // Реальный Go API сейчас на поддомене (пути /auth/login, /functions/v1/... без префикса /api).
  // skillpass.kz/api/... на проде отдаёт 405 — не использовать как proxy target без отдельной настройки nginx.
  const devApiProxy = (env.VITE_DEV_API_PROXY || 'https://api.skillpass.kz').replace(
    /\/$/,
    '',
  )
  // Убрать префикс /api из пути при прокси (локально fetch идёт на /api/auth/login → upstream /auth/login).
  // Выключить (false): только если reverse-proxy на целевом хосте принимает именно /api/... (как в MWP/nginx.conf).
  const stripApiPrefix =
    env.VITE_DEV_API_PROXY_STRIP_PREFIX !== 'false' &&
    env.VITE_DEV_API_PROXY_STRIP_PREFIX !== '0'

  return {
    plugins: [react()],

    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },

    server: {
      port: 3000,
      open: true,
      proxy: {
        '/api': {
          target: devApiProxy,
          changeOrigin: true,
          secure: true,
          ...(stripApiPrefix
            ? { rewrite: (p: string) => p.replace(/^\/api/, '') }
            : {}),
        },
      },
    },

    // ⚠️ ВАЖНО: настройки для корректной сборки на хостинге
    base: '/', // обязательно! если сайт в корне домена
    build: {
      outDir: 'dist',      // куда собирать проект
      assetsDir: 'assets', // где хранить js/css
    },
  }
})
