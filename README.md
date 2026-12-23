# FTES Logistics – Zero Trust Front-end (RBAC + ABAC)

> **EN:** An open-source **front-end only** for supply-chain & logistics operations, built as the *Front-end App* of the **TrustChain Zero Trust Access Lab**. It talks to a Host gateway over HTTPS; the Host, the blockchain and the Back-end are **out of scope** of this repository.
> **VI:** Front-end mã nguồn mở **chỉ gồm giao diện** cho vận hành chuỗi cung ứng & logistics, đóng vai trò *Front-end App* trong **TrustChain Zero Trust Access Lab**. Giao diện gọi Host qua HTTPS; Host, blockchain và Back-end **nằm ngoài phạm vi** repo này.

License: MIT · Stack: React 18, TypeScript, Vite, React Router (HashRouter, static hosting friendly)

---

## 1. Scope / Phạm vi

| In this repo / Trong repo | Not in this repo / Không nằm trong repo |
|---|---|
| SPA UI, session handling, device posture report | Host gateway, AuthN, PEP/PDP, Evidence Writer |
| RBAC/ABAC policy engine **for UX hints and the what-if playground** | Blockchain (Besu/Fabric), smart contracts |
| API client (`http`) following [`docs/API.md`](docs/API.md) | Back-end API, PostgreSQL, Redis |
| Dev-only **mock API** so the UI runs standalone | Monitoring/SIEM stack |

> **The Host is the only authoritative Policy Enforcement Point.** Hiding a button in the UI is a convenience, never security. Every request is re-evaluated by the Host.
> **Host là PEP duy nhất có thẩm quyền.** Ẩn nút trên UI chỉ là tiện lợi, không phải bảo mật.

## 2. Quick start / Chạy nhanh

```bash
npm install
npm run dev        # http://localhost:5173  (mock API, no backend needed)
npm test           # policy engine + API-contract tests
npm run build      # static files in dist/
```

Connect to a real Host / Kết nối Host thật:

```bash
VITE_API_MODE=http VITE_HOST_URL=https://host1.lab.local npm run dev
```

In `http` mode the login screen asks for a user ID (DID) and the user's ECDSA P-256 **private key as JWK**; it signs `userId|nonce|ts|deviceFp` locally and sends only the signature (key kept in memory, never stored). WebCrypto needs HTTPS or `localhost`.

## 3. Authorization model / Mô hình phân quyền

**Decision = RBAC ∧ ¬(any ABAC deny)** (deny-overrides). `mask` rules never change the decision; they become **obligations** (fields hidden in the response).

### RBAC (`src/core/rbac.ts`)
8 roles: `ADMIN`, `LOGISTICS_MANAGER` (inherits `DISPATCHER` + `WAREHOUSE_STAFF`), `DISPATCHER`, `WAREHOUSE_STAFF`, `FINANCE`, `CARRIER`, `SUPPLIER`, `AUDITOR`.
Permissions are `resource:action` with wildcards (`shipment:*`, `*:*`). Resources: shipment, order, inventory, vehicle, supplier, evidence, policy, user, monitor, session. Actions: list, read, create, update, delete, approve, dispatch, export.

### ABAC (`src/core/policies.ts`, policy_version 7)
| Rule | Attribute logic (subject / resource / environment) |
|---|---|
| `abac.high-risk-session` | env.riskScore ≥ 80 → deny all |
| `abac.mfa-required-admin` | policy/user changes need env.mfa |
| `abac.untrusted-device` | resource.sensitivity = confidential ⇒ managed, encrypted, patched device |
| `abac.partner-org-isolation` | external subject only sees `resource.partnerOrg = subject.org` |
| `abac.site-scope` | site-scoped staff only their `warehouseIds` |
| `abac.clearance-level` | subject.clearance ≥ resource.sensitivityLevel |
| `abac.hazmat-certification` | hazmat update/dispatch needs the HAZMAT certification |
| `abac.off-hours-writes` | writes 22:00–06:00 only for on-call staff |
| `abac.approval-limit` | order.valueUSD ≤ subject.approvalLimitUSD |
| `abac.separation-of-duties` | cannot approve what you created |
| `abac.export-public-network` | no export on public networks |
| `mask.*` | hide `costUSD`, `valueUSD`, `internalNotes`, `contractValueUSD` by role/org |

Rules are plain JSON built with a tiny condition DSL (`src/core/dsl.ts`), so they can be displayed, diffed and hashed for an on-chain `PolicyContract`.

**List endpoints use row-level ABAC:** the UI shows only permitted rows plus a "🔒 N hidden" counter.

## 4. Mapping to the lab README / Đối chiếu với README của lab

| Lab requirement | Front-end behaviour |
|---|---|
| §4 step 1 – nonce, timestamp, signature, device fingerprint | `X-Nonce`, `X-Timestamp`, `X-Device-Fingerprint` on every request; challenge signing at login |
| §4 step 3 – `ALLOW`/`DENY` + `policy_version` | Decision panel with reasons, `policy_version`, evidence id |
| §4 step 5/7 – short-lived token, expiry closes the gate | Countdown in the top bar, renew button, forced sign-out on `401` |
| §5.2 – device posture for risk evaluation | Posture panel (managed, disk, patch, MFA, network) sent as `X-Device-Posture` |
| §5.5 – evidence record | Evidence page (hash chain, anchors) + "Verify integrity" |
| §5.6 – fail-closed | `503 FAIL_CLOSED`, `CIRCUIT_OPEN`, `RATE_LIMITED`, `LOAD_SHED` are explained, never retried blindly |
| §6 – observability | Read-only Monitor page (passive Host metrics; no direct Back-end calls) |
| `RevocationList` | Users page: revoke/restore identity (needs MFA) |

## 5. Project layout

```
src/
  core/    types, DSL, RBAC, ABAC rules, engine (+ tests), demo directory, domain models
  api/     ApiClient contract, http client, posture, mock/ (dev-only stand-in for the Host)
  pages/   Login, Dashboard, Shipments, Orders, Inventory/Fleet/Suppliers, Evidence/Users/Monitor, Policy/Playground
  components/  Layout (RBAC-filtered nav, posture panel), shared UI (masked values, decision panel)
  state.tsx, hooks.ts, i18n.tsx (vi/en)
docs/API.md   Front-end ⇄ Host contract
```

## 6. Demo identities (mock mode) / Tài khoản demo

| User | Role | Try this |
|---|---|---|
| Linh (admin) | ADMIN | Policies → disable a rule; Users → revoke (needs MFA) |
| Minh (mgr) | LOGISTICS_MANAGER | Approve PO-1001 ($85k) – allowed under his $100k limit |
| Hoa (hcm) | WAREHOUSE_STAFF | Inventory shows only WH-HCM; dispatching hazmat is denied |
| Tuan (disp) | DISPATCHER | Cost column masked; hazmat dispatch allowed (certified) |
| Mai (fin) | FINANCE | Approve PO-1001 → over limit; PO-1004 → separation of duties |
| Khoa (carrier) | CARRIER | Only VNEXPRESS shipments, financial fields masked |
| Anna (supplier) | SUPPLIER | Only TECHPARTS orders; shipments denied by RBAC |
| Bao (auditor) | AUDITOR | Evidence, policies, monitor – read-only |

In the sidebar **Device posture** panel: untick *Managed device* → confidential data is denied; set network to *public* → export denied; drag *Simulated hour* to 23 → writes denied unless on-call; all risky options together → risk ≥ 80, even login is denied.

## 7. Roadmap

OIDC/PKCE login · WebAuthn-backed signing · live Monitor charts via SSE · policy editor (create/edit rules with the DSL) · e2e tests against the real lab Host.

*Status: front-end implementation for the lab; the Host API in `docs/API.md` is the integration contract.*
