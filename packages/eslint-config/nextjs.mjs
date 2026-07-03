// @ts-check
import globals from 'globals';

import { baseConfig } from './base.mjs';

/**
 * ESLint flat config for the Next.js web app.
 * Note: Next.js-specific rules (next/core-web-vitals) are layered in the app's
 * own eslint.config so the plugin resolves against the app's dependency tree.
 * @type {import('typescript-eslint').ConfigArray}
 */
export const nextjsConfig = [
  ...baseConfig,
  {
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
    rules: {
      'no-console': ['warn', { allow: ['warn', 'error'] }],
      '@typescript-eslint/no-misused-promises': [
        'error',
        { checksVoidReturn: { attributes: false } },
      ],
    },
  },
];

export default nextjsConfig;
