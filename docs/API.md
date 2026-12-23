# Front-end ⇄ Host API contract

The front-end only talks to the **Host** (never to the Back-end or the blockchain). Types live in `src/api/types.ts`; the HTTP mapping is in `src/api/http.ts`.

## Request headers (every call except `/auth/login`)

| Header | Meaning |
|---|---|
| `Authorization: Bearer <token>` | short-lived, device-bound session token |
| `X-Nonce` | random hex, single use (anti-replay) |
| `X-Timestamp` | epoch ms (Host rejects large skew) |
| `X-Device-Fingerprint` | SHA-256 of UA/lang/timezone/screen; the token is bound to it |
| `X-Device-Posture` | base64 JSON `{managedDevice, diskEncrypted, osPatched, network, mfa, hourOverride}`. The Host recomputes the risk score. `hourOverride` is dev-only and must be ignored in production. |

## Response envelope

```json
{
  "data": {},
  "hidden": 3,
  "decision": { "effect": "ALLOW|DENY", "policyVersion": 7, "rbac": {"granted": true, "permission": "shipment:*"},
                "denyRules": [], "maskFields": ["costUSD"], "trace": [], "reasons": [{"code": "...", "text": {"vi": "...", "en": "..."}}] },
  "evidenceId": "uuid",
  "code": "POLICY_DENY",
  "error": "message"
}
```
`hidden` = rows removed by row-level ABAC. Masked fields arrive as `null` plus `"_masked": ["field"]` on the row.

## Status / code semantics

| Status | `code` | UI behaviour |
|---|---|---|
| 401 | `TOKEN_INVALID`, `TOKEN_EXPIRED`, `REPLAY_DETECTED`, `STALE_TIMESTAMP` | forced sign-out |
| 403 | `POLICY_DENY` | show `decision.reasons` |
| 403 | `IDENTITY_REVOKED`, `TOKEN_BINDING_MISMATCH` | show error; session is dead |
| 404 | `NOT_FOUND` | |
| 429 | `RATE_LIMITED` | explain, do not auto-retry |
| 503 | `FAIL_CLOSED` (blockchain unreachable), `CIRCUIT_OPEN`, `LOAD_SHED` | explain Host protection |

## Endpoints

| Front-end action | HTTP |
|---|---|
| `POST /auth/login` | body `{userId, nonce, ts, fp, signature, posture}`, `signature = ECDSA-P256-SHA256(userId\|nonce\|ts\|fp)` hex → `{session:{token, expiresAt, subject, riskScore}, decision, steps[], evidenceId}` |
| `POST /auth/logout`, `POST /auth/renew` | renew → `data:{expiresAt}` |
| list / read | `GET /api/{shipment\|order\|inventory\|vehicle\|supplier}` · `/{id}` |
| create / update / delete | `POST /api/{type}` · `PATCH /api/{type}/{id}` · `DELETE /api/{type}/{id}` |
| approve / dispatch | `POST /api/{type}/{id}/approve` · `.../dispatch` |
| export | `GET /api/shipment/export` |
| evidence | `GET /api/evidence` → `{records, batches, blocks}` · `GET /api/evidence/verify` → `{ok, checked, issues[]}` |
| policy | `GET /api/policy` → `{version, rules[{..., enabled}]}` · `PATCH /api/policy/rules/{id}` `{enabled}` |
| users | `GET /api/users` · `PATCH /api/users/{id}` `{revoked}` |
| monitor | `GET /api/monitor` → flat key/value metrics |

Resource rows follow `src/core/domain.ts`; ABAC attributes the Host should evaluate: `partnerOrg`, `warehouseId`, `sensitivity`, `hazmat`, `valueUSD`, `createdBy`.
