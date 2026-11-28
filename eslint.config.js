const tsParser = require('@typescript-eslint/parser');
const tsPlugin = require('@typescript-eslint/eslint-plugin');
const reactPlugin = require('eslint-plugin-react');
const reactHooksPlugin = require('eslint-plugin-react-hooks');

module.exports = [
  {
    ignores: ['node_modules/**', 'android/**', 'ios/**', 'scripts/**', 'coverage/**'],
  },
  {
    files: ['src/**/*.{ts,tsx}', 'tests/**/*.{ts,tsx}'],
    languageOptions: {
      parser: tsParser,
      parserOptions: {
        ecmaVersion: 'latest',
        sourceType: 'module',
        ecmaFeatures: {
          jsx: true,
        },
      },
    },
    plugins: {
      '@typescript-eslint': tsPlugin,
      react: reactPlugin,
      'react-hooks': reactHooksPlugin,
    },
    rules: {
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      '@typescript-eslint/no-explicit-any': 'off',
      'react/react-in-jsx-scope': 'off',
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
    },
  },
  {
    files: ['src/features/**/screens/**/*.{ts,tsx}', 'src/features/**/repositories/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/mockTransport', '**/mockFixtures', '@/core/api/mockTransport', '@/core/api/mockFixtures'],
              message: 'Feature screens and repositories must not import mockTransport or mockFixtures directly.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/features/**/screens/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/mockTransport', '**/mockFixtures', '@/core/api/mockTransport', '@/core/api/mockFixtures', '@/core/api/client', '**/core/api/client', 'axios'],
              message: 'Feature screens must not call apiClient/axios or import mocks directly; use feature repositories and TanStack Query hooks.',
            },
          ],
        },
      ],
    },
  },
];
