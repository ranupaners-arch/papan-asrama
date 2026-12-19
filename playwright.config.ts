import { defineConfig } from '@playwright/test'

// Dua server: demo (tanpa Supabase) di 5174, dan "asli" dengan URL palsu di 5175
// untuk memastikan gerbang login tampil. Tidak ada kunci sungguhan di sini.
export default defineConfig({
  testDir: 'e2e',
  timeout: 30_000,
  reporter: 'list',
  use: { baseURL: 'http://127.0.0.1:5174', channel: 'chromium' },
  webServer: [
    { command: 'npx vite --port 5174 --strictPort --host 127.0.0.1', url: 'http://127.0.0.1:5174', reuseExistingServer: true },
    {
      command: 'npx vite --port 5175 --strictPort --host 127.0.0.1',
      url: 'http://127.0.0.1:5175',
      reuseExistingServer: true,
      env: { VITE_SUPABASE_URL: 'http://127.0.0.1:9', VITE_SUPABASE_ANON_KEY: 'kunci-uji-bukan-rahasia' },
    },
  ],
})
