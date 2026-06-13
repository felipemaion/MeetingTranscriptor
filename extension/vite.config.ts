import { defineConfig } from 'vite'
import { crx } from '@crxjs/vite-plugin'
import react from '@vitejs/plugin-react'
import manifest from './manifest.json'

// Build da extensão: crxjs monta o MV3 a partir do manifest; react() habilita
// JSX/TSX da página de revisão. A configuração de testes fica em vitest.config.ts.
export default defineConfig({
  plugins: [crx({ manifest }), react()],
})
