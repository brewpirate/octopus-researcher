import { defineConfig } from 'vitest/config'

// Test + coverage config. `check:all` (scripts/gate.ts) runs `vitest run --coverage`,
// so the coverage reporters + floor below are what the gate and CI enforce.
// `json-summary` writes coverage/coverage-summary.json, which the CI reviewer reads.
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts', 'eval/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary'],
      // Cover the pure logic that unit tests own. Entrypoints, the server, the
      // Tavily adapter, agents, and dev scripts are exercised by live smoke runs
      // (not unit tests), so they are excluded from the unit-coverage floor rather
      // than counted as untested.
      include: ['src/mastra/**/*.ts', 'eval/*.ts'],
      exclude: [
        '**/*.test.ts',
        'src/mastra/index.ts',
        'src/mastra/server/**',
        'src/mastra/agents/**',
        'src/mastra/tools/retrieval.tavily.ts',
        'src/mastra/tools/retrieval.fixture.ts',
        'eval/benchmark.ts',
        'eval/harness.ts',
        'eval/experiment.ts',
        'eval/seed-langfuse.ts',
        'eval/seed-simpleqa.ts',
      ],
      // Starting floor — set to hold current green and ratchet upward as the
      // suite grows. Tune the numbers as coverage of the logic layer increases.
      thresholds: {
        lines: 70,
        functions: 70,
        statements: 70,
        branches: 70,
      },
    },
  },
})
