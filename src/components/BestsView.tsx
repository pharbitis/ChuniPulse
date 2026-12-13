import { useMemo, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import type { BestSlotEntry, BestsBreakdown } from '@shared/types';
import { DiffBadge } from './DiffBadge';
import { JacketThumb } from './JacketThumb';

interface BestsViewProps {
  bests: BestsBreakdown;
  onSelectChart: (chartKey: string) => void;
}

export function BestsView({ bests, onSelectChart }: BestsViewProps) {
  const [poolFilter, setPoolFilter] = useState<'all' | 'b30' | 'n20'>('all');
  const [sortBy, setSortBy] = useState<'rating' | 'floor' | 'near-sss' | 'constant'>('rating');
  const [onlyNearSss, setOnlyNearSss] = useState(false);

  const nearSssCount = useMemo(
    () => [...bests.b30, ...bests.n20].filter((x) => x.inHighSlopeZone).length,
    [bests]
  );

  const sortEntries = (list: BestSlotEntry[]) => {
    const arr = onlyNearSss ? list.filter((x) => x.inHighSlopeZone) : [...list];
    arr.sort((a, b) => {
      if (sortBy === 'floor') return a.singleRating - b.singleRating;
      if (sortBy === 'near-sss') {
        if (a.inHighSlopeZone !== b.inHighSlopeZone) return a.inHighSlopeZone ? -1 : 1;
        return (1007500 - a.score) - (1007500 - b.score);
      }
      if (sortBy === 'constant') return b.constant - a.constant;
      return b.singleRating - a.singleRating;
    });
    return arr;
  };

  const b30Display = useMemo(() => sortEntries(bests.b30), [bests.b30, sortBy, onlyNearSss]);
  const n20Display = useMemo(() => sortEntries(bests.n20), [bests.n20, sortBy, onlyNearSss]);

  const renderGrid = (entries: BestSlotEntry[], poolLabel: 'b30' | 'n20') => {
    if (entries.length === 0) {
      return (
        <div style={{ padding: '24px 12px', color: 'var(--text-muted)', textAlign: 'center', fontSize: 13 }}>
          暂无符合条件的 {poolLabel.toUpperCase()} 谱面记录
        </div>
      );
    }

    return (
      <div className="bests-grid">
        {entries.map((entry) => (
          <div
            key={entry.chartKey}
            className={`best-slot-card ${entry.inHighSlopeZone ? 'near-sss' : entry.isFloorRisk ? 'floor-risk' : ''}`}
            onClick={() => onSelectChart(entry.chartKey)}
          >
            <JacketThumb src={entry.jacketUrl} title={entry.title} size={52} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
                <span className="num" style={{ fontSize: 11.5, color: 'var(--text-muted)', fontWeight: 700 }}>
                  #{String(entry.slotIndex).padStart(2, '0')}
                </span>
                <DiffBadge code={entry.difficultyCode} constant={entry.constant} />
                <span className="num" style={{ fontSize: 14.5, fontWeight: 800, color: 'var(--text-primary)' }}>
                  {entry.singleRating.toFixed(2)}
                </span>
              </div>

              <div
                style={{
                  fontWeight: 700,
                  fontSize: 13,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  marginTop: 4,
                  color: 'var(--text-primary)',
                }}
                title={entry.title}
              >
                {entry.title}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
                <span className="num" style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 600 }}>
                  {entry.score.toLocaleString()} ·{' '}
                  <strong style={{ color: entry.score >= 1007500 ? 'var(--chuni-gold)' : 'var(--accent-sky)' }}>
                    {entry.rank}
                  </strong>
                </span>
                {entry.inHighSlopeZone ? (
                  <span className="num" style={{ fontSize: 11, color: 'var(--accent-sky)', fontWeight: 700 }}>
                    差 {(1007500 - entry.score).toLocaleString()}
                  </span>
                ) : entry.isFloorRisk ? (
                  <span style={{ fontSize: 10.5, color: 'var(--accent-amber)', fontWeight: 600 }}>
                    <ShieldAlert size={10} style={{ verticalAlign: -1 }} /> 地板区
                  </span>
                ) : null}
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div>
      {/* KPI Summary */}
      <div className="bests-summary-grid">
        <div className="kpi-card">
          <div className="kpi-label">总 Rating (B30 + N20)</div>
          <div className="kpi-val">{bests.totalRating.toFixed(2)}</div>
          <div className="kpi-sub">
            精确均值 {bests.exactAverage.toFixed(4)} · 再推 +{bests.singleGainForNextStep.toFixed(2)} 涨 +0.01
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Best 30（旧曲池 · 60% 权重）</div>
          <div className="kpi-val">{bests.b30Average.toFixed(2)}</div>
          <div className="kpi-sub">
            已填 {bests.b30.length}/30 · 地板 {bests.b30Floor.toFixed(2)}
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">New 20（当前版本 · 40% 权重）</div>
          <div className="kpi-val" style={{ color: 'var(--accent-sky)' }}>
            {bests.n20Average.toFixed(2)}
          </div>
          <div className="kpi-sub">
            已填 {bests.n20.length}/20 · 地板 {bests.n20Floor.toFixed(2)}
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">待冲 SSS 曲目</div>
          <div className="kpi-val" style={{ color: 'var(--accent-emerald)' }}>
            {nearSssCount} 首
          </div>
          <div className="kpi-sub">B50 内已达 SS+、差一步冲上 SSS 的曲目</div>
        </div>
      </div>

      {/* Controls */}
      <div
        className="filter-deck"
        style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center' }}
      >
        <div className="filter-row">
          <div className="seg-group">
            {[
              { id: 'all', label: `全部 50 曲 (${bests.b30.length + bests.n20.length})` },
              { id: 'b30', label: `Best 30 (${bests.b30.length})` },
              { id: 'n20', label: `New 20 (${bests.n20.length})` },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                className={`seg-btn ${poolFilter === t.id ? 'active' : ''}`}
                onClick={() => setPoolFilter(t.id as 'all' | 'b30' | 'n20')}
              >
                {t.label}
              </button>
            ))}
          </div>

          <select
            className="select"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'rating' | 'floor' | 'near-sss' | 'constant')}
          >
            <option value="rating">按单曲 Rating 高→低</option>
            <option value="floor">按地板风险优先（低→高）</option>
            <option value="near-sss">按最接近 SSS 优先</option>
            <option value="constant">按谱面定数高→低</option>
          </select>

          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: 'var(--text-secondary)', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={onlyNearSss}
              onChange={(e) => setOnlyNearSss(e.target.checked)}
            />
            仅看 SS+ 待冲 SSS
          </label>
        </div>

        <div style={{ display: 'flex', gap: 14, fontSize: 12, color: 'var(--text-muted)' }}>
          <span>
            <strong style={{ color: 'var(--accent-sky)' }}>蓝边</strong> = SS+ 待冲 SSS
          </span>
          <span>
            <strong style={{ color: 'var(--accent-amber)' }}>橙边</strong> = 易替换地板区
          </span>
        </div>
      </div>

      {(poolFilter === 'all' || poolFilter === 'n20') && (
        <section className="deck-panel" style={{ marginBottom: 16 }}>
          <div className="section-heading">
            <div>
              <h2>
                <span className="pool-badge n20">NEW 20</span> 当前版本评分对象曲（均值 {bests.n20Average.toFixed(2)}）
              </h2>
              <p>点击任意曲目可打开右侧分数推演器，测算再推几百分对总 Rating 的精确增益</p>
            </div>
          </div>
          {renderGrid(n20Display, 'n20')}
        </section>
      )}

      {(poolFilter === 'all' || poolFilter === 'b30') && (
        <section className="deck-panel">
          <div className="section-heading">
            <div>
              <h2>
                <span className="pool-badge b30">BEST 30</span> 旧版本评分对象曲（均值 {bests.b30Average.toFixed(2)}）
              </h2>
              <p>地板线 {bests.b30Floor.toFixed(2)}，旧曲推分需超过此值才会带来净增量</p>
            </div>
          </div>
          {renderGrid(b30Display, 'b30')}
        </section>
      )}
    </div>
  );
}
