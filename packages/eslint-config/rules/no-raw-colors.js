// herbproof/no-raw-colors (P50, DS §2): colours come from tokens only. Flags hex colours, rgb(),
// rgba() and hsl() in string literals, template literals and JSX attribute strings, and Tailwind
// arbitrary colours such as `bg-[#fff]` / `text-[rgb(…)]`. Visible JSX text is not styling and
// isn't checked. The web config scopes it to
// apps/web/src/** except styles/tokens.css and src/three/** (3D reads token values at runtime).
const RAW = /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(|\[(#|rgb)/;
// Tailwind's default palette (bg-black, text-zinc-500, …): switched off in globals.css, flagged here too.
const PALETTE =
  /\b(?:bg|text|border|ring|fill|stroke|from|to|via|outline|decoration|divide|placeholder|shadow|accent|caret)-(?:black|white|(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3})\b/;

/** @type {import('eslint').Rule.RuleModule} */
export const noRawColors = {
  meta: {
    type: 'problem',
    docs: { description: 'Use design tokens instead of raw colours (DS §2).' },
    messages: {
      raw: 'Raw colour "{{value}}": use a design token (e.g. bg-bg-card, text-fg-muted, var(--…)).',
    },
    schema: [],
  },
  create(context) {
    const check = (node, text) => {
      const m = RAW.exec(text) ?? PALETTE.exec(text);
      if (m) context.report({ node, messageId: 'raw', data: { value: m[0] } });
    };
    return {
      Literal(node) {
        if (typeof node.value === 'string') check(node, node.value);
      },
      TemplateElement(node) {
        check(node, node.value.raw);
      },
    };
  },
};

export const herbproofPlugin = { rules: { 'no-raw-colors': noRawColors } };
