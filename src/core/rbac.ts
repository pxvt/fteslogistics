import type { Action, ResourceType, Role } from './types';

/** Role hierarchy: a role inherits every permission of the roles listed here. */
export const ROLE_INHERITS: Partial<Record<Role, Role[]>> = {
  LOGISTICS_MANAGER: ['DISPATCHER', 'WAREHOUSE_STAFF'],
};

/** Permission format: "<resource>:<action>", wildcards allowed ("shipment:*", "*:*"). */
export const ROLE_PERMISSIONS: Record<Role, string[]> = {
  ADMIN: ['*:*'],
  LOGISTICS_MANAGER: [
    'shipment:*',
    'order:*',
    'inventory:*',
    'vehicle:*',
    'supplier:list',
    'supplier:read',
    'monitor:read',
  ],
  DISPATCHER: [
    'shipment:list',
    'shipment:read',
    'shipment:update',
    'shipment:dispatch',
    'vehicle:list',
    'vehicle:read',
    'vehicle:update',
    'inventory:list',
    'inventory:read',
    'order:list',
    'order:read',
  ],
  WAREHOUSE_STAFF: [
    'inventory:list',
    'inventory:read',
    'inventory:create',
    'inventory:update',
    'shipment:list',
    'shipment:read',
    'shipment:update',
    'order:list',
    'order:read',
  ],
  FINANCE: [
    'order:list',
    'order:read',
    'order:approve',
    'shipment:list',
    'shipment:read',
    'shipment:export',
    'supplier:list',
    'supplier:read',
  ],
  CARRIER: ['shipment:list', 'shipment:read', 'shipment:update', 'vehicle:list', 'vehicle:read'],
  SUPPLIER: ['order:list', 'order:read'],
  AUDITOR: [
    'evidence:list',
    'evidence:read',
    'monitor:read',
    'policy:list',
    'policy:read',
    'user:list',
    'shipment:list',
    'shipment:read',
    'order:list',
    'order:read',
    'supplier:list',
    'supplier:read',
  ],
};

/** Every authenticated identity may open a session (ABAC still applies, e.g. risk score). */
const BASE_PERMISSIONS = ['session:create'];

export function rolesWithInherited(role: Role): Role[] {
  const out = new Set<Role>([role]);
  const walk = (r: Role) =>
    (ROLE_INHERITS[r] ?? []).forEach((p) => {
      if (!out.has(p)) {
        out.add(p);
        walk(p);
      }
    });
  walk(role);
  return [...out];
}

export function permissionsOf(role: Role): string[] {
  const set = new Set<string>(BASE_PERMISSIONS);
  rolesWithInherited(role).forEach((r) => ROLE_PERMISSIONS[r].forEach((p) => set.add(p)));
  return [...set].sort();
}

export function rbacCheck(role: Role, resource: ResourceType, action: Action): { granted: boolean; permission?: string } {
  const perms = permissionsOf(role);
  const hit = [`${resource}:${action}`, `${resource}:*`, '*:*'].find((p) => perms.includes(p));
  return hit ? { granted: true, permission: hit } : { granted: false };
}
