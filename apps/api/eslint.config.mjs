import { nestjsConfig } from '@gep/eslint-config/nestjs';

export default [
  ...nestjsConfig,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
];
