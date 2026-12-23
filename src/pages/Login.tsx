import { useState } from 'react';
import { api, type LoginResult } from '../api';
import { Badge, Denied } from '../components/ui';
import { DEMO_USERS } from '../core/directory';
import { useI18n } from '../i18n';
import { useAuth, usePosture } from '../state';
import { PosturePanelInline } from './LoginPosture';

const STEP_LABEL: Record<string, [string, string]> = {
  precheck: ['Kiểm tra sơ bộ (TLS, rate limit, anti-replay)', 'Pre-checks (TLS, rate limit, anti-replay)'],
  chain: ['Blockchain xác nhận danh tính', 'Blockchain identity verification'],
  policy: ['Chính sách RBAC + ABAC', 'RBAC + ABAC policy'],
  evidence: ['Ghi bằng chứng', 'Evidence recorded'],
  token: ['Cấp token ngắn hạn gắn thiết bị', 'Short-lived device-bound token'],
};

export default function Login() {
  const { tr, lang, setLang } = useI18n();
  const { login, notice } = useAuth();
  const { env } = usePosture();
  const [busy, setBusy] = useState<string | null>(null);
  const [result, setResult] = useState<LoginResult | null>(null);
  const [userId, setUserId] = useState('');
  const [jwk, setJwk] = useState('');

  const go = async (id: string, key?: JsonWebKey) => {
    setBusy(id);
    setResult(null);
    setResult(await login(id, key));
    setBusy(null);
  };
  const httpGo = () => {
    try {
      void go(userId.trim(), JSON.parse(jwk) as JsonWebKey);
    } catch {
      setResult({ ok: false, status: 400, code: 'BAD_KEY', error: tr('JWK không hợp lệ', 'Invalid JWK'), steps: [] });
    }
  };

  return (
    <div className="login">
      <div className="login-head">
        <div>
          <h1><b>FTES</b> Logistics</h1>
          <p className="muted">{tr('Mọi yêu cầu đều được xác thực & cấp quyền tại Host (Zero Trust).', 'Every request is authenticated and authorised at the Host (Zero Trust).')}</p>
        </div>
        <button className="ghost" onClick={() => setLang(lang === 'vi' ? 'en' : 'vi')}>{lang === 'vi' ? 'EN' : 'VI'}</button>
      </div>

      {notice && <div className="denied">{tr('Phiên đã kết thúc', 'Session ended')}: <code>{notice}</code></div>}

      <div className="login-grid">
        <section>
          <h3>{tr('1. Device posture', '1. Device posture')}</h3>
          <PosturePanelInline />
          <p className="muted small">{tr('Điểm rủi ro ước tính', 'Estimated risk')}: <b>{env.riskScore}</b> {env.riskScore >= 80 && <Badge tone="red">{tr('sẽ bị từ chối', 'will be denied')}</Badge>}</p>
        </section>

        <section>
          <h3>{tr('2. Ký challenge bằng khoá danh tính', '2. Sign the challenge with your identity key')}</h3>
          {api.mode === 'mock' ? (
            <div className="cards">
              {DEMO_USERS.map((u) => (
                <button key={u.id} className="card user" disabled={!!busy} onClick={() => void go(u.id)}>
                  <b>{u.name}</b>
                  <Badge tone={u.orgType === 'external' ? 'amber' : 'blue'}>{u.role}</Badge>
                  <span className="muted small">
                    {u.org} · {u.scope === 'site' ? u.warehouseIds.join(',') : u.scope} · clr {u.clearance}
                    {u.certifications.length ? ' · ' + u.certifications.join(',') : ''}
                  </span>
                  {busy === u.id && <span className="small">…</span>}
                </button>
              ))}
            </div>
          ) : (
            <div className="form">
              <label>User ID / DID<input value={userId} onChange={(e) => setUserId(e.target.value)} /></label>
              <label>
                {tr('Private key (JWK, ECDSA P-256) – chỉ giữ trong bộ nhớ', 'Private key (JWK, ECDSA P-256) – kept in memory only')}
                <textarea rows={5} value={jwk} onChange={(e) => setJwk(e.target.value)} />
              </label>
              <button className="primary" disabled={!!busy || !userId || !jwk} onClick={httpGo}>{tr('Đăng nhập', 'Sign in')}</button>
            </div>
          )}
        </section>
      </div>

      {result && (
        <section className="steps">
          <h3>{tr('Luồng xác thực', 'Authentication flow')}</h3>
          <ol>
            {result.steps.map((s) => (
              <li key={s.id} className={s.ok === null ? 'skip' : s.ok ? 'ok' : 'bad'}>
                {s.ok === null ? '–' : s.ok ? '✓' : '✗'} {STEP_LABEL[s.id]?.[lang === 'vi' ? 0 : 1] ?? s.id} <span className="muted small">{s.detail}</span>
              </li>
            ))}
          </ol>
          {!result.ok && <Denied res={{ ...result, latencyMs: 0 }} />}
        </section>
      )}
    </div>
  );
}
