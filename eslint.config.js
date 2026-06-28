import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist/', 'node_modules/', 'coverage/'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    // Constitution Principle I: the simulation core MUST stay DOM-free and MUST NOT
    // depend on render/input/ui/app. Enforced here so violations fail lint.
    files: ['src/sim/**/*.ts'],
    rules: {
      'no-restricted-globals': [
        'error',
        'window',
        'document',
        'performance',
        'navigator',
        'localStorage',
        'requestAnimationFrame',
      ],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            '**/render/**',
            '**/input/**',
            '**/ui/**',
            '**/app/**',
            '**/persistence/**',
          ],
        },
      ],
    },
  },
);
