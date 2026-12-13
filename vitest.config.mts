import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'],
    environment: 'node',
    // The file-system transform cache does not notice new files matched by import.meta.glob
    // (such as a new migration), so tests could run against a stale schema. The suite is small.
    fsModuleCache: false
  }
})
