// Lots list filters (screen 07) ⇄ URL query string. Absent status = the default "everything except
// DEPLETED" (the API's default too). Unknown values are dropped, never sent to the API.
import { LotStatus } from '@herbproof/shared';

export type LotAlertFilter = 'UNDER_INVESTIGATION' | 'RECALLED';
export type LotSort = 'updated' | 'qty' | 'code';
export type SortDir = 'asc' | 'desc';

export interface LotFilters {
  q: string;
  status: LotStatus[];
  materialId: string | null;
  siteId: string | null;
  alert: LotAlertFilter | null;
  sort: LotSort;
  dir: SortDir;
}

export const DEFAULT_FILTERS: LotFilters = {
  q: '',
  status: [],
  materialId: null,
  siteId: null,
  alert: null,
  sort: 'updated',
  dir: 'desc',
};

const STATUSES = Object.values(LotStatus) as LotStatus[];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseFilters(params: URLSearchParams): LotFilters {
  const status = (params.get('status') ?? '')
    .split(',')
    .filter((s): s is LotStatus => (STATUSES as string[]).includes(s));
  const alert = params.get('alert');
  const sort = params.get('sort');
  const material = params.get('material');
  const site = params.get('site');
  return {
    q: (params.get('q') ?? '').slice(0, 80),
    status: [...new Set(status)],
    materialId: material && UUID.test(material) ? material : null,
    siteId: site && UUID.test(site) ? site : null,
    alert: alert === 'UNDER_INVESTIGATION' || alert === 'RECALLED' ? alert : null,
    sort: sort === 'qty' || sort === 'code' ? sort : 'updated',
    dir: params.get('dir') === 'asc' ? 'asc' : 'desc',
  };
}

export function serializeFilters(f: LotFilters): string {
  const p = new URLSearchParams();
  if (f.q.trim()) p.set('q', f.q.trim());
  if (f.status.length) p.set('status', f.status.join(','));
  if (f.materialId) p.set('material', f.materialId);
  if (f.siteId) p.set('site', f.siteId);
  if (f.alert) p.set('alert', f.alert);
  if (f.sort !== 'updated') p.set('sort', f.sort);
  if (f.dir !== 'desc') p.set('dir', f.dir);
  return p.toString();
}

export const hasActiveFilters = (f: LotFilters) =>
  Boolean(f.q.trim() || f.status.length || f.materialId || f.siteId || f.alert);

/** The lot.list input for the current filters (sorting is applied to the loaded rows). */
export function toListInput(f: LotFilters) {
  return {
    ...(f.q.trim() && { q: f.q.trim() }),
    ...(f.status.length && { status: f.status }),
    ...(f.materialId && { materialId: f.materialId }),
    ...(f.siteId && { siteId: f.siteId }),
    ...(f.alert && { alert: f.alert }),
    limit: 50,
  };
}
