// Flat config for the Next.js app: base + Next + React hooks.
import nextPlugin from '@next/eslint-plugin-next';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

import { base } from './base.js';
import { herbproofPlugin } from './rules/no-raw-colors.js';

/** @type {import('eslint').Linter.Config[]} */
export const next = [
  ...base,
  {
    languageOptions: {
      globals: { ...globals.browser },
    },
    plugins: {
      '@next/next': nextPlugin,
      'react-hooks': reactHooks,
    },
    rules: {
      ...nextPlugin.configs.recommended.rules,
      ...nextPlugin.configs['core-web-vitals'].rules,
      ...reactHooks.configs.recommended.rules,
    },
  },
  {
    // DS §2: tokens only. 3D materials read token values at runtime (P87), so src/three is exempt.
    files: ['src/**/*.{ts,tsx,js,jsx}'],
    ignores: ['src/three/**'],
    plugins: { herbproof: herbproofPlugin },
    rules: { 'herbproof/no-raw-colors': 'error' },
  },
];

export default next;
