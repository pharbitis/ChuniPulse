import { useRef } from 'react';
import {
  AlertTriangle,
  Camera,
  Database,
  Download,
  RefreshCw,
  Trash2,
  TrendingUp,
  Upload,
} from 'lucide-react';
import type {
  ChunirecCache,
  HistorySnapshot,
  LxnsCatalog,
  WikiTagsCache,
} from '@shared/types';

interface HistoryDataViewProps {
  snapshots: HistorySnapshot[];
  isDemoSnapshots: boolean;
  catalog: LxnsCatalog | null;
  chunirec: ChunirecCache | null;
  wikiwiki: WikiTagsCache | null;
  customTags: Record<string, string[]>;
  currentVersion: number;
  syncingKey: string | null;
  onSaveSnapshot: () => Promise<void>;
  onDeleteSnapshot: (id: string) => Promise<void>;
  onSyncSongs: () => Promise<void>;
  onSyncChunirec: () => Promise<void>;
  onSyncWikiwiki: () => Promise<void>;
  onChangeVersion: (v: number) => Promise<void>;
  onImportCustomTags: (allTags: Record<string, string[]>) => Promise<void>;
}

function formatDateTime(iso?: string | null): string {
  if (!iso) return '尚未同步';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('zh-CN', { hour12: false });
}

function HistoryLineSvg({ snapshots }: { snapshots: HistorySnapshot[] }) {
  if (snapshots.length < 2) {
    return (
      <div style={{ padding: '24px 12px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
        至少保存 2 条成绩快照即可绘制 Rating 成长折线图（点击右上角「记录当前快照」立即存档）。
      </div>
    );
  }

  const W = 680;
  const H = 220;
  const padL = 48;
  const padR = 20;
  const padT = 20;
  const padB = 34;

  const vals = snapshots.flatMap((s) => [s.totalRating, s.b30Average, s.n20Average].filter((v) => v > 0));
  const minV = Math.floor((Math.min(...vals) - 0.15) * 10) / 10;
  const maxV = Math.ceil((Math.max(...vals) + 0.15) * 10) / 10;
  const vSpan = Math.max(0.2, maxV - minV);

  const xOf = (idx: number) => padL + (idx / (snapshots.length - 1)) * (W - padL - padR);
  const yOf = (val: number) => padT + ((maxV - val) / vSpan) * (H - padT - padB);

  const totalPts = snapshots.map((s, i) => `${xOf(i).toFixed(1)},${yOf(s.totalRating).toFixed(1)}`).join(' ');
  const b30Pts = snapshots.map((s, i) => `${xOf(i).toFixed(1)},${yOf(s.b30Average).toFixed(1)}`).join(' ');
  const n20Pts = snapshots.map((s, i) => `${xOf(i).toFixed(1)},${yOf(s.n20Average).toFixed(1)}`).join(' ');

  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
      {[0, 0.25, 0.5, 0.75, 1].map((t) => {
        const val = minV + vSpan * t;
        const y = yOf(val);
        return (
          <g key={t}>
            <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="rgba(148,163,184,0.14)" />
            <text x={padL - 8} y={y + 3} textAnchor="end" fontSize="10" fill="#94a3b8" fontFamily="JetBrains Mono, monospace">
              {val.toFixed(2)}
            </text>
          </g>
        );
      })}

      <polyline fill="none" stroke="#ffcf25" strokeWidth={1.6} strokeDasharray="4 4" points={b30Pts} opacity={0.7} />
      <polyline fill="none" stroke="#00e5ff" strokeWidth={1.6} strokeDasharray="4 4" points={n20Pts} opacity={0.75} />
      <polyline fill="none" stroke="#2ee6a6" strokeWidth={2.6} points={totalPts} />

      {snapshots.map((s, i) => {
        const x = xOf(i);
        const y = yOf(s.totalRating);
        const dateLabel = s.capturedAt.slice(5, 10);
        return (
          <g key={s.id}>
            <circle cx={x} cy={y} r={4.2} fill="#2ee6a6" stroke="#070a12" strokeWidth={1.5}>
              <title>{`${dateLabel}: 总 ${s.totalRating.toFixed(2)} (B30 ${s.b30Average.toFixed(2)} / N20 ${s.n20Average.toFixed(2)})`}</title>
            </circle>
            <text x={x} y={H - 12} textAnchor="middle" fontSize="10" fill="#94a3b8" fontFamily="JetBrains Mono, monospace">
              {dateLabel}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function HistoryDataView({
  snapshots,
  isDemoSnapshots,
  catalog,
  chunirec,
  wikiwiki,
  customTags,
  currentVersion,
  syncingKey,
  onSaveSnapshot,
  onDeleteSnapshot,
  onSyncSongs,
  onSyncChunirec,
  onSyncWikiwiki,
  onChangeVersion,
  onImportCustomTags,
}: HistoryDataViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleExportTags = () => {
    const blob = new Blob([JSON.stringify(customTags, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chuni-custom-tags-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportTagsFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Record<string, string[]>;
      if (parsed && typeof parsed === 'object') {
        await onImportCustomTags(parsed);
      }
    } catch {
      alert('导入失败：JSON 文件格式不正确');
    } finally {
      e.target.value = '';
    }
  };

  const recentVersions = (catalog?.versions ?? []).filter((v) => v.version >= 22000).reverse();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Growth Curve */}
      <section className="deck-panel">
        <div className="section-heading">
          <div>
            <h2>
              <TrendingUp size={16} style={{ color: 'var(--chuni-emerald)' }} />
              个人 Rating 成长追踪
            </h2>
            <p>
              绿线 = 总 Rating · 金虚线 = B30 均值 · 青虚线 = N20 均值
              {isDemoSnapshots ? '（当前展示演示模式示例曲线，点击右侧按钮可记录真实本地快照）' : ''}
            </p>
          </div>
          <button type="button" className="btn btn-primary" onClick={onSaveSnapshot}>
            <Camera size={14} />
            记录当前快照
          </button>
        </div>

        <HistoryLineSvg snapshots={snapshots} />

        {snapshots.length > 0 && (
          <div style={{ overflowX: 'auto', marginTop: 12 }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
              <thead>
                <tr style={{ color: 'var(--text-muted)', borderBottom: '1px solid var(--border-subtle)' }}>
                  <th style={{ textAlign: 'left', padding: '6px 8px' }}>记录时间</th>
                  <th style={{ textAlign: 'left', padding: '6px 8px' }}>玩家</th>
                  <th style={{ textAlign: 'right', padding: '6px 8px' }}>总 Rating</th>
                  <th style={{ textAlign: 'right', padding: '6px 8px' }}>B30 均值</th>
                  <th style={{ textAlign: 'right', padding: '6px 8px' }}>N20 均值</th>
                  <th style={{ textAlign: 'right', padding: '6px 8px' }}>成绩数</th>
                  <th style={{ textAlign: 'right', padding: '6px 8px' }}>操作</th>
                </tr>
              </thead>
              <tbody className="mono">
                {[...snapshots].reverse().map((s) => (
                  <tr key={s.id} style={{ borderBottom: '1px solid rgba(148,163,184,0.08)' }}>
                    <td style={{ padding: '7px 8px', color: 'var(--text-secondary)' }}>{formatDateTime(s.capturedAt)}</td>
                    <td style={{ padding: '7px 8px', fontFamily: 'var(--font-sans)' }}>{s.playerName}</td>
                    <td style={{ textAlign: 'right', padding: '7px 8px', color: 'var(--chuni-emerald)', fontWeight: 700 }}>
                      {s.totalRating.toFixed(2)}
                    </td>
                    <td style={{ textAlign: 'right', padding: '7px 8px', color: 'var(--chuni-gold)' }}>
                      {s.b30Average.toFixed(2)}
                    </td>
                    <td style={{ textAlign: 'right', padding: '7px 8px', color: 'var(--chuni-cyan)' }}>
                      {s.n20Average.toFixed(2)}
                    </td>
                    <td style={{ textAlign: 'right', padding: '7px 8px', color: 'var(--text-secondary)' }}>{s.scoreCount}</td>
                    <td style={{ textAlign: 'right', padding: '7px 8px' }}>
                      {!s.id.startsWith('demo-') && (
                        <button
                          type="button"
                          className="btn btn-ghost"
                          style={{ padding: '3px 7px', color: 'var(--chuni-crimson)' }}
                          onClick={() => onDeleteSnapshot(s.id)}
                          title="删除快照"
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Local Data Sources & Permanent Snapshot Control Center */}
      <section className="deck-panel">
        <div className="section-heading">
          <div>
            <h2>
              <Database size={16} style={{ color: 'var(--chuni-cyan)' }} />
              本地数据缓存与同步控制中心
            </h2>
            <p>所有曲库、日服水度与 WIKIWIKI 倾向库均持久化在本机 <code>data/</code> 目录，可离线秒开</p>
          </div>

          <div className="filter-group">
            <span className="filter-label">New 20 版本基准</span>
            <select
              className="select"
              value={currentVersion}
              onChange={(e) => onChangeVersion(Number(e.target.value))}
            >
              {recentVersions.length > 0 ? (
                recentVersions.map((v) => (
                  <option key={v.version} value={v.version}>
                    {v.title} ({v.version})
                  </option>
                ))
              ) : (
                <>
                  <option value={24500}>CHUNITHM X-VERSE-X (24500)</option>
                  <option value={24000}>CHUNITHM X-VERSE (24000)</option>
                  <option value={23000}>CHUNITHM VERSE (23000)</option>
                </>
              )}
            </select>
          </div>
        </div>

        <div className="alert-banner warn">
          <AlertTriangle size={16} style={{ flexShrink: 0 }} />
          <span>
            <strong>chunirec 永久留存提示：</strong>日服 chunirec 已公告将于 <strong>2027-01-13 0:00</strong> 停服。本工具已将 EXP / MAS / ULT 全部 3,300+ 条统计持久化保存于本地 <code>data/chunirec-cache.json</code>，停服后依然可长期离线推分。
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 12 }}>
          <div className="kpi-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}>
            <div>
              <div className="kpi-label">落雪查分器公共曲库 + 六维物量 + 中文别名</div>
              <div className="kpi-val" style={{ fontSize: 22, color: 'var(--chuni-gold)' }}>
                {catalog?.songs.length ?? 0} 曲
              </div>
              <div className="kpi-sub">
                别名 {Object.keys(catalog?.aliases ?? {}).length} 条 · 更新于 {formatDateTime(catalog?.syncedAt)}
              </div>
            </div>
            <button
              type="button"
              className="btn"
              disabled={syncingKey !== null}
              onClick={onSyncSongs}
            >
              <RefreshCw size={14} className={syncingKey === 'songs' ? 'spin' : ''} />
              {syncingKey === 'songs' ? '正在同步曲库...' : '重新同步落雪曲库'}
            </button>
          </div>

          <div className="kpi-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}>
            <div>
              <div className="kpi-label">chunirec 日服全曲统计 (EXP / MAS / ULT)</div>
              <div className="kpi-val" style={{ fontSize: 22, color: 'var(--chuni-cyan)' }}>
                {chunirec?.stats.length ?? 0} 谱
              </div>
              <div className="kpi-sub">本地备份于 {formatDateTime(chunirec?.syncedAt)}</div>
            </div>
            <button
              type="button"
              className="btn btn-cyan"
              disabled={syncingKey !== null}
              onClick={onSyncChunirec}
            >
              <RefreshCw size={14} />
              {syncingKey === 'chunirec' ? '正在抓取 chunirec...' : '刷新最新日服统计'}
            </button>
          </div>

          <div className="kpi-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}>
            <div>
              <div className="kpi-label">CHUNITHM WIKIWIKI 33 类实战倾向库</div>
              <div className="kpi-val" style={{ fontSize: 22, color: 'var(--chuni-violet)' }}>
                {wikiwiki?.entries.length ?? 0} 条
              </div>
              <div className="kpi-sub">更新于 {formatDateTime(wikiwiki?.syncedAt)}</div>
            </div>
            <button
              type="button"
              className="btn"
              disabled={syncingKey !== null}
              onClick={onSyncWikiwiki}
            >
              <RefreshCw size={14} />
              {syncingKey === 'wikiwiki' ? '正在抓取 WIKIWIKI...' : '刷新 33 类倾向标签'}
            </button>
          </div>
        </div>

        {/* Custom Tags Import/Export */}
        <div
          style={{
            marginTop: 14,
            paddingTop: 14,
            borderTop: '1px dashed var(--border-subtle)',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
            个人自定义标签：已标记 <strong className="mono">{Object.keys(customTags).length}</strong> 张谱面（存储于 <code>data/custom-tags.json</code>）
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-ghost" onClick={handleExportTags}>
              <Download size={14} /> 导出标签 JSON
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => fileInputRef.current?.click()}>
              <Upload size={14} /> 导入标签 JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              style={{ display: 'none' }}
              onChange={handleImportTagsFile}
            />
          </div>
        </div>
      </section>
    </div>
  );
}
