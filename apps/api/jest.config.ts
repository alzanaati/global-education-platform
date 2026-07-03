import { type Config } from 'jest';

/** Unit-test configuration for src spec files. */
const config: Config = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: 'src',
  testRegex: '.*\\.spec\\.ts$',
  transform: {
    '^.+\\.ts$': ['ts-jest', { tsconfig: '<rootDir>/../tsconfig.json' }],
  },
  moduleNameMapper: {
    // Resolve the shared ESM package to its TS source so ts-jest compiles it
    // as CommonJS (the package ships no `require` export condition).
    '^@gep/types$': '<rootDir>/../../../packages/types/src/index.ts',
    '^@/(.*)$': '<rootDir>/$1',
    // Strip NodeNext-style `.js` extensions from relative imports so they
    // resolve to the corresponding `.ts` source under ts-jest.
    '^(\\.{1,2}/.*)\\.js$': '$1',
  },
  collectCoverageFrom: ['**/*.(t|j)s', '!**/*.module.ts', '!**/main.ts'],
  coverageDirectory: '../coverage',
  testEnvironment: 'node',
  clearMocks: true,
};

export default config;
