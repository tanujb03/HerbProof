import { RuleTester } from 'eslint';
import { describe, it } from 'vitest';

import { noRawColors } from './no-raw-colors.js';

RuleTester.describe = describe;
RuleTester.it = it;

new RuleTester({ languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } } }).run(
  'no-raw-colors',
  noRawColors,
  {
    valid: [
      "const style = { color: 'var(--fg)' };",
      'const c = <div className="bg-bg-card text-fg-muted border-border" />;',
      "const id = 'LOT-2026-000123';",
      "const anchor = '#section';", // not 3–8 hex digits only
      'const c = <div className="bg-lime text-ink bg-stone border-saffron" />;', // Specimen tokens
    ],
    invalid: [
      { code: "const style = { color: '#fff' };", errors: [{ messageId: 'raw' }] },
      { code: "const s = { background: 'rgba(17,17,18,0.5)' };", errors: [{ messageId: 'raw' }] },
      {
        code: 'const c = <div style={{ color: "hsl(10 20% 30%)" }} />;',
        errors: [{ messageId: 'raw' }],
      },
      { code: 'const c = <div className="bg-[#D2FF00]" />;', errors: [{ messageId: 'raw' }] },
      { code: 'const t = `border: 1px solid #CFCBBF`;', errors: [{ messageId: 'raw' }] },
      { code: 'const c = <div className="bg-black/10" />;', errors: [{ messageId: 'raw' }] },
      {
        code: 'const c = <div className="text-zinc-500 hover:bg-lime-300" />;',
        errors: [{ messageId: 'raw' }],
      },
    ],
  },
);
