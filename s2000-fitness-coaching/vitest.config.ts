import path from 'node:path'
import { defineConfig } from 'vitest/config'

// Unit tests cover the plain TypeScript in src/lib (no React Native in them), so they run in Node.
export default defineConfig({
  resolve: {
    alias: [
      { find: /^@\/types\/(.*)$/, replacement: path.resolve(__dirname, '../frontend/src/types/$1') },
      // The website's plain helpers the app shares (each listed in tsconfig.json too); they import nothing from node_modules.
      { find: /^@\/shared\/(calculators|password|workoutStats|monthlyTrend|bodyMetrics|exerciseProgress|setTone|memberMonth|weekSummary|legalTemplates|setSystemDrafts)$/, replacement: path.resolve(__dirname, '../frontend/src/lib/$1.ts') },
      { find: /^@\/(.*)$/, replacement: path.resolve(__dirname, 'src/$1') },
    ],
  },
  test: { include: ['src/**/*.test.ts'], environment: 'node' },
})
