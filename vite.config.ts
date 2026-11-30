import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Same port locally as in docker-compose.yml.
  server: { port: 3000, host: true },
  preview: { port: 3000, host: true },
  // recharts + supabase-js make a ~950 kB (≈280 kB gzip) bundle; expected for this app.
  build: { chunkSizeWarningLimit: 1200 },
})
