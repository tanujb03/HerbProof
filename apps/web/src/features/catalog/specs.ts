// Spec editor helpers (screen 23, P71): the editable row shape, its round trip to the API input,
// and the limit text ("≤ 10", "≥ 15", "0.5 – 1.2", "—"). Pure (tested).
import type { LimitType, Requirement, SpecParameterDTO } from '@herbproof/shared';

export interface EditableParam {
  code: string;
  name: string;
  method: string;
  unit: string;
  limitType: LimitType;
  min: string;
  max: string;
  requirement: Requirement;
}

export function toEditable(p: SpecParameterDTO | null): EditableParam {
  return p
    ? {
        code: p.code,
        name: p.name,
        method: p.method,
        unit: p.unit,
        limitType: p.limitType,
        min: p.min ?? '',
        max: p.max ?? '',
        requirement: p.requirement,
      }
    : {
        code: '',
        name: '',
        method: '',
        unit: '',
        limitType: 'MAX',
        min: '',
        max: '',
        requirement: 'REQUIRED',
      };
}

/** The API input: limits only where the rule takes them (the API refuses the others). */
export function toInput(r: EditableParam) {
  const takesMin = r.limitType === 'MIN' || r.limitType === 'RANGE';
  const takesMax = r.limitType === 'MAX' || r.limitType === 'RANGE';
  return {
    code: r.code.trim(),
    name: r.name.trim(),
    method: r.method.trim(),
    unit: r.unit.trim(),
    limitType: r.limitType,
    min: takesMin && r.min.trim() ? r.min.trim() : null,
    max: takesMax && r.max.trim() ? r.max.trim() : null,
    requirement: r.requirement,
  };
}

export function limitText(p: Pick<SpecParameterDTO, 'limitType' | 'min' | 'max'>): string {
  switch (p.limitType) {
    case 'MAX':
      return `≤ ${p.max ?? '—'}`;
    case 'MIN':
      return `≥ ${p.min ?? '—'}`;
    case 'RANGE':
      return `${p.min ?? '—'} – ${p.max ?? '—'}`;
    default:
      return '—';
  }
}
