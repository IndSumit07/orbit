import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  base: '/orbit/',
  plugins: [react()],
  css: { postcss: { plugins: [] } },
})
