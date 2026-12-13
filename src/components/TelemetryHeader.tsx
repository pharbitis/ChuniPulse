import { Activity, BarChart3, Compass, Database, Moon, Sun, UserCheck } from 'lucide-react';
import { getRatingTier } from '@shared/rating';
import type { BestsBreakdown, PlayerProfile } from '@shared/types';
import type { ActiveTab } from '../hooks/useChuniApp';

interface TelemetryHeaderProps {
  profile: PlayerProfile | null;
  bests: BestsBreakdown;
  activeTab: ActiveTab;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onChangeTab: (tab: ActiveTab) => void;
  onOpenAuth: () => void;
}

export function TelemetryHeader({
  profile,
  activeTab,
  theme,
  onToggleTheme,
  onChangeTab,
  onOpenAuth,
}: Omit<TelemetryHeaderProps, 'bests'>) {
  const sourceLabel =
    profile?.source === 'personal'
      ? '个人 API'
      : profile?.source === 'dev'
        ? '好友查分'
        : '演示';

  return (
    <header className="top-navbar">
      <div className="navbar-inner">
        <div className="navbar-left">
          <div className="brand-mark">
            <div className="brand-bars" aria-hidden="true">
              <span />
              <span />
              <span />
            </div>
            <span className="brand-name">ChuniPulse</span>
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

        <div className="navbar-right">
          <button className="player-pill" onClick={onOpenAuth} title="切换落雪账号 / API 密钥 / 演示模式">
            <span className={`source-dot ${profile?.source ?? 'demo'}`} />
            <span style={{ maxWidth: 168, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {profile?.name ?? '未登录'}
            </span>
            <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 500 }}>{sourceLabel}</span>
            <UserCheck size={14} style={{ color: 'var(--text-muted)' }} />
          </button>

          <button
            type="button"
            className="icon-btn"
            onClick={onToggleTheme}
            title={theme === 'light' ? '切换深色模式' : '切换浅色模式'}
            aria-label={theme === 'light' ? '切换深色模式' : '切换浅色模式'}
          >
            {theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
          </button>
        </div>
      </div>
    </header>
  );
}

export function PlayerSummaryStrip({ bests }: { bests: BestsBreakdown }) {
  const tier = getRatingTier(bests.totalRating);
  const isRainbow = bests.totalRating >= 16.0;

  return (
    <section className="player-summary-strip" aria-label="玩家 Rating 概览">
      <div className="summary-rating-block">
        <span className="summary-rating-val">{bests.totalRating.toFixed(2)}</span>
        <span className={`rating-tier-pill ${isRainbow ? 'rainbow' : ''}`}>{tier.label}</span>
      </div>

      <div className="summary-metrics">
        <div className="summary-metric">
          <span className="k">Best 30 均值 / 地板</span>
          <span className="v">
            {bests.b30Average.toFixed(2)} <span className="sub">/ {bests.b30Floor.toFixed(2)}</span>
          </span>
        </div>

        <div className="summary-divider" />

        <div className="summary-metric">
          <span className="k">New 20 均值 / 地板</span>
          <span className="v sky">
            {bests.n20Average.toFixed(2)} <span className="sub">/ {bests.n20Floor.toFixed(2)}</span>
          </span>
        </div>

        <div className="summary-divider" />

        <div
          className="step-progress-wrap"
          title="总 Rating = (B30总和 + N20总和) / 50，每累计净增 +0.50 单曲值总分涨 +0.01"
        >
          <div className="step-progress-label">
            <span>距总分 +0.01</span>
            <strong>单曲还需 +{bests.singleGainForNextStep.toFixed(2)}</strong>
          </div>
          <div className="step-progress-track">
            <div
              className="step-progress-fill"
              style={{ width: `${Math.max(4, Math.round(bests.nextStepProgress * 100))}%` }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
