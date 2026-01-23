import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  // @ts-expect-error - Vite version mismatch between monorepo root and this package
  plugins: [react()],
  server: {
    port: 5173,
  },
})
