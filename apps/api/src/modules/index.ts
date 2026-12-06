// Importing a module registers its commands and queries (defineCommand/defineQuery run at import).
// Every module is listed here; app.ts and scripts/emit-manifest.ts import this file.
import './org/commands.js';
import './org/queries.js';
import './catalog/commands.js';
import './catalog/queries.js';
import './sites/commands.js';
import './lots/commands.js';
import './lots/queries.js';
import './evidence/commands.js';
import './evidence/queries.js';
import './operations/commands.js';
import './transfers/commands.js';
import './transfers/queries.js';
import './lab/samples.js';
import './lab/testOrders.js';
import './lab/resultSets.js';
import './lab/queries.js';
import './qa/commands.js';
import './qa/queries.js';
import './lineage/commands.js';
import './lineage/queries.js';
import './passport/commands.js';
import './notifications/commands.js';
import './notifications/queries.js';
import './mywork/queries.js';
import './sandbox/commands.js';
import './sandbox/queries.js';
