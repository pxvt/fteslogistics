import { evalCondition } from './dsl';
import { POLICY_VERSION, RULES, type AbacRule } from './policies';
import { rbacCheck } from './rbac';
import type { AccessRequest, Decision, Reason, ResourceAttrs, RuleTrace, Sensitivity } from './types';

export const SENS_LEVEL: Record<Sensitivity, number> = { public: 1, internal: 2, confidential: 3 };

export interface EngineOptions {
  rules?: AbacRule[];
  version?: number;
}

function normalise(r: ResourceAttrs): ResourceAttrs {
  if (r.sensitivity && r.sensitivityLevel === undefined) return { ...r, sensitivityLevel: SENS_LEVEL[r.sensitivity] };
  return r;
}

/**
 * Policy Decision Point (PDP). Pure function: same input => same decision.
 * The Host is the only authoritative PEP; the UI uses this only for hints and the playground.
 */
export function evaluate(req: AccessRequest, opts: EngineOptions = {}): Decision {
  const rules = opts.rules ?? RULES;
  const policyVersion = opts.version ?? POLICY_VERSION;
  const resource = normalise(req.resource);
  const ctx = { subject: req.subject, resource, env: req.env, action: req.action };

  const rbac = rbacCheck(req.subject.role, resource.type, req.action);
  const reasons: Reason[] = [];
  const denyRules: string[] = [];
  const maskFields = new Set<string>();
  const trace: RuleTrace[] = [];

  if (!rbac.granted) {
    reasons.push({
      code: 'rbac.no-permission',
      text: {
        vi: `Vai trò ${req.subject.role} không có quyền ${resource.type}:${req.action}.`,
        en: `Role ${req.subject.role} lacks permission ${resource.type}:${req.action}.`,
      },
    });
  }

  for (const rule of rules) {
    const applicable =
      (!rule.resources || rule.resources.includes(resource.type)) && (!rule.actions || rule.actions.includes(req.action));
    const matched = applicable && evalCondition(rule.when, ctx);
    trace.push({ ruleId: rule.id, effect: rule.effect, applicable, matched });
    if (!matched) continue;
    if (rule.effect === 'deny') {
      denyRules.push(rule.id);
      reasons.push({ code: rule.id, text: rule.description });
    } else {
      rule.maskFields?.forEach((f) => maskFields.add(f));
    }
  }

  const allowed = rbac.granted && denyRules.length === 0;
  return {
    effect: allowed ? 'ALLOW' : 'DENY',
    policyVersion,
    rbac,
    denyRules,
    maskFields: allowed ? [...maskFields] : [],
    trace,
    reasons,
  };
}
