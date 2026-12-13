import { defineConfig } from 'vitest/config'

// Tests that call real external services. Run on purpose with `npm run test:live`.
export default defineConfig({
  test: {
    include: ['tests/live/**/*.live.ts'],
    environment: 'node',
    fsModuleCache: false
  }
})
