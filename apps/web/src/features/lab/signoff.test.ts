import { describe, expect, it } from 'vitest';

import { signState } from './results';

describe('signState (separation of duties)', () => {
  const base = { status: 'SUBMITTED', submittedBy: 'ravi', meId: 'iyer', roles: ['LAB_SIGNATORY'] };
  it('a signatory who did not submit may sign', () => {
    expect(signState(base).canSign).toBe(true);
  });
  it('the submitter may not sign, even as a signatory (E_SOD_SIGNER_IS_SUBMITTER)', () => {
    const s = signState({ ...base, meId: 'ravi', roles: ['LAB_TECH', 'LAB_SIGNATORY'] });
    expect(s).toMatchObject({ isSubmitter: true, canSign: false });
  });
  it('nobody signs a set that is not submitted, and a technician never signs', () => {
    expect(signState({ ...base, status: 'SIGNED' }).canSign).toBe(false);
    expect(signState({ ...base, roles: ['LAB_TECH'] }).canSign).toBe(false);
  });
});
