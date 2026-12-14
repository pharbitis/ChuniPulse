import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Sparkles, X } from 'lucide-react';
import { AuthModal } from './components/AuthModal';
import { BestsView } from './components/BestsView';
import { ChartDetailDrawer } from './components/ChartDetailDrawer';
import { DiagnosisView } from './components/DiagnosisView';
import { HistoryDataView } from './components/HistoryDataView';
import { RecommendView } from './components/RecommendView';
import { PlayerSummaryStrip, TelemetryHeader } from './components/TelemetryHeader';
import { useChuniApp, type ActiveTab } from './hooks/useChuniApp';

export function App() {
  const app = useChuniApp();
  const [activeTab, setActiveTab] = useState<ActiveTab>('recommend');
  const [authOpen, setAuthOpen] = useState(false);
  const [selectedChartKey, setSelectedChartKey] = useState<string | null>(null);
  const [demoBannerDismissed, setDemoBannerDismissed] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = window.localStorage.getItem('chunipulse-theme');
      return saved === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      window.localStorage.setItem('chunipulse-theme', theme);
    } catch {
      // ignore storage quota errors
    }
  }, [theme]);

  const selectedChart = selectedChartKey ? (app.chartMap.get(selectedChartKey) ?? null) : null;
  const selectedScore = selectedChartKey ? (app.scoreMap.get(selectedChartKey) ?? null) : null;

  if (app.loading) {
    return (
      <div
        className="app-shell"
        style={{ alignItems: 'center', justifyContent: 'center', gap: 12, padding: 32 }}
      >
        <div className="brand-bars" style={{ height: 28 }}>
          <span />
          <span />
          <span />
        </div>
        <div className="brand-name" style={{ fontSize: 20 }}>
          ChuniPulse
        </div>
        <div style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
          正在加载落雪曲库、日服统计与谱面配置标签...
        </div>
      </div>
    );
  }

  if (app.error) {
    return (
      <div className="app-shell" style={{ alignItems: 'center', justifyContent: 'center', padding: 32 }}>
        <div className="deck-panel" style={{ maxWidth: 460, textAlign: 'center' }}>
          <AlertCircle size={30} style={{ color: 'var(--accent-crimson)', marginBottom: 10 }} />
          <h2 style={{ margin: '0 0 8px', fontSize: 17 }}>本地数据服务连接失败</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginBottom: 16 }}>{app.error}</p>
          <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
            重新连接
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <TelemetryHeader
        profile={app.profile}
        activeTab={activeTab}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
        onChangeTab={setActiveTab}
        onOpenAuth={() => setAuthOpen(true)}
      />

      <main className="main-content">
        <PlayerSummaryStrip bests={app.bests} />

        {/* Demo Mode Banner */}
        {app.profile?.source === 'demo' && !demoBannerDismissed && (
          <div className="alert-banner info" style={{ flexWrap: 'wrap' }}>
            <div className="alert-banner-body">
              <Sparkles size={14} style={{ color: 'var(--chuni-gold)', flexShrink: 0 }} />
              <span>
                当前为 <strong>演示模式</strong>（基于 1,484 首真实国服曲库与 3,315 条日服统计生成），随时接入落雪账号分析你的真实成绩。
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
              <button
                type="button"
                className="btn btn-primary"
                style={{ padding: '4px 11px', fontSize: 12 }}
                onClick={() => setAuthOpen(true)}
              >
                接入落雪账号
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                style={{ padding: 4, border: 'none' }}
                onClick={() => setDemoBannerDismissed(true)}
                aria-label="收起演示提示"
                title="收起提示"
              >
                <X size={14} />
              </button>
            </div>
          </div>
        )}

        {app.warnings.map((w, idx) => (
          <div key={idx} className="alert-banner warn">
            <div className="alert-banner-body">
              <AlertCircle size={15} style={{ color: 'var(--accent-amber)', flexShrink: 0 }} />
              <span>{w}</span>
            </div>
          </div>
        ))}

        {activeTab === 'recommend' && (
          <RecommendView
            charts={app.charts}
            scores={app.scores}
            bests={app.bests}
            diagnosis={app.diagnosis}
            defaultTargetRank={app.defaultTargetRank}
            onSelectChart={setSelectedChartKey}
          />
        )}

        {activeTab === 'bests' && (
          <BestsView bests={app.bests} onSelectChart={setSelectedChartKey} />
        )}

        {activeTab === 'diagnosis' && (
          <DiagnosisView
            diagnosis={app.diagnosis}
            bests={app.bests}
            onSelectChart={setSelectedChartKey}
          />
        )}

        {activeTab === 'history' && (
          <HistoryDataView
            ratingTrend={app.ratingTrend}
            trendVersion={app.trendVersion}
            profileSource={app.profile?.source ?? 'demo'}
            snapshots={app.snapshots}
            isDemoSnapshots={app.profile?.source === 'demo' && app.rawSnapshots.length === 0}
            catalog={app.catalog}
            chunirec={app.chunirec}
            wikiwiki={app.wikiwiki}
            customTags={app.customTags}
            currentVersion={app.currentVersion}
            syncingKey={app.syncingKey}
            onSelectTrendVersion={app.selectTrendVersion}
            onSaveSnapshot={app.saveCurrentSnapshot}
            onDeleteSnapshot={app.removeSnapshot}
            onSyncSongs={app.syncSongs}
            onSyncChunirec={app.syncChunirec}
            onSyncWikiwiki={app.syncWikiwiki}
            onChangeVersion={app.changeCurrentVersion}
            onImportCustomTags={app.importCustomTags}
          />
        )}
      </main>

      {app.toast && (
        <div className="toast-pill">
          <CheckCircle2 size={15} style={{ color: 'var(--accent-emerald)' }} />
          <span>{app.toast}</span>
        </div>
      )}

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        savedConfig={app.savedConfig}
        syncing={app.syncingKey === 'player'}
        onConnectPersonal={app.connectPersonal}
        onConnectDev={app.connectDev}
        onSelectDemo={app.loadDemoMode}
      />

      <ChartDetailDrawer
        chart={selectedChart}
        playerScore={selectedScore}
        bests={app.bests}
        onClose={() => setSelectedChartKey(null)}
        onUpdateCustomTags={app.updateCustomTags}
      />
    </div>
  );
}

export default App;
