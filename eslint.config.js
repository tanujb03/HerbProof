// Root config: lints files outside a package with its own config (e.g. packages/eslint-config).
// ESLint resolves the nearest eslint.config.js per file, so packages keep their own.
import { base } from '@herbproof/eslint-config/base';

export default base;
