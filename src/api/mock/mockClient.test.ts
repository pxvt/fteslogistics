import { describe, expect, it } from 'vitest';
import { DEFAULT_POSTURE } from '../posture';
import { MockApiClient } from './mockClient';

const login = async (id: string, posture = DEFAULT_POSTURE) => {
  const c = new MockApiClient();
  c.setPosture(posture);
  const r = await c.login({ userId: id, posture });
  return { c, r };
};

describe('API contract (mock client)', () => {
  it('logs in and rejects high-risk devices', async () => {
    expect((await login('u-mgr')).r.ok).toBe(true);
    const bad = await login('u-mgr', { ...DEFAULT_POSTURE, managedDevice: false, diskEncrypted: false, osPatched: false, network: 'public' });
    expect(bad.r.ok).toBe(false);
    expect(bad.r.decision?.denyRules).toContain('abac.high-risk-session');
  });

  it('row-level ABAC: warehouse staff only see their site, others counted as hidden', async () => {
    const { c } = await login('u-hcm');
    const res = await c.request<{ warehouseId: string }[]>({ action: 'list', type: 'inventory' });
    expect(res.ok).toBe(true);
    expect(res.data!.every((r) => r.warehouseId === 'WH-HCM')).toBe(true);
    expect(res.hidden).toBeGreaterThan(0);
  });

  it('field masking: dispatcher never receives costUSD', async () => {
    const { c } = await login('u-disp');
    const res = await c.request<{ costUSD: number | null; _masked?: string[] }[]>({ action: 'list', type: 'shipment' });
    expect(res.data![0].costUSD).toBeNull();
    expect(res.data![0]._masked).toContain('costUSD');
  });

  it('403 carries a decision with reasons (approval limit, SoD)', async () => {
    const { c } = await login('u-fin');
    const limit = await c.request({ action: 'approve', type: 'order', id: 'PO-1001' });
    expect(limit.status).toBe(403);
    expect(limit.decision?.denyRules).toContain('abac.approval-limit');
    const sod = await c.request({ action: 'approve', type: 'order', id: 'PO-1004' });
    expect(sod.decision?.denyRules).toContain('abac.separation-of-duties');
  });

  it('RBAC: supplier cannot read shipments; external org isolation on orders', async () => {
    const { c } = await login('u-supplier');
    expect((await c.request({ action: 'list', type: 'shipment' })).status).toBe(403);
    const orders = await c.request<{ partnerOrg: string }[]>({ action: 'list', type: 'order' });
    expect(orders.data!.every((o) => o.partnerOrg === 'TECHPARTS')).toBe(true);
  });

  it('requests without a session get 401', async () => {
    const c = new MockApiClient();
    expect((await c.request({ action: 'list', type: 'order' })).status).toBe(401);
  });
});
