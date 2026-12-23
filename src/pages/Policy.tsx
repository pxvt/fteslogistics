import { useMemo, useState } from 'react';
import { WAREHOUSES, DEMO_USERS } from '../core/directory';
import { describeCondition } from '../core/dsl';
import { evaluate } from '../core/engine';
import { permissionsOf, ROLE_INHERITS } from '../core/rbac';
import type { AbacRule } from '../core/policies';
import { ACTIONS, RESOURCE_TYPES, ROLES, type Action, type Environment, type ResourceAttrs, type ResourceType, type Sensitivity, type Subject } from '../core/types';
import { Badge, Notice, Page, QueryState } from '../components/ui';
import { useAction, useQuery } from '../hooks';
import { useI18n } from '../i18n';
import { useCan } from '../state';

type RuleRow = AbacRule & { enabled: boolean };

export function PolicyPage() {
  const { tr, lang } = useI18n();
  const can = useCan();
  const q = useQuery<{ version: number; rules: RuleRow[] }>({ action: 'list', type: 'policy' });
  const act = useAction();
  const matrix = useMemo(() => ROLES.map((r) => ({ role: r, perms: new Set(permissionsOf(r)) })), []);
  const cols = RESOURCE_TYPES.filter((t) => t !== 'session');

  const toggle = async (r: RuleRow) => {
    await act.run({ action: 'update', type: 'policy', payload: { ruleId: r.id, enabled: !r.enabled } });
    q.reload();
  };

  return (
    <Page title={tr('Chính sách truy cập', 'Access policies')} sub={tr('ALLOW ⇔ RBAC cấp quyền VÀ không có luật ABAC deny nào khớp (deny-overrides).', 'ALLOW ⇔ RBAC grants AND no ABAC deny rule matches (deny-overrides).')}>
      <section className="card">
        <h3>RBAC – {tr('ma trận vai trò', 'role matrix')}</h3>
        <div className="tablewrap">
          <table className="matrix">
            <thead><tr><th>Role</th>{cols.map((c) => <th key={c}>{c}</th>)}</tr></thead>
            <tbody>
              {matrix.map(({ role, perms }) => (
                <tr key={role}>
                  <td><b>{role}</b>{ROLE_INHERITS[role] && <div className="muted small">⊃ {ROLE_INHERITS[role]!.join(', ')}</div>}</td>
                  {cols.map((c) => (
                    <td key={c} className="small">
                      {perms.has('*:*') ? <Badge tone="green">*</Badge> : perms.has(`${c}:*`) ? <Badge tone="green">*</Badge> : ACTIONS.filter((a) => perms.has(`${c}:${a}`)).join(' ') || <span className="muted">—</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <h3>ABAC – {tr('luật', 'rules')} {q.data && <Badge tone="blue">policy_version {q.data.version}</Badge>}</h3>
      <Notice res={act.last} okText={tr('Đã cập nhật chính sách (phiên bản mới được neo lên chain)', 'Policy updated (new version anchored on-chain)')} />
      <QueryState q={q}>
        {(d) => (
          <div className="rules">
            {d.rules.map((r) => (
              <div key={r.id} className={`card rule ${r.enabled ? '' : 'off'}`}>
                <div className="row between">
                  <span><Badge tone={r.effect === 'deny' ? 'red' : 'amber'}>{r.effect}</Badge> <code>{r.id}</code></span>
                  {can('policy', 'update') && <button disabled={act.busy} onClick={() => void toggle(r)}>{r.enabled ? tr('Tắt', 'Disable') : tr('Bật', 'Enable')}</button>}
                </div>
                <p>{r.description[lang]}</p>
                <p className="small muted">
                  {r.resources && <>resources: {r.resources.join(', ')} · </>}
                  {r.actions && <>actions: {r.actions.join(', ')} · </>}
                  {r.maskFields && <>mask: {r.maskFields.join(', ')}</>}
                </p>
                <code className="when">{describeCondition(r.when)}</code>
              </div>
            ))}
          </div>
        )}
      </QueryState>
    </Page>
  );
}

/** Local what-if simulator: runs the same pure engine the Host uses, with attributes you choose. */
export function PlaygroundPage() {
  const { tr, lang } = useI18n();
  const [userId, setUserId] = useState('u-hcm');
  const [subj, setSubj] = useState<Subject>(DEMO_USERS.find((u) => u.id === 'u-hcm')!);
  const [action, setAction] = useState<Action>('update');
  const [res, setRes] = useState<ResourceAttrs>({ type: 'shipment', warehouseId: 'WH-HAN', partnerOrg: 'VNEXPRESS', sensitivity: 'internal', hazmat: true, valueUSD: 85000, createdBy: 'u-mgr' });
  const [env, setEnv] = useState<Environment>({ hour: 10, network: 'corp', deviceTrusted: true, mfa: true, riskScore: 5 });
  const d = useMemo(() => evaluate({ subject: subj, action, resource: res, env }), [subj, action, res, env]);
  const set = <K extends keyof Subject>(k: K, v: Subject[K]) => setSubj({ ...subj, [k]: v });

  return (
    <Page title={tr('Mô phỏng quyền (what-if)', 'Access playground (what-if)')} sub={tr('Chỉnh thuộc tính chủ thể / tài nguyên / môi trường và xem quyết định + luật nào khớp.', 'Tweak subject / resource / environment attributes and see the decision and matched rules.')}>
      <div className="three">
        <section className="card form">
          <h3>{tr('Chủ thể', 'Subject')}</h3>
          <label>{tr('Mẫu', 'Preset')}<select value={userId} onChange={(e) => { setUserId(e.target.value); setSubj(DEMO_USERS.find((u) => u.id === e.target.value)!); }}>{DEMO_USERS.map((u) => <option key={u.id} value={u.id}>{u.name} – {u.role}</option>)}</select></label>
          <label>Role<select value={subj.role} onChange={(e) => set('role', e.target.value as Subject['role'])}>{ROLES.map((r) => <option key={r}>{r}</option>)}</select></label>
          <label>Org type<select value={subj.orgType} onChange={(e) => set('orgType', e.target.value as Subject['orgType'])}><option>internal</option><option>external</option></select></label>
          <label>Org<input value={subj.org} onChange={(e) => set('org', e.target.value)} /></label>
          <label>Scope<select value={subj.scope} onChange={(e) => set('scope', e.target.value as Subject['scope'])}><option>global</option><option>site</option><option>org</option></select></label>
          <label>Sites<input value={subj.warehouseIds.join(',')} onChange={(e) => set('warehouseIds', e.target.value.split(',').map((s) => s.trim()).filter(Boolean))} placeholder={WAREHOUSES.map((w) => w.id).join(',')} /></label>
          <label>Clearance<select value={subj.clearance} onChange={(e) => set('clearance', +e.target.value as Subject['clearance'])}><option>1</option><option>2</option><option>3</option></select></label>
          <label className="check"><input type="checkbox" checked={subj.certifications.includes('HAZMAT')} onChange={(e) => set('certifications', e.target.checked ? ['HAZMAT'] : [])} /> HAZMAT cert</label>
          <label>Approval limit<input type="number" value={subj.approvalLimitUSD} onChange={(e) => set('approvalLimitUSD', +e.target.value)} /></label>
          <label className="check"><input type="checkbox" checked={subj.onCall} onChange={(e) => set('onCall', e.target.checked)} /> on-call</label>
        </section>

        <section className="card form">
          <h3>{tr('Hành động & tài nguyên', 'Action & resource')}</h3>
          <label>Action<select value={action} onChange={(e) => setAction(e.target.value as Action)}>{ACTIONS.map((a) => <option key={a}>{a}</option>)}</select></label>
          <label>Type<select value={res.type} onChange={(e) => setRes({ ...res, type: e.target.value as ResourceType })}>{RESOURCE_TYPES.map((t) => <option key={t}>{t}</option>)}</select></label>
          <label>Warehouse<select value={res.warehouseId ?? ''} onChange={(e) => setRes({ ...res, warehouseId: e.target.value || undefined })}><option value="">—</option>{WAREHOUSES.map((w) => <option key={w.id}>{w.id}</option>)}</select></label>
          <label>Partner org<input value={res.partnerOrg ?? ''} onChange={(e) => setRes({ ...res, partnerOrg: e.target.value || undefined })} /></label>
          <label>Sensitivity<select value={res.sensitivity ?? ''} onChange={(e) => setRes({ ...res, sensitivity: (e.target.value || undefined) as Sensitivity | undefined, sensitivityLevel: undefined })}><option value="">—</option><option>public</option><option>internal</option><option>confidential</option></select></label>
          <label>Value USD<input type="number" value={res.valueUSD ?? 0} onChange={(e) => setRes({ ...res, valueUSD: +e.target.value })} /></label>
          <label>Created by<input value={res.createdBy ?? ''} onChange={(e) => setRes({ ...res, createdBy: e.target.value || undefined })} /></label>
          <label className="check"><input type="checkbox" checked={!!res.hazmat} onChange={(e) => setRes({ ...res, hazmat: e.target.checked })} /> hazmat</label>
          <h3>{tr('Môi trường', 'Environment')}</h3>
          <label>Hour: {env.hour}<input type="range" min={0} max={23} value={env.hour} onChange={(e) => setEnv({ ...env, hour: +e.target.value })} /></label>
          <label>Network<select value={env.network} onChange={(e) => setEnv({ ...env, network: e.target.value as Environment['network'] })}><option>corp</option><option>vpn</option><option>public</option></select></label>
          <label>Risk: {env.riskScore}<input type="range" min={0} max={100} value={env.riskScore} onChange={(e) => setEnv({ ...env, riskScore: +e.target.value })} /></label>
          <label className="check"><input type="checkbox" checked={env.deviceTrusted} onChange={(e) => setEnv({ ...env, deviceTrusted: e.target.checked })} /> device trusted</label>
          <label className="check"><input type="checkbox" checked={env.mfa} onChange={(e) => setEnv({ ...env, mfa: e.target.checked })} /> MFA</label>
        </section>

        <section className="card">
          <h3>{tr('Quyết định', 'Decision')}</h3>
          <p className={`verdict ${d.effect === 'ALLOW' ? 'allow' : 'deny'}`}>{d.effect} <span className="small">policy v{d.policyVersion}</span></p>
          <p className="small">RBAC: {d.rbac.granted ? <Badge tone="green">{d.rbac.permission}</Badge> : <Badge tone="red">no permission</Badge>}</p>
          {d.reasons.length > 0 && <ul>{d.reasons.map((r) => <li key={r.code}>{r.text[lang]} <code>{r.code}</code></li>)}</ul>}
          {d.maskFields.length > 0 && <p className="small">{tr('Ẩn trường', 'Masked fields')}: {d.maskFields.map((f) => <code key={f}>{f}</code>)}</p>}
          <h4>{tr('Vết đánh giá', 'Evaluation trace')}</h4>
          <ul className="trace">
            {d.trace.map((t) => (
              <li key={t.ruleId} className={t.matched ? 'hit' : t.applicable ? '' : 'na'}>
                {t.matched ? '●' : t.applicable ? '○' : '·'} {t.ruleId}
              </li>
            ))}
          </ul>
          <p className="muted small">● {tr('khớp', 'matched')} · ○ {tr('áp dụng nhưng không khớp', 'applicable, no match')} · · {tr('không áp dụng', 'not applicable')}</p>
        </section>
      </div>
    </Page>
  );
}
