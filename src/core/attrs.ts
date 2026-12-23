import { SENS_LEVEL } from './engine';
import type { ResourceAttrs, ResourceType, Sensitivity } from './types';

/** Maps a back-end row to ABAC resource attributes. */
export function toAttrs(type: ResourceType, row?: Record<string, unknown>): ResourceAttrs {
  const a: ResourceAttrs = { type };
  if (!row) return a;
  for (const k of ['id', 'partnerOrg', 'warehouseId', 'hazmat', 'valueUSD', 'createdBy'] as const) {
    if (row[k] !== undefined) a[k] = row[k] as never;
  }
  if (typeof row.sensitivity === 'string') {
    a.sensitivity = row.sensitivity as Sensitivity;
    a.sensitivityLevel = SENS_LEVEL[a.sensitivity];
  }
  return a;
}

export function maskRow<T extends Record<string, unknown>>(row: T, fields: string[]): T & { _masked?: string[] } {
  if (!fields.length) return row;
  const out: Record<string, unknown> = { ...row };
  const masked: string[] = [];
  for (const f of fields) {
    if (f in out) {
      out[f] = null;
      masked.push(f);
    }
  }
  return { ...(out as T), _masked: masked };
}
