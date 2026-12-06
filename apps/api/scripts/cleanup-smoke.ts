// pnpm --filter @herbproof/api cleanup:smoke [-- --apply]
// Open item 7: list (default) or remove (--apply) the P14 deploy smoke-test accounts in the
// database named by DATABASE_URL. Prints what it would do before anything is deleted.
import { prisma } from '../src/db/prisma.js';
import { cleanupSmokeAccounts } from '../src/modules/maintenance/smokeAccounts.js';

const apply = process.argv.includes('--apply');
const report = await cleanupSmokeAccounts(prisma, apply);
console.log(JSON.stringify(report, null, 2));
console.log(
  apply
    ? 'Removed the accounts and orgs listed above.'
    : 'Dry run: nothing deleted. Re-run with --apply to remove them.',
);
await prisma.$disconnect();
