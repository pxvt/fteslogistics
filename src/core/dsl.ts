/**
 * Tiny declarative condition DSL for ABAC rules.
 * Rules are plain JSON-serialisable data => they can be shown, diffed, versioned,
 * hashed on-chain (PolicyContract) and evaluated identically by Host and UI.
 */
export type Operand = { ref: string } | { value: unknown };
export type Op =
  | 'eq'
  | 'neq'
  | 'gt'
  | 'gte'
  | 'lt'
  | 'lte'
  | 'in'
  | 'notIn'
  | 'contains'
  | 'notContains'
  | 'exists';

export type Condition =
  | { all: Condition[] }
  | { any: Condition[] }
  | { not: Condition }
  | { left: Operand; op: Op; right?: Operand };

export interface EvalContext {
  subject: unknown;
  resource: unknown;
  env: unknown;
  action: string;
}

export const ref = (path: string): Operand => ({ ref: path });
export const val = (value: unknown): Operand => ({ value });
export const cmp = (left: Operand, op: Op, right?: Operand): Condition => ({ left, op, right });
export const all = (...c: Condition[]): Condition => ({ all: c });
export const any = (...c: Condition[]): Condition => ({ any: c });
export const not = (c: Condition): Condition => ({ not: c });

function resolve(o: Operand, ctx: EvalContext): unknown {
  if ('value' in o) return o.value;
  let cur: unknown = ctx;
  for (const key of o.ref.split('.')) {
    if (cur === null || cur === undefined) return undefined;
    cur = (cur as Record<string, unknown>)[key];
  }
  return cur;
}

/** Missing attribute => the comparison is false (never throws). */
export function evalCondition(c: Condition, ctx: EvalContext): boolean {
  if ('all' in c) return c.all.every((x) => evalCondition(x, ctx));
  if ('any' in c) return c.any.some((x) => evalCondition(x, ctx));
  if ('not' in c) return !evalCondition(c.not, ctx);

  const l = resolve(c.left, ctx);
  if (c.op === 'exists') return l !== undefined && l !== null;
  const r = c.right ? resolve(c.right, ctx) : undefined;
  if (l === undefined || r === undefined || l === null || r === null) return false;

  switch (c.op) {
    case 'eq':
      return l === r;
    case 'neq':
      return l !== r;
    case 'gt':
      return (l as number) > (r as number);
    case 'gte':
      return (l as number) >= (r as number);
    case 'lt':
      return (l as number) < (r as number);
    case 'lte':
      return (l as number) <= (r as number);
    case 'in':
      return Array.isArray(r) && r.includes(l);
    case 'notIn':
      return Array.isArray(r) && !r.includes(l);
    case 'contains':
      return Array.isArray(l) && l.includes(r);
    case 'notContains':
      return Array.isArray(l) && !l.includes(r);
    default:
      return false;
  }
}

const fmt = (o?: Operand) => (o === undefined ? '' : 'ref' in o ? o.ref : JSON.stringify(o.value));

export function describeCondition(c: Condition): string {
  if ('all' in c) return c.all.map((x) => describeCondition(x)).join(' AND ');
  if ('any' in c) return '(' + c.any.map((x) => describeCondition(x)).join(' OR ') + ')';
  if ('not' in c) return 'NOT (' + describeCondition(c.not) + ')';
  const sym: Record<Op, string> = {
    eq: '==',
    neq: '!=',
    gt: '>',
    gte: '>=',
    lt: '<',
    lte: '<=',
    in: 'in',
    notIn: 'not in',
    contains: 'contains',
    notContains: 'not contains',
    exists: 'exists',
  };
  return c.op === 'exists' ? `${fmt(c.left)} exists` : `${fmt(c.left)} ${sym[c.op]} ${fmt(c.right)}`;
}
