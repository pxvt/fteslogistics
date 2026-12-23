export type Role =
  | 'ADMIN'
  | 'LOGISTICS_MANAGER'
  | 'DISPATCHER'
  | 'WAREHOUSE_STAFF'
  | 'FINANCE'
  | 'CARRIER'
  | 'SUPPLIER'
  | 'AUDITOR';

export const ROLES: Role[] = [
  'ADMIN',
  'LOGISTICS_MANAGER',
  'DISPATCHER',
  'WAREHOUSE_STAFF',
  'FINANCE',
  'CARRIER',
  'SUPPLIER',
  'AUDITOR',
];

export type ResourceType =
  | 'shipment'
  | 'order'
  | 'inventory'
  | 'vehicle'
  | 'supplier'
  | 'evidence'
  | 'policy'
  | 'user'
  | 'monitor'
  | 'session';

export const RESOURCE_TYPES: ResourceType[] = [
  'shipment',
  'order',
  'inventory',
  'vehicle',
  'supplier',
  'evidence',
  'policy',
  'user',
  'monitor',
  'session',
];

export type Action = 'list' | 'read' | 'create' | 'update' | 'delete' | 'approve' | 'dispatch' | 'export';
export const ACTIONS: Action[] = ['list', 'read', 'create', 'update', 'delete', 'approve', 'dispatch', 'export'];
export const WRITE_ACTIONS: Action[] = ['create', 'update', 'delete', 'approve', 'dispatch'];

export type Network = 'corp' | 'vpn' | 'public';
export type Sensitivity = 'public' | 'internal' | 'confidential';

/** Subject attributes (who). */
export interface Subject {
  id: string;
  name: string;
  role: Role;
  department: string;
  org: string;
  orgType: 'internal' | 'external';
  /** global = all sites, site = only assigned warehouses, org = own partner organisation */
  scope: 'global' | 'site' | 'org';
  warehouseIds: string[];
  clearance: 1 | 2 | 3;
  certifications: string[];
  approvalLimitUSD: number;
  onCall: boolean;
}

/** Resource attributes (what). */
export interface ResourceAttrs {
  type: ResourceType;
  id?: string;
  partnerOrg?: string;
  warehouseId?: string;
  sensitivity?: Sensitivity;
  sensitivityLevel?: number;
  hazmat?: boolean;
  valueUSD?: number;
  createdBy?: string;
  [k: string]: unknown;
}

/** Environment attributes (context), computed by the Host from the posture report. */
export interface Environment {
  hour: number;
  network: Network;
  deviceTrusted: boolean;
  mfa: boolean;
  riskScore: number;
}

export interface AccessRequest {
  subject: Subject;
  action: Action;
  resource: ResourceAttrs;
  env: Environment;
}

export interface Reason {
  code: string;
  text: { vi: string; en: string };
}

export interface RuleTrace {
  ruleId: string;
  effect: 'deny' | 'mask';
  /** target (resource/action filter) applies to this request */
  applicable: boolean;
  /** condition evaluated to true */
  matched: boolean;
}

export interface Decision {
  effect: 'ALLOW' | 'DENY';
  policyVersion: number;
  rbac: { granted: boolean; permission?: string };
  denyRules: string[];
  maskFields: string[];
  trace: RuleTrace[];
  reasons: Reason[];
}
