import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import createNextIntlPlugin from 'next-intl/plugin';

import type { NextConfig } from 'next';

// One `.env` at the repo root for both apps; real environment variables win (Vercel sets them).
const rootEnvFile = fileURLToPath(new URL('../../.env', import.meta.url));
if (existsSync(rootEnvFile)) {
  process.loadEnvFile(rootEnvFile);
}

const API_ORIGIN = process.env.API_ORIGIN ?? 'http://localhost:4000';

const nextConfig: NextConfig = {
  // Same-origin API (SDD §6.2): the browser only talks to this domain.
  rewrites() {
    return Promise.resolve([{ source: '/api/:path*', destination: `${API_ORIGIN}/api/:path*` }]);
  },
  typedRoutes: true,
  // We keep agent guidance in CLAUDE.md; don't let `next dev` write AGENTS.md.
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
  images: {
    formats: ['image/avif', 'image/webp'],
  },
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

const withNextIntl = createNextIntlPlugin('./src/lib/i18n/request.ts');

export default withNextIntl(nextConfig);
