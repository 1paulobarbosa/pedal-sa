import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['**/node_modules/**', '.cache/**', 'dist/**', 'build/**', 'apps/plugin/build/**'] },
  js.configs.recommended,
  {
    files: ['**/*.ts'],
    extends: [tseslint.configs.strict],
    languageOptions: { globals: globals.node },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/ban-ts-comment': ['error', { 'ts-expect-error': 'allow-with-description' }],
    },
  },
  {
    files: ['**/*.mjs'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['apps/bridge/public/**/*.js'],
    languageOptions: { globals: globals.browser, sourceType: 'module' },
  },
  // The environment is read in one place: the config file.
  {
    files: ['apps/bridge/src/**/*.ts'],
    ignores: ['apps/bridge/src/config.ts'],
    rules: {
      'no-restricted-properties': [
        'error',
        { object: 'process', property: 'env', message: 'Read the environment only in src/config.ts.' },
      ],
    },
  },
  // The domain is pure: no I/O, no Node modules, no outer layers.
  {
    files: ['apps/bridge/src/domain/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['node:*'], message: 'The domain does no I/O.' },
            {
              group: ['../*', '!../domain/*'],
              message: 'The domain imports only the domain.',
            },
          ],
        },
      ],
    },
  },
  // Sources, outputs and http talk to the domain, never to each other.
  ...['sources', 'outputs', 'http'].map((layer) => ({
    files: [`apps/bridge/src/${layer}/**/*.ts`],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: ['sources', 'outputs', 'http']
            .filter((other) => other !== layer)
            .map((other) => ({ group: [`../${other}/*`], message: `${layer} does not import ${other}.` })),
        },
      ],
    },
  })),
);
