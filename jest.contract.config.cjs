/**
 * The wire contract alone (`npm run contract:update`): the same transform and prefixes as the test
 * suite, without the setup, teardown and reporter of the live store, so it never contacts one.
 */
const {globalSetup, globalTeardown, reporters, ...base} = require('./jest.config.cjs');

module.exports = {...base, testMatch: ['<rootDir>/src/tests/wire-contract.test.ts']};
