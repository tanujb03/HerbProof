// Fixed identities of the shared sandbox (SDD §14, P48). Stable ids, so a reset keeps the users
// (and their sessions) and only replaces the data.
import type { OrgKind, Role } from '../../generated/prisma/enums.js';

const id = (n: number) => `0195a0d0-0000-7000-8000-${n.toString(16).padStart(12, '0')}`;

/** Entity id used for sandbox-wide audit events (checkpoints, resets, story advances). */
export const SANDBOX_ENTITY_ID = id(0);

export const ORGS = {
  colA: {
    id: id(0x11),
    slug: 'sandbox-collector-group-a',
    name: 'Collector group A',
    kinds: ['COLLECTOR'] as OrgKind[],
    district: 'Nashik',
    state: 'Maharashtra',
  },
  colB: {
    id: id(0x12),
    slug: 'sandbox-collector-group-b',
    name: 'Collector group B',
    kinds: ['COLLECTOR'] as OrgKind[],
    district: 'Dhule',
    state: 'Maharashtra',
  },
  colC: {
    id: id(0x13),
    slug: 'sandbox-collector-group-c',
    name: 'Collector group C',
    kinds: ['COLLECTOR'] as OrgKind[],
    district: 'Pune',
    state: 'Maharashtra',
  },
  agg: {
    id: id(0x14),
    slug: 'sandbox-aggregator-processing',
    name: 'Aggregator & Processing Co.',
    kinds: ['PROCESSOR'] as OrgKind[],
    district: 'Nashik',
    state: 'Maharashtra',
  },
  shree: {
    id: id(0x15),
    slug: 'sandbox-shree-labs',
    name: 'Shree Labs',
    kinds: ['LAB'] as OrgKind[],
    district: 'Pune',
    state: 'Maharashtra',
  },
  mx: {
    id: id(0x16),
    slug: 'sandbox-manufacturer-x',
    name: 'Manufacturer X',
    kinds: ['MANUFACTURER'] as OrgKind[],
    district: 'Mumbai',
    state: 'Maharashtra',
  },
  my: {
    id: id(0x17),
    slug: 'sandbox-manufacturer-y',
    name: 'Manufacturer Y',
    kinds: ['MANUFACTURER'] as OrgKind[],
    district: 'Ahmedabad',
    state: 'Gujarat',
  },
} as const;
export type OrgKey = keyof typeof ORGS;
export const SANDBOX_ORG_IDS = Object.values(ORGS).map((o) => o.id);

/** The seven characters (screen 02). Asha also belongs to groups B and C: the story needs their lots. */
export const USERS = {
  asha: {
    id: id(0x01),
    name: 'Asha P.',
    email: 'asha.p@sandbox.herbproof.example',
    memberships: [
      ['colA', ['COLLECTOR']],
      ['colB', ['COLLECTOR']],
      ['colC', ['COLLECTOR']],
    ],
  },
  sunil: {
    id: id(0x02),
    name: 'Sunil D.',
    email: 'sunil.d@sandbox.herbproof.example',
    memberships: [['agg', ['PROCESSOR']]],
  },
  ravi: {
    id: id(0x03),
    name: 'Ravi K.',
    email: 'ravi.k@sandbox.herbproof.example',
    memberships: [['shree', ['LAB_TECH']]],
  },
  iyer: {
    id: id(0x04),
    name: 'Dr R. Iyer',
    email: 'r.iyer@sandbox.herbproof.example',
    memberships: [['shree', ['LAB_SIGNATORY']]],
  },
  meera: {
    id: id(0x05),
    name: 'Meera K.',
    email: 'meera.k@sandbox.herbproof.example',
    memberships: [['mx', ['QA_MANAGER', 'ORG_ADMIN']]],
  },
  farah: {
    id: id(0x06),
    name: 'Farah S.',
    email: 'farah.s@sandbox.herbproof.example',
    memberships: [['my', ['QA_MANAGER']]],
  },
  joseph: {
    id: id(0x07),
    name: 'Joseph M.',
    email: 'joseph.m@sandbox.herbproof.example',
    memberships: [['agg', ['ORG_ADMIN']]],
  },
} as const satisfies Record<
  string,
  {
    id: string;
    name: string;
    email: string;
    memberships: readonly (readonly [OrgKey, readonly Role[]])[];
  }
>;
export type UserKey = keyof typeof USERS;

export const SITES = {
  colA: {
    id: id(0x21),
    org: 'colA',
    name: 'Sahyadri forest patch',
    type: 'WILD',
    district: 'Nashik',
    state: 'Maharashtra',
  },
  colB: {
    id: id(0x22),
    org: 'colB',
    name: 'Toranmal slopes',
    type: 'WILD',
    district: 'Dhule',
    state: 'Maharashtra',
  },
  colC: {
    id: id(0x23),
    org: 'colC',
    name: 'Mulshi forest edge',
    type: 'WILD',
    district: 'Pune',
    state: 'Maharashtra',
  },
  colCFarm: {
    id: id(0x24),
    org: 'colC',
    name: 'Velhe shatavari farm',
    type: 'CULTIVATED',
    district: 'Pune',
    state: 'Maharashtra',
  },
} as const;

export const PARTNERS: readonly (readonly [OrgKey, OrgKey])[] = [
  ['colA', 'agg'],
  ['colB', 'agg'],
  ['colC', 'agg'],
  ['agg', 'mx'],
  ['agg', 'my'],
  ['agg', 'shree'],
  ['mx', 'shree'],
  ['my', 'shree'],
];

/** Role cards (GET /api/public/sandbox/roles, screen 02). */
export const ROLE_CARDS = [
  {
    key: 'collector',
    user: 'asha',
    org: 'colA',
    label: 'Collector',
    station: 'Forest hut',
    character: 'Asha P.',
    hint: 'Record a harvest as a lot.',
  },
  {
    key: 'processor',
    user: 'sunil',
    org: 'agg',
    label: 'Processor',
    station: 'The mill',
    character: 'Sunil D.',
    hint: 'Merge, grind and split lots.',
  },
  {
    key: 'lab_tech',
    user: 'ravi',
    org: 'shree',
    label: 'Lab technician',
    station: 'The lab',
    character: 'Ravi K.',
    hint: 'Enter and submit results.',
  },
  {
    key: 'lab_signatory',
    user: 'iyer',
    org: 'shree',
    label: 'Lab signatory',
    station: 'The lab',
    character: 'Dr R. Iyer',
    hint: 'Sign results someone else submitted.',
  },
  {
    key: 'qa_x',
    user: 'meera',
    org: 'mx',
    label: 'QA · Manufacturer X',
    station: 'Factory X',
    character: 'Meera K.',
    hint: 'Decide on the lead result and trace it.',
  },
  {
    key: 'qa_y',
    user: 'farah',
    org: 'my',
    label: 'QA · Manufacturer Y',
    station: 'Factory Y',
    character: 'Farah S.',
    hint: 'Find out why your lot is flagged.',
  },
  {
    key: 'admin',
    user: 'joseph',
    org: 'agg',
    label: 'Admin',
    station: 'Town hall',
    character: 'Joseph M.',
    hint: 'Members, invites and partners.',
  },
] as const satisfies readonly {
  key: string;
  user: UserKey;
  org: OrgKey;
  label: string;
  station: string;
  character: string;
  hint: string;
}[];
export type RoleKey = (typeof ROLE_CARDS)[number]['key'];
