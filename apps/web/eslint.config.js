import { next } from '@herbproof/eslint-config/next';

export default [{ ignores: ['next-env.d.ts', '.next/**', '.playwright/**'] }, ...next];
