import type { Environment, Network } from '../core/types';

/** Device posture reported by the Front-end (lab README §5.2). The Host recomputes the risk score itself. */
export interface PostureReport {
  managedDevice: boolean;
  diskEncrypted: boolean;
  osPatched: boolean;
  network: Network;
  mfa: boolean;
  /** Dev/demo only: pretend it is a different hour (null = real clock). */
  hourOverride: number | null;
}

export const DEFAULT_POSTURE: PostureReport = {
  managedDevice: true,
  diskEncrypted: true,
  osPatched: true,
  network: 'corp',
  mfa: true,
  hourOverride: null,
};

/** UI-side estimate, used for display and UX hints only. */
export function computeRisk(p: PostureReport): number {
  let s = 5;
  if (!p.managedDevice) s += 30;
  if (!p.diskEncrypted) s += 15;
  if (!p.osPatched) s += 15;
  if (p.network === 'vpn') s += 5;
  if (p.network === 'public') s += 25;
  if (!p.mfa) s += 10;
  return Math.min(100, s);
}

export function envFromPosture(p: PostureReport): Environment {
  return {
    hour: p.hourOverride ?? new Date().getHours(),
    network: p.network,
    deviceTrusted: p.managedDevice && p.diskEncrypted && p.osPatched,
    mfa: p.mfa,
    riskScore: computeRisk(p),
  };
}
