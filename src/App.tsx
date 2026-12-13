import { useState } from 'react';
import { AlertCircle, CheckCircle2, Sparkles } from 'lucide-react';
import { AuthModal } from './components/AuthModal';
import { BestsView } from './components/BestsView';
import { ChartDetailDrawer } from './components/ChartDetailDrawer';
import { DiagnosisView } from './components/DiagnosisView';
import { HistoryDataView } from './components/HistoryDataView';
import { RecommendView } from './components/RecommendView';
import { TelemetryHeader } from './components/TelemetryHeader';
import { useChuniApp, type ActiveTab } from './hooks/useChuniApp';

export function App() {
  const app = useChuniApp();
  const [activeTab, setActiveTab] = useState<ActiveTab>('recommend');
  const [authOpen, setAuthOpen] = useState(false);
  const [selectedChartKey, setSelectedChartKey] = useState<string | null>(null);

  const selectedChart = selectedChartKey ? (app.chartMap.get(selectedChartKey) ?? null) : null;
  const selectedScore = selectedChartKey ? (app.scoreMap.get(selectedChartKey) ?? null) : null;

  if (app.loading) {
    return (
      <div
        className="app-shell"
        style={{ alignItems: 'center', justifyContent: 'center', gap: 14, padding: 32 }}
      >
        <div className="brand-bars" style={{ height: 34 }}>
          <span />
          <span />
          <span />
        </div>
        <div className="display" style={{ fontSize: 22, fontWeight: 800, letterSpacing: '0.1em' }}>
          CHUNI<span style={{ color: 'var(--chuni-gold)' }}>//</span>PULSE
        </div>
        <div style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
          正在装载落雪曲库、chunirec 日服统计与 WIKIWIKI 倾向数据库...
        </div>
      </div>
    );
  }

  if (app.error) {
    return (
      <div className="app-shell" style={{ alignItems: 'center', justifyContent: 'center', padding: 32 }}>
        <div className="deck-panel" style={{ maxWidth: 480, textAlign: 'center' }}>
          <AlertCircle size={32} style={{ color: 'var(--chuni-crimson)', marginBottom: 10 }} />
          <h2 style={{ margin: '0 0 8px' }}>本地数据服务连接失败</h2>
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
        bests={app.bests}
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        onOpenAuth={() => setAuthOpen(true)}
      />

      <main className="main-content">
        {/* Demo Mode Banner */}
        {app.profile?.source === 'demo' && (
          <div className="alert-banner info" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: '1 1 320px' }}>
              <Sparkles size={15} style={{ color: 'var(--chuni-gold)', flexShrink: 0 }} />
              <span>
                当前为 <strong>演示模式</strong>（基于真实国服 1,484 曲库 + 3,315 条日服 chunirec 数据生成的拟真样本）。随时接入落雪查分器即可分析你的真实成绩！
              </span>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              style={{ padding: '5px 12px', fontSize: 12, flexShrink: 0 }}
              onClick={() => setAuthOpen(true)}
            >
              接入我的落雪账号
            </button>
          </div>
        )}

        {app.warnings.map((w, idx) => (
          <div key={idx} className="alert-banner warn">
            <AlertCircle size={15} />
            <span>{w}</span>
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
            snapshots={app.snapshots}
            isDemoSnapshots={app.profile?.source === 'demo' && app.rawSnapshots.length === 0}
            catalog={app.catalog}
            chunirec={app.chunirec}
            wikiwiki={app.wikiwiki}
            customTags={app.customTags}
            currentVersion={app.currentVersion}
            syncingKey={app.syncingKey}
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

      {/* Toast Notification */}
      {app.toast && (
        <div
          style={{
            position: 'fixed',
            bottom: 22,
            right: 22,
            zIndex: 80,
            background: 'rgba(13, 18, 32, 0.96)',
            border: '1px solid var(--chuni-emerald)',
            borderRadius: 10,
            padding: '10px 16px',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            boxShadow: '0 12px 32px rgba(0,0,0,0.55)',
            fontSize: 13,
          }}
        >
          <CheckCircle2 size={16} style={{ color: 'var(--chuni-emerald)' }} />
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
