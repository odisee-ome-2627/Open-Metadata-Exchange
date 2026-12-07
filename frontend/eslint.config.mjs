import js from '@eslint/js';
import eslintReact from '@eslint-react/eslint-plugin';
import prettier from 'eslint-config-prettier';
import { defineConfig, globalIgnores } from 'eslint/config';
import { createTypeScriptImportResolver } from 'eslint-import-resolver-typescript';
import importX from 'eslint-plugin-import-x';
import jsxA11y from 'eslint-plugin-jsx-a11y-x';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// The new app: everything in src/ outside src/legacy.
const NEW_CODE = ['src/**/*.{ts,tsx}'];
const LEGACY_CODE = ['src/legacy/**'];
const NODE_CODE = ['vite.config.ts', 'playwright.config.ts', 'e2e/**/*.ts'];

// Styles come from the theme: no style prop and no colour outside the tokens.
const NO_STYLE_PROP = {
  selector: "JSXAttribute[name.name='style']",
  message: 'Style with the sx prop and the theme, not with style.',
};
const NO_COLOUR = {
  selector: 'Literal[value=/^#[0-9a-fA-F]{3,8}$|^rgba?\\(/]',
  message: 'Colours come from src/shared/theme/tokens.ts.',
};

export default defineConfig([
  globalIgnores(['build/', 'e2e/results/', 'src/api/schema.d.ts']),

  {
    files: NEW_CODE,
    ignores: LEGACY_CODE,
    extends: [
      js.configs.recommended,
      tseslint.configs.strict,
      eslintReact.configs['recommended-typescript'],
      reactHooks.configs.flat['recommended-latest'],
      jsxA11y.configs.recommended,
      importX.flatConfigs.recommended,
      importX.flatConfigs.typescript,
    ],
    languageOptions: { globals: globals.browser },
    settings: { 'import-x/resolver-next': [createTypeScriptImportResolver()] },
    rules: {
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/naming-convention': [
        'error',
        { selector: 'variable', format: ['camelCase', 'PascalCase', 'UPPER_CASE'] },
        { selector: 'function', format: ['camelCase', 'PascalCase'] },
        { selector: 'typeLike', format: ['PascalCase'] },
        // The snake_case fields of the API keep their name
        { selector: 'variable', modifiers: ['destructured'], format: null },
      ],
      'import-x/order': [
        'error',
        {
          groups: ['builtin', 'external', 'internal', 'parent', 'sibling', 'index'],
          pathGroups: [{ pattern: '@/**', group: 'internal' }],
          alphabetize: { order: 'asc', caseInsensitive: true },
        },
      ],
      // @legacy is declared in src/legacy.d.ts and resolved by Vite
      'import-x/no-unresolved': ['error', { ignore: ['^@legacy$'] }],
      'no-restricted-imports': [
        'error',
        {
          paths: [{ name: 'axios', message: 'Use the query hooks of a feature, axios lives in src/api.' }],
          patterns: [
            {
              group: ['**/legacy/**', 'app/*', 'shared/*', 'pages/*', 'widgets/*', 'features/*', 'entities/*'],
              message: 'Import new code with @/, the old pages only through @legacy.',
            },
          ],
        },
      ],
      'no-restricted-syntax': ['error', NO_STYLE_PROP, NO_COLOUR],
    },
  },
  {
    // Constants that Vite defines keep the __NAME__ form
    files: ['src/globals.d.ts'],
    rules: { '@typescript-eslint/naming-convention': 'off' },
  },
  {
    files: ['src/shared/theme/tokens.ts'],
    rules: { 'no-restricted-syntax': ['error', NO_STYLE_PROP] },
  },
  {
    files: ['src/api/**'],
    rules: { 'no-restricted-imports': 'off' },
  },
  { ...prettier, files: NEW_CODE, ignores: LEGACY_CODE },

  // The pages of today: only the rules that catch real bugs, until each page is rebuilt.
  {
    files: ['src/legacy/**/*.{ts,tsx}'],
    languageOptions: { parser: tseslint.parser, globals: globals.browser },
    plugins: { 'react-hooks': reactHooks },
    rules: { 'react-hooks/rules-of-hooks': 'error' },
  },

  {
    files: NODE_CODE,
    extends: [js.configs.recommended, tseslint.configs.recommended],
    languageOptions: { globals: globals.node },
  },
]);
