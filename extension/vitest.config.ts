import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// Config única de testes para a extensão inteira: cobre os testes do
// extension (captura, .ts) e os da review-ui (React, .tsx). react() habilita
// JSX; setup.ts traz os matchers do @testing-library/jest-dom.
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/**/*.test.{ts,tsx}'],
  },
})
