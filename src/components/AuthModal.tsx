import { useState } from 'react';
import { KeyRound, ShieldCheck, Sparkles, Users, X } from 'lucide-react';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  savedConfig: {
    hasPersonalToken: boolean;
    hasDevToken: boolean;
    friendCode: string;
    qq: string;
  };
  syncing: boolean;
  onConnectPersonal: (token: string, remember: boolean) => Promise<void>;
  onConnectDev: (payload: {
    devToken: string;
    friendCode?: string;
    qq?: string;
    remember: boolean;
  }) => Promise<void>;
  onSelectDemo: () => void;
}

export function AuthModal({
  open,
  onClose,
  savedConfig,
  syncing,
  onConnectPersonal,
  onConnectDev,
  onSelectDemo,
}: AuthModalProps) {
  const [mode, setMode] = useState<'personal' | 'dev'>('personal');
  const [personalToken, setPersonalToken] = useState('');
  const [devToken, setDevToken] = useState('');
  const [friendCode, setFriendCode] = useState(savedConfig.friendCode || '');
  const [qq, setQq] = useState(savedConfig.qq || '');
  const [remember, setRemember] = useState(true);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  if (!open) return null;

  const handlePersonalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrMsg(null);
    try {
      await onConnectPersonal(personalToken, remember);
      onClose();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : '拉取个人数据失败');
    }
  };

  const handleDevSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrMsg(null);
    try {
      await onConnectDev({ devToken, friendCode, qq, remember });
      onClose();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : '开发者查分失败');
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="section-heading" style={{ marginBottom: 16 }}>
          <div>
            <h2>
              <KeyRound size={17} style={{ color: 'var(--chuni-gold)' }} />
              接入落雪查分器（LXNS）
            </h2>
            <p>所有密钥仅经由本机 127.0.0.1 代理请求落雪官方接口，不上传第三方服务器</p>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="关闭">
            <X size={15} />
          </button>
        </div>

        <div className="seg-group" style={{ width: '100%', marginBottom: 16 }}>
          <button
            type="button"
            className={`seg-btn ${mode === 'personal' ? 'active' : ''}`}
            style={{ flex: 1, padding: '7px 12px' }}
            onClick={() => {
              setMode('personal');
              setErrMsg(null);
            }}
          >
            <ShieldCheck size={14} style={{ verticalAlign: -2, marginRight: 5 }} />
            个人 API 密钥（推荐）
          </button>
          <button
            type="button"
            className={`seg-btn ${mode === 'dev' ? 'active' : ''}`}
            style={{ flex: 1, padding: '7px 12px' }}
            onClick={() => {
              setMode('dev');
              setErrMsg(null);
            }}
          >
            <Users size={14} style={{ verticalAlign: -2, marginRight: 5 }} />
            开发者密钥 + 好友码 / QQ
          </button>
        </div>

        {errMsg && (
          <div className="alert-banner error" style={{ marginBottom: 14 }}>
            <span>{errMsg}</span>
          </div>
        )}

        {mode === 'personal' ? (
          <form onSubmit={handlePersonalSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div
              style={{
                fontSize: 12.5,
                color: 'var(--text-secondary)',
                background: 'var(--accent-sky-bg)',
                border: '1px solid var(--accent-sky-border)',
                borderRadius: 8,
                padding: '10px 12px',
              }}
            >
              <strong style={{ color: 'var(--accent-sky)' }}>获取步骤：</strong>
              登录{' '}
              <a
                href="https://maimai.lxns.net"
                target="_blank"
                rel="noreferrer"
                style={{ color: 'var(--accent-sky)', fontWeight: 600 }}
              >
                maimai.lxns.net
              </a>{' '}
              → 账号设置 → 复制「个人 API 密钥（X-User-Token）」粘贴到下方即可拉取完整成绩。
            </div>

            <label style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              <span className="filter-label">个人 API 密钥 (X-User-Token)</span>
              <input
                type="password"
                className="input mono"
                placeholder={
                  savedConfig.hasPersonalToken
                    ? '已保存本地密钥（留空将直接使用已保存密钥）'
                    : '粘贴你的 X-User-Token...'
                }
                value={personalToken}
                onChange={(e) => setPersonalToken(e.target.value)}
              />
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: 'var(--text-secondary)', cursor: 'pointer' }}>
              <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
              将密钥保存在本地 <code>data/config.json</code>（已加入 .gitignore）
            </label>

            <div style={{ display: 'flex', gap: 10, marginTop: 6 }}>
              <button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={syncing}>
                {syncing ? '正在拉取成绩...' : '拉取我的 CHUNITHM 成绩'}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  onSelectDemo();
                  onClose();
                }}
              >
                <Sparkles size={14} style={{ color: 'var(--chuni-gold)' }} />
                演示模式
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleDevSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div
              style={{
                fontSize: 12.5,
                color: 'var(--text-secondary)',
                background: 'var(--accent-violet-bg)',
                border: '1px solid var(--accent-violet-border)',
                borderRadius: 8,
                padding: '10px 12px',
              }}
            >
              适用于已申请落雪开发者密钥的场景，输入目标玩家的好友码或 QQ 号即可查询（需对方在落雪隐私设置允许第三方查分）。
            </div>

            <label style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              <span className="filter-label">开发者 API 密钥 (Authorization)</span>
              <input
                type="password"
                className="input mono"
                placeholder={
                  savedConfig.hasDevToken ? '已保存开发者密钥（留空直接使用）' : '粘贴你的 Developer Token...'
                }
                value={devToken}
                onChange={(e) => setDevToken(e.target.value)}
              />
            </label>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                <span className="filter-label">好友码 (Friend Code)</span>
                <input
                  type="text"
                  className="input mono"
                  placeholder="例如 123456789012345"
                  value={friendCode}
                  onChange={(e) => setFriendCode(e.target.value)}
                />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                <span className="filter-label">或 QQ 号（二选一）</span>
                <input
                  type="text"
                  className="input mono"
                  placeholder="目标绑定 QQ"
                  value={qq}
                  onChange={(e) => setQq(e.target.value)}
                />
              </label>
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: 'var(--text-secondary)', cursor: 'pointer' }}>
              <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
              本地记住开发者密钥与查询目标
            </label>

            <div style={{ display: 'flex', gap: 10, marginTop: 6 }}>
              <button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={syncing}>
                {syncing ? '正在查询...' : '按好友码 / QQ 查分'}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  onSelectDemo();
                  onClose();
                }}
              >
                <Sparkles size={14} style={{ color: 'var(--chuni-gold)' }} />
                演示模式
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
