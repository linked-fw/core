/** @type {import('ts-jest/dist/types').JestConfigWithTsJest} */
module.exports = {
  preset: 'ts-jest/presets/default-esm',
  testEnvironment: 'node',
  rootDir: '.',
  roots: ['<rootDir>/src/tests'],
  testMatch: ['<rootDir>/src/tests/*.test.ts'],
  globalSetup: '<rootDir>/src/tests/global-setup.ts',
  // The prefix map core's tests assume (core registers none of its own).
  setupFiles: ['<rootDir>/src/tests/setup-prefixes.ts'],
  globalTeardown: '<rootDir>/src/tests/global-teardown.ts',
  // Adds a `[fuseki] live tests: …` count to every run's output.
  reporters: ['default', '<rootDir>/src/tests/fuseki-live-reporter.cjs'],
  extensionsToTreatAsEsm: ['.ts', '.tsx'],
  transform: {
    '^.+\\.(ts|tsx)$': [
      'ts-jest',
      {
        useESM: true,
        tsconfig: '<rootDir>/tsconfig.json',
      },
    ],
  },
  // Strip the `.js` extension from relative ESM imports so ts-jest resolves the
  // `.ts` source (NodeNext-style specifiers carry `.js`; jest maps back to src).
  moduleNameMapper: {
    '^(\\.{1,2}/.*)\\.js$': '$1',
    // Core's ontology modules import this one by its package specifier (for its client export
    // conditions); in the tests it is the source module, as a relative import would be.
    '^@_linked/core/ontology/loadOntologyFiles$': '<rootDir>/src/ontology/loadOntologyFiles.ts',
    // What imports core by its name: the published store the wire contract records
    // (`src/test-helpers/wire-contract/published`) and the contract's reference server.
    '^@_linked/core$': '<rootDir>/src/index.ts',
    '^@_linked/core/(.*)$': '<rootDir>/src/$1',
    '^@_linked/server-utils/utils/(.*)$': '<rootDir>/src/test-helpers/wire-contract/published/server-utils/$1.js',
  },
};
