import type { Subject } from './types';

export const WAREHOUSES = [
  { id: 'WH-HCM', name: 'Ho Chi Minh Hub', region: 'South' },
  { id: 'WH-HAN', name: 'Hanoi Hub', region: 'North' },
  { id: 'WH-DAD', name: 'Da Nang Hub', region: 'Central' },
];

/** Demo identities. In the lab these map to DIDs registered in the on-chain IdentityRegistry. */
export const DEMO_USERS: Subject[] = [
  {
    id: 'u-admin', name: 'Linh Nguyen', role: 'ADMIN', department: 'it', org: 'FTES', orgType: 'internal',
    scope: 'global', warehouseIds: [], clearance: 3, certifications: ['HAZMAT'], approvalLimitUSD: 1_000_000_000, onCall: true,
  },
  {
    id: 'u-mgr', name: 'Minh Tran', role: 'LOGISTICS_MANAGER', department: 'operations', org: 'FTES', orgType: 'internal',
    scope: 'global', warehouseIds: [], clearance: 3, certifications: ['HAZMAT'], approvalLimitUSD: 100_000, onCall: false,
  },
  {
    id: 'u-hcm', name: 'Hoa Le', role: 'WAREHOUSE_STAFF', department: 'warehouse', org: 'FTES', orgType: 'internal',
    scope: 'site', warehouseIds: ['WH-HCM'], clearance: 2, certifications: [], approvalLimitUSD: 0, onCall: false,
  },
  {
    id: 'u-han', name: 'Nam Pham', role: 'WAREHOUSE_STAFF', department: 'warehouse', org: 'FTES', orgType: 'internal',
    scope: 'site', warehouseIds: ['WH-HAN'], clearance: 2, certifications: ['HAZMAT'], approvalLimitUSD: 0, onCall: false,
  },
  {
    id: 'u-disp', name: 'Tuan Vo', role: 'DISPATCHER', department: 'operations', org: 'FTES', orgType: 'internal',
    scope: 'global', warehouseIds: [], clearance: 2, certifications: ['HAZMAT'], approvalLimitUSD: 0, onCall: false,
  },
  {
    id: 'u-fin', name: 'Mai Dang', role: 'FINANCE', department: 'finance', org: 'FTES', orgType: 'internal',
    scope: 'global', warehouseIds: [], clearance: 3, certifications: [], approvalLimitUSD: 50_000, onCall: false,
  },
  {
    id: 'u-carrier', name: 'Khoa Bui', role: 'CARRIER', department: 'external', org: 'VNEXPRESS', orgType: 'external',
    scope: 'org', warehouseIds: [], clearance: 2, certifications: [], approvalLimitUSD: 0, onCall: true,
  },
  {
    id: 'u-supplier', name: 'Anna Tech', role: 'SUPPLIER', department: 'external', org: 'TECHPARTS', orgType: 'external',
    scope: 'org', warehouseIds: [], clearance: 2, certifications: [], approvalLimitUSD: 0, onCall: false,
  },
  {
    id: 'u-auditor', name: 'Bao Hoang', role: 'AUDITOR', department: 'compliance', org: 'FTES', orgType: 'internal',
    scope: 'global', warehouseIds: [], clearance: 3, certifications: [], approvalLimitUSD: 0, onCall: false,
  },
];

export const userById = (id: string) => DEMO_USERS.find((u) => u.id === id);
