import { all, any, cmp, not, ref, val, type Condition } from './dsl';
import { WRITE_ACTIONS, type Action, type ResourceType } from './types';

/**
 * ABAC rules, combined with RBAC as follows (deny-overrides):
 *   ALLOW  <=>  RBAC grants the permission  AND  no ABAC "deny" rule matches.
 *   "mask" rules never change the effect; they become obligations (fields hidden in the response).
 */
export interface AbacRule {
  id: string;
  effect: 'deny' | 'mask';
  description: { vi: string; en: string };
  resources?: ResourceType[];
  actions?: Action[];
  when: Condition;
  maskFields?: string[];
}

/** Matches the sample evidence record in the lab README (policy_version: 7). */
export const POLICY_VERSION = 7;

export const RULES: AbacRule[] = [
  {
    id: 'abac.high-risk-session',
    effect: 'deny',
    description: {
      vi: 'Điểm rủi ro phiên >= 80 (thiết bị/mạng/MFA kém) → từ chối mọi thao tác.',
      en: 'Session risk score >= 80 (device/network/MFA posture) → deny everything.',
    },
    when: cmp(ref('env.riskScore'), 'gte', val(80)),
  },
  {
    id: 'abac.mfa-required-admin',
    effect: 'deny',
    description: {
      vi: 'Thay đổi chính sách / người dùng bắt buộc có MFA.',
      en: 'Changing policies or users requires MFA.',
    },
    resources: ['policy', 'user'],
    actions: ['create', 'update', 'delete'],
    when: cmp(ref('env.mfa'), 'eq', val(false)),
  },
  {
    id: 'abac.untrusted-device',
    effect: 'deny',
    description: {
      vi: 'Dữ liệu mật (confidential) chỉ truy cập được từ thiết bị được quản lý, mã hoá ổ đĩa, vá lỗi.',
      en: 'Confidential data requires a managed, encrypted, patched device.',
    },
    when: all(cmp(ref('resource.sensitivityLevel'), 'gte', val(3)), cmp(ref('env.deviceTrusted'), 'eq', val(false))),
  },
  {
    id: 'abac.partner-org-isolation',
    effect: 'deny',
    description: {
      vi: 'Người dùng bên ngoài (nhà vận chuyển/nhà cung cấp) chỉ thấy dữ liệu của tổ chức mình.',
      en: 'External users (carriers/suppliers) only see their own organisation’s data.',
    },
    when: all(cmp(ref('subject.orgType'), 'eq', val('external')), cmp(ref('resource.partnerOrg'), 'neq', ref('subject.org'))),
  },
  {
    id: 'abac.site-scope',
    effect: 'deny',
    description: {
      vi: 'Nhân viên kho chỉ truy cập dữ liệu thuộc kho được phân công.',
      en: 'Site-scoped staff only access data of their assigned warehouses.',
    },
    when: all(
      cmp(ref('subject.scope'), 'eq', val('site')),
      cmp(ref('resource.warehouseId'), 'exists'),
      cmp(ref('subject.warehouseIds'), 'notContains', ref('resource.warehouseId')),
    ),
  },
  {
    id: 'abac.clearance-level',
    effect: 'deny',
    description: {
      vi: 'Cấp bảo mật của người dùng (clearance) phải >= độ nhạy của tài nguyên.',
      en: 'Subject clearance must be >= resource sensitivity level.',
    },
    when: cmp(ref('subject.clearance'), 'lt', ref('resource.sensitivityLevel')),
  },
  {
    id: 'abac.hazmat-certification',
    effect: 'deny',
    description: {
      vi: 'Hàng nguy hiểm (HAZMAT): chỉ người có chứng chỉ HAZMAT được cập nhật / điều phối.',
      en: 'Hazmat cargo: only HAZMAT-certified staff may update or dispatch.',
    },
    actions: ['update', 'dispatch'],
    when: all(cmp(ref('resource.hazmat'), 'eq', val(true)), cmp(ref('subject.certifications'), 'notContains', val('HAZMAT'))),
  },
  {
    id: 'abac.off-hours-writes',
    effect: 'deny',
    description: {
      vi: 'Ghi/sửa ngoài giờ (22:00–06:00) chỉ cho người đang trực (on-call).',
      en: 'Write operations between 22:00–06:00 are limited to on-call staff.',
    },
    actions: WRITE_ACTIONS,
    when: all(any(cmp(ref('env.hour'), 'lt', val(6)), cmp(ref('env.hour'), 'gte', val(22))), cmp(ref('subject.onCall'), 'eq', val(false))),
  },
  {
    id: 'abac.approval-limit',
    effect: 'deny',
    description: {
      vi: 'Không được duyệt đơn có giá trị vượt hạn mức phê duyệt cá nhân.',
      en: 'Cannot approve orders above the personal approval limit.',
    },
    actions: ['approve'],
    when: cmp(ref('resource.valueUSD'), 'gt', ref('subject.approvalLimitUSD')),
  },
  {
    id: 'abac.separation-of-duties',
    effect: 'deny',
    description: {
      vi: 'Phân tách nhiệm vụ: không tự duyệt đơn do chính mình tạo.',
      en: 'Separation of duties: you cannot approve what you created.',
    },
    actions: ['approve'],
    when: cmp(ref('resource.createdBy'), 'eq', ref('subject.id')),
  },
  {
    id: 'abac.export-public-network',
    effect: 'deny',
    description: {
      vi: 'Không xuất dữ liệu khi đang dùng mạng công cộng.',
      en: 'Data export is blocked on public networks.',
    },
    actions: ['export'],
    when: cmp(ref('env.network'), 'eq', val('public')),
  },
  {
    id: 'mask.cost-visibility',
    effect: 'mask',
    description: {
      vi: 'Ẩn chi phí vận chuyển (costUSD) với vai trò không thuộc Quản trị/Quản lý/Tài chính.',
      en: 'Hide shipping cost (costUSD) from roles other than Admin/Manager/Finance.',
    },
    resources: ['shipment'],
    maskFields: ['costUSD'],
    when: not(cmp(ref('subject.role'), 'in', val(['ADMIN', 'LOGISTICS_MANAGER', 'FINANCE']))),
  },
  {
    id: 'mask.partner-financials',
    effect: 'mask',
    description: {
      vi: 'Ẩn giá trị hàng hoá và ghi chú nội bộ với người dùng bên ngoài.',
      en: 'Hide goods value and internal notes from external users.',
    },
    resources: ['shipment', 'order'],
    maskFields: ['valueUSD', 'internalNotes'],
    when: cmp(ref('subject.orgType'), 'eq', val('external')),
  },
  {
    id: 'mask.supplier-contract',
    effect: 'mask',
    description: {
      vi: 'Ẩn giá trị hợp đồng nhà cung cấp với vai trò ngoài Quản trị/Quản lý/Tài chính.',
      en: 'Hide supplier contract value from roles other than Admin/Manager/Finance.',
    },
    resources: ['supplier'],
    maskFields: ['contractValueUSD'],
    when: not(cmp(ref('subject.role'), 'in', val(['ADMIN', 'LOGISTICS_MANAGER', 'FINANCE']))),
  },
];
