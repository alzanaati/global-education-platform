// @ts-check
import globals from 'globals';

import { baseConfig } from './base.mjs';

/**
 * ESLint flat config for NestJS services.
 * @type {import('typescript-eslint').ConfigArray}
 */
export const nestjsConfig = [
  ...baseConfig,
  {
    languageOptions: {
      globals: {
        ...globals.node,
        ...globals.jest,
      },
    },
    rules: {
      // Nest relies heavily on decorators and DI; relax a few rules.
      '@typescript-eslint/no-extraneous-class': 'off',
      '@typescript-eslint/interface-name-prefix': 'off',
      '@typescript-eslint/explicit-function-return-type': 'off',
      '@typescript-eslint/explicit-module-boundary-types': 'off',
    },
  },
];

export default nestjsConfig;
