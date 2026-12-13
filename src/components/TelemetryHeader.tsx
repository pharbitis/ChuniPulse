import { Activity, BarChart3, Compass, Database, UserCheck } from 'lucide-react';
import { getRatingTier } from '@shared/rating';
import type { BestsBreakdown, PlayerProfile } from '@shared/types';
import type { ActiveTab } from '../hooks/useChuniApp';

interface TelemetryHeaderProps {
  profile: PlayerProfile | null;
  bests: BestsBreakdown;
  activeTab: ActiveTab;
  onChangeTab: (tab: ActiveTab) => void;
  onOpenAuth: () => void;
}

export function TelemetryHeader({
  profile,
  bests,
  activeTab,
  onChangeTab,
  onOpenAuth,
}: TelemetryHeaderProps) {
  const tier = getRatingTier(bests.totalRating);
  const sourceLabel =
    profile?.source === 'personal'
      ? '个人 API'
      : profile?.source === 'dev'
        ? '开发者查分'
        : '演示模式';

  return (
    <header className="telemetry-header">
      <div className="header-inner">
        <div className="brand-cluster">
          <div className="brand-mark">
            <div className="brand-bars" aria-hidden="true">
              <span />
              <span />
              <span />
            </div>
            <div>
              <div className="brand-title">
                CHUNI<em>//</em>PULSE
              </div>
              <div className="brand-sub">推分推荐 & 个人诊断终端</div>
            </div>
          </div>

          <button className="player-pill" onClick={onOpenAuth} title="切换落雪账号 / API 密钥 / 演示模式">
            <span className={`source-dot ${profile?.source ?? 'demo'}`} />
            <span style={{ fontWeight: 700, maxWidth: 130, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {profile?.name ?? '未登录'}
            </span>
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>· {sourceLabel}</span>
            <UserCheck size={14} style={{ color: 'var(--chuni-gold)' }} />
          </button>
        </div>

        <div className="rating-telemetry">
          <div className="rating-main">
            <span className="rating-value">{bests.totalRating.toFixed(2)}</span>
            <span className="rating-tier-tag">{tier.label}</span>
          </div>

          <div className="telemetry-divider" />

          <div className="telemetry-stat">
            <span className="k">B30 均值 / 地板</span>
            <span className="v gold">
              {bests.b30Average.toFixed(2)}{' '}
              <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>
                / {bests.b30Floor.toFixed(2)}
              </span>
            </span>
          </div>

          <div className="telemetry-stat">
            <span className="k">N20 均值 / 地板</span>
            <span className="v cyan">
              {bests.n20Average.toFixed(2)}{' '}
              <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>
                / {bests.n20Floor.toFixed(2)}
              </span>
            </span>
          </div>

          <div className="telemetry-divider" />

          <div className="step-progress-wrap" title="总 Rating = (B30总和 + N20总和) / 50，每累计净增 +0.50 单曲值总分涨 +0.01">
            <div className="step-progress-label">
              <span>距总分 +0.01</span>
              <strong>差 +{bests.singleGainForNextStep.toFixed(2)}</strong>
            </div>
            <div className="step-progress-track">
              <div
                className="step-progress-fill"
                style={{ width: `${Math.max(4, Math.round(bests.nextStepProgress * 100))}%` }}
              />
            </div>
          </div>
        </div>

        <nav className="nav-tabs" aria-label="主导航">
          <button
            className={`nav-tab ${activeTab === 'recommend' ? 'active' : ''}`}
            onClick={() => onChangeTab('recommend')}
          >
            <Compass size={15} />
            推分推荐
          </button>
          <button
            className={`nav-tab ${activeTab === 'bests' ? 'active' : ''}`}
            onClick={() => onChangeTab('bests')}
          >
            <BarChart3 size={15} />
            B30 / N20
          </button>
          <button
            className={`nav-tab ${activeTab === 'diagnosis' ? 'active' : ''}`}
            onClick={() => onChangeTab('diagnosis')}
          >
            <Activity size={15} />
            个人诊断
          </button>
          <button
            className={`nav-tab ${activeTab === 'history' ? 'active' : ''}`}
            onClick={() => onChangeTab('history')}
          >
            <Database size={15} />
            成长与数据
          </button>
        </nav>
      </div>
    </header>
  );
}
