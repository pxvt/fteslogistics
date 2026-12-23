import type { PostureReport } from '../api';
import { useI18n } from '../i18n';
import { usePosture } from '../state';

export function PosturePanelInline() {
  const { tr } = useI18n();
  const { posture, setPosture } = usePosture();
  const flag = (k: 'managedDevice' | 'diskEncrypted' | 'osPatched' | 'mfa', vi: string, en: string) => (
    <label className="check">
      <input type="checkbox" checked={posture[k]} onChange={(e) => setPosture({ [k]: e.target.checked } as Partial<PostureReport>)} /> {tr(vi, en)}
    </label>
  );
  return (
    <div className="form">
      {flag('managedDevice', 'Thiết bị được quản lý', 'Managed device')}
      {flag('diskEncrypted', 'Mã hoá ổ đĩa', 'Disk encrypted')}
      {flag('osPatched', 'HĐH đã vá', 'OS patched')}
      {flag('mfa', 'Đã xác thực MFA', 'MFA verified')}
      <label>
        {tr('Mạng', 'Network')}
        <select value={posture.network} onChange={(e) => setPosture({ network: e.target.value as PostureReport['network'] })}>
          <option value="corp">corp</option>
          <option value="vpn">vpn</option>
          <option value="public">public</option>
        </select>
      </label>
    </div>
  );
}
