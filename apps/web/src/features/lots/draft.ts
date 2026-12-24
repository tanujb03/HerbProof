// Lot draft form values ⇄ API payloads (screen 08). Pure, so the autosave rules are unit-tested.
import { isFutureDateInIndia, kgToGrams, type Form } from '@herbproof/shared';

export interface DraftValues {
  materialId: string | null;
  form: Form | '';
  qtyKg: string;
  packageCount: string;
  packageType: string;
  siteId: string | null;
  harvestDate: string;
  collectors: string;
  notes: string;
}

export const NOTES_MAX = 1000;
/** The schema's limits (LotCreateDraftInput), so the client never sends a value it would refuse. */
export const PACKAGE_COUNT_MAX = 100_000;
const COLLECTOR_NAME_MAX = 80;

export const emptyDraft = (today: string): DraftValues => ({
  materialId: null,
  form: '',
  qtyKg: '',
  packageCount: '',
  packageType: '',
  siteId: null,
  harvestDate: today,
  collectors: '',
  notes: '',
});

export function gramsOf(qtyKg: string): bigint | null {
  try {
    const g = kgToGrams(qtyKg.trim());
    return g > 0n ? g : null;
  } catch {
    return null;
  }
}

export const collectorList = (s: string) =>
  s
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean)
    .map((x) => x.slice(0, COLLECTOR_NAME_MAX))
    .slice(0, 20);

/** A date the server accepts: ISO and not in the future (India time). Else it stays unsent. */
export const validDate = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !isFutureDateInIndia(d);

/** createDraft needs material + form + a quantity above zero; before that nothing is saved. */
export function canCreate(v: DraftValues): boolean {
  return v.materialId !== null && v.form !== '' && gramsOf(v.qtyKg) !== null;
}

const intOrNull = (s: string) =>
  /^\d{1,6}$/.test(s.trim()) && Number(s.trim()) <= PACKAGE_COUNT_MAX ? Number(s.trim()) : null;

export function toCreateInput(v: DraftValues) {
  const count = intOrNull(v.packageCount);
  return {
    materialId: v.materialId ?? '',
    form: v.form as Form,
    qtyKg: v.qtyKg.trim(),
    ...(count !== null && { packageCount: count }),
    ...(v.packageType && { packageType: v.packageType }),
    ...(v.siteId && { siteId: v.siteId }),
    ...(validDate(v.harvestDate) && { harvestDate: v.harvestDate }),
    collectorNames: collectorList(v.collectors),
    ...(v.notes.trim() && { notes: v.notes.trim().slice(0, NOTES_MAX) }),
  };
}

/** Every field of the update, cleared fields as null (the server keeps exactly what is shown). */
export function toUpdateInput(v: DraftValues, lotId: string, rowVersion: number) {
  return {
    lotId,
    expectedRowVersion: rowVersion,
    ...(v.materialId && { materialId: v.materialId }),
    ...(v.form && { form: v.form }),
    ...(gramsOf(v.qtyKg) !== null && { qtyKg: v.qtyKg.trim() }),
    packageCount: intOrNull(v.packageCount),
    packageType: v.packageType || null,
    siteId: v.siteId,
    // A cleared date is sent as null; an invalid one (future, half-typed) is left unchanged.
    ...(v.harvestDate === ''
      ? { harvestDate: null }
      : validDate(v.harvestDate) && { harvestDate: v.harvestDate }),
    collectorNames: collectorList(v.collectors),
    notes: v.notes.trim() ? v.notes.trim().slice(0, NOTES_MAX) : null,
  };
}

export type Requirement = 'material' | 'quantity' | 'site' | 'date';

/** Submit checklist (preview card) — the server's LotSubmitInput needs all four. */
export function requirements(v: DraftValues): Record<Requirement, boolean> {
  return {
    material: v.materialId !== null,
    quantity: gramsOf(v.qtyKg) !== null,
    site: v.siteId !== null,
    date: v.harvestDate !== '',
  };
}

/** The draft as the server holds it → form values. */
export function fromLot(l: {
  material: { id: string };
  form: Form;
  qtyKg: string;
  packageCount: number | null;
  packageType: string | null;
  site: { id: string | null } | null;
  harvestDate: string | null;
  collectorNames: string[];
  notes: string | null;
}): DraftValues {
  return {
    materialId: l.material.id,
    form: l.form,
    qtyKg: l.qtyKg.replace(/\.?0+$/, ''),
    packageCount: l.packageCount === null ? '' : String(l.packageCount),
    packageType: l.packageType ?? '',
    siteId: l.site?.id ?? null,
    harvestDate: l.harvestDate ?? '',
    collectors: l.collectorNames.join(', '),
    notes: l.notes ?? '',
  };
}
