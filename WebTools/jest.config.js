module.exports = {
    transform: {
      '^.+\\.tsx?$': [
        'ts-jest',
        {
          // Jest compiles tests to CommonJS. moduleResolution "bundler" is only
          // valid with an ES module setting, so tests keep the Node resolver.
          tsconfig: {
            module: 'commonjs',
            moduleResolution: 'node',
          },
        },
      ],
    },
    // The local Watchman binary aborts (missing libfmt), which stops Jest
    // before any tests run.
    watchman: false,
    testEnvironment: 'node',
    testRegex: '/tests/.*\\.(test|spec)?\\.(ts|tsx)$',
    moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json', 'node'],
    // Coverage (option A, report-only): measures files imported by tests.
    // No coverageThreshold: CI/reporting will not fail on %.
    // To switch to option B (include all source files, including untested), add:
    //   collectCoverageFrom: ['src/**/*.{ts,tsx}', '!src/**/*.d.ts'],
    // Then expect reported % to drop (many src files are currently untested) until tests are added.
    coverageReporters: ['text', 'lcov', 'json', 'clover', 'html']
  };