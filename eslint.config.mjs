// @ts-check
// Root ESLint flat config. Individual apps/packages provide their own
// eslint.config.mjs that imports from @gep/eslint-config. This root config
// lints stray top-level scripts and config files.
import { baseConfig } from './packages/eslint-config/base.mjs';

export default [
  {
    ignores: [
      'apps/**',
      'packages/**',
      '**/dist/**',
      '**/.next/**',
      '**/coverage/**',
      '**/node_modules/**',
    ],
  },
  ...baseConfig,
];
