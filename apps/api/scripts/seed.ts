// pnpm --filter @herbproof/api seed — catalog + demo specs + the sandbox story (P48).
// Uses DATABASE_URL from the environment; rebuilds the shared sandbox to the finished story.
import '../src/modules/index.js';
import { prisma } from '../src/db/prisma.js';
import { rebuildSandbox } from '../src/modules/sandbox/service.js';

const to = process.argv.includes('--s0') ? 'S0' : 'FULL';
const ms = await rebuildSandbox(to);
console.log(`sandbox seeded to ${to} in ${String(ms)} ms`);
await prisma.$disconnect();
