import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import globals from 'globals';

export default tseslint.config(
  { ignores: ['dist/**', 'node_modules/**', '.design-source/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/ts/**/*.ts'],
    languageOptions: { globals: { ...globals.browser } },
  },
  {
    files: ['build/**/*.mjs', 'test/**/*.mjs'],
    languageOptions: { globals: { ...globals.node } },
  },
);
