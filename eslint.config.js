import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';
import globals from 'globals';

const noMathRandom = {
  object: 'Math',
  property: 'random',
  message: 'Use the seeded Rng from src/core/util/rng.ts; Math.random breaks determinism.',
};

export default tseslint.config(
  { ignores: ['dist', 'coverage', 'node_modules', 'assets', 'public/assets', 'tools/assets'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    rules: {
      'no-restricted-properties': ['error', noMathRandom],
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
  {
    // The simulation must stay headless: no rendering engine, no DOM access from core.
    files: ['src/core/**/*.ts', 'src/assets/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['phaser', 'phaser/*', '**/game/**'],
              message: 'Core/assets must not depend on Phaser or the game layer.',
            },
          ],
        },
      ],
    },
  },
  prettier,
);
