import { defineConfig } from 'vite'
import { resolve } from 'node:path'
import { crx } from '@crxjs/vite-plugin'
import react from '@vitejs/plugin-react'
import manifest from './manifest.json'

// Build da extensão: crxjs monta o MV3 a partir do manifest; react() habilita
// JSX/TSX. A config de testes fica em vitest.config.ts.
//
// IMPORTANTE: páginas que NÃO são entradas do manifest (offscreen e review são
// abertas dinamicamente / via web_accessible_resources) precisam ser declaradas
// como inputs do rollup; senão o html é copiado cru apontando para .ts/.tsx e o
// script nunca carrega no Chrome.
export default defineConfig({
  plugins: [crx({ manifest }), react()],
  build: {
    rollupOptions: {
      input: {
        review: resolve(__dirname, 'src/review/index.html'),
        settings: resolve(__dirname, 'src/settings/index.html'),
        offscreen: resolve(__dirname, 'src/offscreen/offscreen.html'),
        permission: resolve(__dirname, 'src/permission/index.html'),
      },
    },
  },
})
