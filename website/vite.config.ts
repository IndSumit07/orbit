import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const vercel = mode === 'vercel'
  const host = loadEnv(mode, '.', 'VERCEL_PROJECT_PRODUCTION_URL').VERCEL_PROJECT_PRODUCTION_URL
  const siteUrl = vercel && host ? 'https://' + host + '/' : 'https://indsumit07.github.io/orbit/'

  return {
    base: vercel ? '/' : '/orbit/',
    plugins: [
      react(),
      {
        name: 'orbit-site-metadata',
        transformIndexHtml: (html) => html.replaceAll('__SITE_URL__', siteUrl),
      },
    ],
    css: { postcss: { plugins: [] } },
  }
})
