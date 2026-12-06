import { configs as airbnb } from 'eslint-config-airbnb-extended/legacy';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';
import globals from 'globals';
import prettier from 'eslint-config-prettier';

// The new app in src/, outside src/legacy: strict TypeScript rules, formatting left to Prettier.
const NEW_CODE = ['src/**/*.{ts,tsx}'];
const LEGACY_CODE = ['src/legacy/**'];

const newCode = [
    ...tseslint.configs.strict.map((config) => ({ ...config, files: NEW_CODE, ignores: LEGACY_CODE })),
    {
        files: NEW_CODE,
        ignores: LEGACY_CODE,
        rules: {
            '@typescript-eslint/no-explicit-any': 'error',
            '@typescript-eslint/consistent-type-imports': 'error',
            'no-unused-vars': 'off',
            '@typescript-eslint/no-unused-vars': 'error',
            'react/jsx-props-no-spreading': 'off',
            'import/prefer-default-export': 'off',
            'react/require-default-props': 'off',
            // Function components: an inline handler is cheap and easier to read
            'react/jsx-no-bind': 'off',
            'lines-between-class-members': ['error', 'always', { exceptAfterSingleLine: true }],
            // for...of reads better than forEach with an early return
            'no-restricted-syntax': ['error', 'ForInStatement', 'LabeledStatement', 'WithStatement'],
            'no-restricted-imports': ['error', {
                paths: [{ name: 'axios', message: 'Use the query hooks of a feature, axios lives in src/api.' }],
                patterns: [{ group: ['**/legacy/**', 'app/*', 'shared/*', 'pages/*', 'widgets/*', 'features/*', 'entities/*'], message: 'Import new code with @/, the old pages only through @legacy.' }],
            }],
            // Styles come from the theme: no style props and no colours outside the tokens
            'react/forbid-dom-props': ['error', { forbid: ['style'] }],
            'react/forbid-component-props': ['error', { forbid: ['style'] }],
        },
    },
    {
        files: NEW_CODE,
        ignores: [...LEGACY_CODE, 'src/shared/theme/tokens.ts'],
        rules: {
            'no-restricted-syntax': ['error', 'ForInStatement', 'LabeledStatement', 'WithStatement', {
                selector: 'Literal[value=/^#[0-9a-fA-F]{3,8}$|rgba?\\(/]',
                message: 'Colours come from src/shared/theme/tokens.ts.',
            }],
        },
    },
    {
        files: ['src/api/**'],
        rules: { 'no-restricted-imports': 'off' },
    },
    { ...prettier, files: NEW_CODE, ignores: LEGACY_CODE },
    {
        files: NEW_CODE,
        ignores: LEGACY_CODE,
        rules: { 'max-len': 'off', 'react/jsx-indent': 'off', 'react/jsx-indent-props': 'off', indent: 'off' },
    },
];

export default [
    {
        ignores: ['build/**', 'node_modules/**', 'src/api/schema.d.ts'],
    },
    react.configs.flat.recommended,
    ...airbnb.react.recommended,
    {
        files: ['**/*.{ts,tsx}'],
        languageOptions: {
            parser: tseslint.parser,
        },
    },
    {
        plugins: {
            '@typescript-eslint': tseslint.plugin,
            'react-hooks': reactHooks,
        },
        languageOptions: {
            ecmaVersion: 'latest',
            sourceType: 'module',
            parserOptions: {
                ecmaFeatures: {
                    jsx: true,
                },
            },
            globals: {
                ...globals.browser,
                ...globals.vitest,
                __IS_DEV__: 'readonly',
            },
        },
        settings: {
            react: {
                version: 'detect',
            },
        },
        rules: {
            'react/jsx-indent': [2, 2],
            'react/jsx-indent-props': [2, 2],
            indent: [2, 2],
            'react/jsx-filename-extension': [2, { extensions: ['.js', '.jsx', '.tsx', '.ts'] }],
            'import/no-unresolved': 'off',
            'import/prefer-default-export': 'off',
            'no-unused-vars': 'warn',
            'react/require-default-props': 'off',
            'react/react-in-jsx-scope': 'off',
            'react/jsx-props-no-spreading': 'warn',
            'react/function-component-definition': 'off',
            'no-shadow': 'off',
            'import/extensions': 'off',
            'import/no-extraneous-dependencies': 'off',
            'no-underscore-dangle': 'off',
            'jsx-a11y/label-has-associated-control': 'off',
            'react-hooks/rules-of-hooks': 'error',
            'react-hooks/exhaustive-deps': 'warn',
            'max-len': ['error', { ignoreComments: true, code: 200 }],
        },
    },
    {
        files: ['**/*.{ts,tsx}'],
        rules: {
            // TypeScript checks the props where they are typed
            'react/prop-types': 'off',
            // Replaced by naming-convention, like in Airbnb's TypeScript config: our own names
            // are checked, the snake_case fields of the API (Python backend) are not
            camelcase: 'off',
            '@typescript-eslint/naming-convention': [
                'error',
                { selector: 'variable', format: ['camelCase', 'PascalCase', 'UPPER_CASE'] },
                { selector: 'function', format: ['camelCase', 'PascalCase'] },
                { selector: 'typeLike', format: ['PascalCase'] },
                // API fields that are destructured keep their name
                { selector: 'variable', modifiers: ['destructured'], format: null },
                // Global defined by Vite (vite.config.ts)
                { selector: 'variable', filter: { regex: '^__IS_DEV__$', match: true }, format: null },
            ],
        },
    },
    {
        files: ['vite.config.ts', 'config/**/*.ts', 'playwright.config.ts', 'e2e/**/*.ts'],
        languageOptions: {
            globals: globals.node,
        },
    },
    {
        files: ['e2e/**/*.ts'],
        rules: {
            // Playwright fixtures call `use`, which is not React's hook
            'react-hooks/rules-of-hooks': 'off',
        },
    },
    {
        rules: {
            // JSX is indented by react/jsx-indent. Airbnb leaves JSX out of indent; without that,
            // both rules fix the same lines differently and never agree.
            indent: [2, 2, {
                ignoredNodes: [
                    'JSXElement', 'JSXElement > *', 'JSXAttribute', 'JSXIdentifier', 'JSXNamespacedName',
                    'JSXMemberExpression', 'JSXSpreadAttribute', 'JSXExpressionContainer', 'JSXOpeningElement',
                    'JSXClosingElement', 'JSXFragment', 'JSXOpeningFragment', 'JSXClosingFragment', 'JSXText',
                    'JSXEmptyExpression', 'JSXSpreadChild',
                ],
            }],
            // Airbnb's ignore options, so long SVG paths, strings and URLs do not count
            'max-len': ['error', {
                code: 200,
                ignoreComments: true,
                ignoreUrls: true,
                ignoreStrings: true,
                ignoreTemplateLiterals: true,
                ignoreRegExpLiterals: true,
            }],
            // rel="noopener" is enough: the opened page cannot reach window.opener, and the sites and
            // file hosts we link to still get the Referer they get today (noreferrer would remove it)
            'react/jsx-no-target-blank': ['error', { allowReferrer: true, enforceDynamicLinks: 'always' }],
        },
    },
    ...newCode,
];
