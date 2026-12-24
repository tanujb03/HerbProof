import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { isUsable, sameKind } from '@/features/operations/usableLots';
import { renderIntl } from '@/test/intl';

import { LotPicker } from './LotPicker';

import type { LotView } from '@herbproof/shared';

// cmdk measures its list: jsdom has neither ResizeObserver nor scrollIntoView.
vi.stubGlobal(
  'ResizeObserver',
  class {
    observe = vi.fn();
    unobserve = vi.fn();
    disconnect = vi.fn();
  },
);
Element.prototype.scrollIntoView = vi.fn();

const ORG = '00000000-0000-7000-8000-000000000001';
const lot = (over: Partial<Record<string, unknown>> = {}) =>
  ({
    id: 'l1',
    code: 'LOT-2026-000001',
    status: 'ACTIVE',
    alert: 'NONE',
    qtyG: '120000',
    qtyKg: '120.000',
    form: 'DRIED_WHOLE',
    holderOrg: { id: ORG, name: 'Me' },
    material: { id: 'm1', botanicalName: 'Withania somnifera', commonNames: ['Ashwagandha'] },
    ...over,
  }) as unknown as LotView;

describe('LotPicker', () => {
  it('lists lots with code, name and quantity; hides excluded ones; picks on select', async () => {
    const onChange = vi.fn();
    renderIntl(
      <LotPicker
        lots={[lot(), lot({ id: 'l2', code: 'LOT-2026-000002' }), lot({ id: 'l3', code: 'X-3' })]}
        value={null}
        exclude={['l3']}
        onChange={onChange}
        placeholder="Choose a lot"
        searchPlaceholder="Search"
        emptyText="None"
        aria-label="Lot"
      />,
    );
    await userEvent.click(screen.getByRole('combobox', { name: 'Lot' }));
    const list = screen.getByRole('listbox');
    expect(within(list).getByText('LOT-2026-000001')).toBeInTheDocument();
    expect(within(list).queryByText('X-3')).toBeNull();
    expect(within(list).getAllByText('120.000 kg')).toHaveLength(2);
    await userEvent.click(within(list).getByText('LOT-2026-000002'));
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ id: 'l2' }));
  });
});

describe('usable lots (R1, R6)', () => {
  it('only ACTIVE, not recalled, non-empty lots the org holds', () => {
    expect(isUsable(lot(), ORG)).toBe(true);
    expect(isUsable(lot({ status: 'QUARANTINED' }), ORG)).toBe(false);
    expect(isUsable(lot({ alert: 'RECALLED' }), ORG)).toBe(false);
    expect(isUsable(lot({ qtyG: '0' }), ORG)).toBe(false);
    expect(isUsable(lot({ holderOrg: { id: 'other', name: 'X' } }), ORG)).toBe(false);
    // Under investigation is still usable (only recall blocks, R6).
    expect(isUsable(lot({ alert: 'UNDER_INVESTIGATION' }), ORG)).toBe(true);
  });
  it('merge needs the same material and form', () => {
    expect(sameKind(lot(), lot({ id: 'b' }))).toBe(true);
    expect(sameKind(lot(), lot({ id: 'b', form: 'POWDER' }))).toBe(false);
  });
});
