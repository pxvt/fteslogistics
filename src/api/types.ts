import type { Action, Decision, ResourceType, Subject } from '../core/types';
import type { PostureReport } from './posture';

/**
 * Front-end <-> Host contract. The Host (PEP/PDP, gateway, evidence writer) is NOT part of this repo;
 * every authorization decision is made there. See docs/API.md for the HTTP mapping.
 */
export interface ApiRequest {
  action: Action;
  type: ResourceType;
  id?: string;
  payload?: Record<string, unknown>;
}

export interface ApiResponse<T = unknown> {
  ok: boolean;
  /** HTTP-like status; 0 = network error. */
  status: number;
  /** e.g. POLICY_DENY, FAIL_CLOSED, CIRCUIT_OPEN, RATE_LIMITED, TOKEN_EXPIRED, REPLAY_DETECTED */
  code?: string;
  error?: string;
  decision?: Decision;
  data?: T;
  /** rows removed by row-level ABAC on list endpoints */
  hidden?: number;
  evidenceId?: string;
  latencyMs: number;
}

export interface SessionInfo {
  token: string;
  expiresAt: number;
  subject: Subject;
  riskScore: number;
}

export interface LoginStep {
  id: string;
  ok: boolean | null; // null = skipped
  detail: string;
}

export interface LoginArgs {
  userId: string;
  posture: PostureReport;
  /** http mode: the user's ECDSA P-256 private key (JWK). Kept in memory only. */
  privateKeyJwk?: JsonWebKey;
}

export interface LoginResult {
  ok: boolean;
  status: number;
  code?: string;
  error?: string;
  session?: SessionInfo;
  decision?: Decision;
  steps: LoginStep[];
  evidenceId?: string;
}

export interface ApiClient {
  readonly mode: 'http' | 'mock';
  setPosture(p: PostureReport): void;
  login(args: LoginArgs): Promise<LoginResult>;
  logout(): Promise<void>;
  request<T = unknown>(req: ApiRequest): Promise<ApiResponse<T>>;
}

export type { Action, ResourceType };
