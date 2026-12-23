import { describe, expect, it } from 'vitest';
import { DEMO_USERS, userById } from './directory';
import { evaluate } from './engine';
import { permissionsOf, rbacCheck } from './rbac';
import { RULES } from './policies';
import type { Action, Environment, ResourceAttrs, Subject } from './types';

const env = (o: Partial<Environment> = {}): Environment => ({
  hour: 10, network: 'corp', deviceTrusted: true, mfa: true, riskScore: 5, ...o,
});
const U = (id: string): Subject => userById(id)!;
const ask = (s: Subject, action: Action, resource: ResourceAttrs, e = env()) => evaluate({ subject: s, action, resource, env: e });

describe('RBAC', () => {
  it('grants via exact, resource wildcard and global wildcard', () => {
    expect(rbacCheck('DISPATCHER', 'shipment', 'dispatch').granted).toBe(true);
    expect(rbacCheck('LOGISTICS_MANAGER', 'order', 'approve').permission).toBe('order:*');
    expect(rbacCheck('ADMIN', 'policy', 'update').permission).toBe('*:*');
  });
  it('denies missing permissions', () => {
    expect(rbacCheck('SUPPLIER', 'shipment', 'read').granted).toBe(false);
    expect(rbacCheck('AUDITOR', 'order', 'approve').granted).toBe(false);
  });
  it('supports role inheritance', () => {
    expect(permissionsOf('LOGISTICS_MANAGER')).toContain('shipment:dispatch'); // from DISPATCHER
    expect(permissionsOf('LOGISTICS_MANAGER')).toContain('inventory:create'); // from WAREHOUSE_STAFF
  });
  it('every role can open a session', () => {
    DEMO_USERS.forEach((u) => expect(rbacCheck(u.role, 'session', 'create').granted).toBe(true));
  });
});

describe('ABAC', () => {
  it('site-scoped staff only access their own warehouse', () => {
    const own = { type: 'inventory' as const, warehouseId: 'WH-HCM', sensitivity: 'internal' as const };
    expect(ask(U('u-hcm'), 'read', own).effect).toBe('ALLOW');
    expect(ask(U('u-hcm'), 'read', { ...own, warehouseId: 'WH-HAN' }).denyRules).toContain('abac.site-scope');
  });
  it('type-level list is not blocked by row-level attributes', () => {
    expect(ask(U('u-hcm'), 'list', { type: 'inventory' }).effect).toBe('ALLOW');
  });
  it('clearance must dominate sensitivity', () => {
    const r = ask(U('u-disp'), 'read', { type: 'shipment', sensitivity: 'confidential' });
    expect(r.denyRules).toContain('abac.clearance-level');
  });
  it('confidential data needs a trusted device', () => {
    const res = { type: 'supplier' as const, sensitivity: 'confidential' as const };
    expect(ask(U('u-fin'), 'read', res).effect).toBe('ALLOW');
    expect(ask(U('u-fin'), 'read', res, env({ deviceTrusted: false })).denyRules).toContain('abac.untrusted-device');
  });
  it('hazmat requires certification for update/dispatch but not for read', () => {
    const hz = { type: 'shipment' as const, hazmat: true, sensitivity: 'internal' as const, warehouseId: 'WH-HCM' };
    expect(ask(U('u-hcm'), 'read', hz).effect).toBe('ALLOW');
    expect(ask(U('u-hcm'), 'update', hz).denyRules).toContain('abac.hazmat-certification');
    expect(ask(U('u-disp'), 'dispatch', hz).effect).toBe('ALLOW');
  });
  it('approval limit and separation of duties', () => {
    const o = { type: 'order' as const, valueUSD: 85_000, createdBy: 'u-x', sensitivity: 'internal' as const };
    expect(ask(U('u-fin'), 'approve', o).denyRules).toContain('abac.approval-limit');
    expect(ask(U('u-mgr'), 'approve', o).effect).toBe('ALLOW');
    expect(ask(U('u-fin'), 'approve', { ...o, valueUSD: 1000, createdBy: 'u-fin' }).denyRules).toContain('abac.separation-of-duties');
  });
  it('off-hours writes need on-call; reads are unaffected', () => {
    const inv = { type: 'inventory' as const, warehouseId: 'WH-HCM', sensitivity: 'internal' as const };
    const night = env({ hour: 23 });
    expect(ask(U('u-hcm'), 'update', inv, night).denyRules).toContain('abac.off-hours-writes');
    expect(ask(U('u-hcm'), 'read', inv, night).effect).toBe('ALLOW');
    expect(ask(U('u-admin'), 'update', inv, night).effect).toBe('ALLOW'); // on-call
  });
  it('external users are isolated to their own organisation', () => {
    const mine = { type: 'shipment' as const, partnerOrg: 'VNEXPRESS', sensitivity: 'internal' as const };
    expect(ask(U('u-carrier'), 'read', mine).effect).toBe('ALLOW');
    expect(ask(U('u-carrier'), 'read', { ...mine, partnerOrg: 'GLOBALSHIP' }).denyRules).toContain('abac.partner-org-isolation');
  });
  it('high risk sessions are denied everywhere', () => {
    const r = ask(U('u-admin'), 'read', { type: 'monitor' }, env({ riskScore: 85 }));
    expect(r.effect).toBe('DENY');
    expect(r.denyRules).toEqual(['abac.high-risk-session']);
  });
  it('export blocked on public network; admin changes need MFA', () => {
    expect(ask(U('u-fin'), 'export', { type: 'shipment' }, env({ network: 'public' })).denyRules).toContain('abac.export-public-network');
    expect(ask(U('u-admin'), 'update', { type: 'policy' }, env({ mfa: false })).denyRules).toContain('abac.mfa-required-admin');
  });
});

describe('Obligations (field masking)', () => {
  it('hides cost from dispatchers but not finance; hides financials from carriers', () => {
    const sh = { type: 'shipment' as const, partnerOrg: 'VNEXPRESS', sensitivity: 'internal' as const };
    expect(ask(U('u-disp'), 'read', sh).maskFields).toEqual(['costUSD']);
    expect(ask(U('u-fin'), 'read', sh).maskFields).toEqual([]);
    expect(ask(U('u-carrier'), 'read', sh).maskFields.sort()).toEqual(['costUSD', 'internalNotes', 'valueUSD']);
  });
  it('never returns mask obligations on DENY', () => {
    expect(ask(U('u-supplier'), 'read', { type: 'shipment' }).maskFields).toEqual([]);
  });
});

describe('Policy versioning / toggles', () => {
  it('disabling a rule changes the outcome and carries the version', () => {
    const res = { type: 'inventory' as const, warehouseId: 'WH-HAN', sensitivity: 'internal' as const };
    const rules = RULES.filter((r) => r.id !== 'abac.site-scope');
    const d = evaluate({ subject: U('u-hcm'), action: 'read', resource: res, env: env() }, { rules, version: 8 });
    expect(d.effect).toBe('ALLOW');
    expect(d.policyVersion).toBe(8);
  });
});
