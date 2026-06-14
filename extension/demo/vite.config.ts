import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Config isolada da demo (sem crxjs): serve a página standalone de visualização.
export default defineConfig({
  root: __dirname,
  plugins: [react()],
  server: { port: 5180, strictPort: true },
})
