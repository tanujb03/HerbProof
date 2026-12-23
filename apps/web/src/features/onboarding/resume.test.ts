import { describe, expect, it } from 'vitest';

import { firstIncompleteStep, type ResumeFacts } from './resume';

const base: ResumeFacts = {
  hasOrg: true,
  orgState: 'Maharashtra',
  siteCount: 1,
  memberCount: 2,
  hasTemplateSpec: true,
  marks: {},
};

describe('firstIncompleteStep', () => {
  it.each([
    [{ hasOrg: false }, 0],
    [{ orgState: null }, 0],
    [{ siteCount: 0 }, 1],
    [{ memberCount: 1 }, 2],
    [{ memberCount: 1, marks: { team: true } }, 4],
    [{ hasTemplateSpec: false }, 3],
    [{ hasTemplateSpec: false, marks: { catalog: true } }, 4],
    [{}, 4],
  ] as [Partial<ResumeFacts>, number][])('%o → %i', (patch, step) => {
    expect(firstIncompleteStep({ ...base, ...patch })).toBe(step);
  });
});
