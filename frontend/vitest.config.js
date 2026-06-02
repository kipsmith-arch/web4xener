import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  test: {
      environment: 'happy-dom',
      globals: true,
      include: ['tests/**/*.test.js', 'tests/**/*.test.ts'],
      exclude: ['tests/deployability/**', 'node_modules/**'],
      testTimeout: 30000,
      hookTimeout: 30000,
    },
})
