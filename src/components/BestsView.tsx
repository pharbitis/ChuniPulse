import { useMemo, useState } from 'react';
import { Flame, ShieldAlert } from 'lucide-react';
import type { BestSlotEntry, BestsBreakdown } from '@shared/types';
import { JacketThumb } from './JacketThumb';

interface BestsViewProps {
  bests: BestsBreakdown;
  onSelectChart: (chartKey: string) => void;
}

export function BestsView({ bests, onSelectChart }: BestsViewProps) {
  const [poolFilter, setPoolFilter] = useState<'all' | 'b30' | 'n20'>('all');
  const [sortBy, setSortBy] = useState<'rating' | 'floor' | 'slope' | 'constant'>('rating');
  const [onlyHighSlope, setOnlyHighSlope] = useState(false);

  const highSlopeCount = useMemo(
    () => [...bests.b30, ...bests.n20].filter((x) => x.inHighSlopeZone).length,
    [bests]
  );

  const sortEntries = (list: BestSlotEntry[]) => {
    let arr = onlyHighSlope ? list.filter((x) => x.inHighSlopeZone) : [...list];
    arr.sort((a, b) => {
      if (sortBy === 'floor') return a.singleRating - b.singleRating;
      if (sortBy === 'slope') {
        if (a.inHighSlopeZone !== b.inHighSlopeZone) return a.inHighSlopeZone ? -1 : 1;
        return (1007500 - a.score) - (1007500 - b.score);
      }
      if (sortBy === 'constant') return b.constant - a.constant;
      return b.singleRating - a.singleRating;
    });
    return arr;
  };

  const b30Display = useMemo(() => sortEntries(bests.b30), [bests.b30, sortBy, onlyHighSlope]);
  const n20Display = useMemo(() => sortEntries(bests.n20), [bests.n20, sortBy, onlyHighSlope]);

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
            className={`best-slot-card ${entry.inHighSlopeZone ? 'high-slope' : entry.isFloorRisk ? 'floor-risk' : ''}`}
            onClick={() => onSelectChart(entry.chartKey)}
          >
            <JacketThumb src={entry.jacketUrl} title={entry.title} size={54} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
                <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>
                  #{String(entry.slotIndex).padStart(2, '0')}
                </span>
                <span className={`diff-badge ${entry.difficultyCode}`}>
                  {entry.difficultyCode} {entry.constant.toFixed(1)}
                </span>
                <span className="mono" style={{ fontSize: 14, fontWeight: 800, color: 'var(--chuni-gold)' }}>
                  {entry.singleRating.toFixed(2)}
                </span>
              </div>

              <div
                style={{
                  fontWeight: 700,
                  fontSize: 12.5,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  marginTop: 3,
                }}
                title={entry.title}
              >
                {entry.title}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
                <span className="mono" style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                  {entry.score.toLocaleString()} ·{' '}
                  <strong style={{ color: entry.score >= 1007500 ? 'var(--chuni-gold)' : 'var(--chuni-cyan)' }}>
                    {entry.rank}
                  </strong>
                </span>
                {entry.inHighSlopeZone ? (
                  <span style={{ fontSize: 10, color: 'var(--chuni-cyan)', fontWeight: 700 }}>
                    <Flame size={10} style={{ verticalAlign: -1 }} /> 2×高斜率
                  </span>
                ) : entry.isFloorRisk ? (
                  <span style={{ fontSize: 10, color: 'var(--chuni-orange)', fontWeight: 700 }}>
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
          <div className="kpi-val" style={{ color: 'var(--chuni-gold)' }}>
            {bests.totalRating.toFixed(2)}
          </div>
          <div className="kpi-sub">
            精确均值 {bests.exactAverage.toFixed(4)} · 再推 +{bests.singleGainForNextStep.toFixed(2)} 涨 +0.01
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Best 30（旧曲池 · 60% 权重）</div>
          <div className="kpi-val" style={{ color: 'var(--text-primary)' }}>
            {bests.b30Average.toFixed(2)}
          </div>
          <div className="kpi-sub">
            已填 {bests.b30.length}/30 · 地板 {bests.b30Floor.toFixed(2)}
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">New 20（当前版本 · 40% 权重）</div>
          <div className="kpi-val" style={{ color: 'var(--chuni-cyan)' }}>
            {bests.n20Average.toFixed(2)}
          </div>
          <div className="kpi-sub">
            已填 {bests.n20.length}/20 · 地板 {bests.n20Floor.toFixed(2)}
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">原地续推黄金区 (SS+ ~ SSS)</div>
          <div className="kpi-val" style={{ color: 'var(--chuni-emerald)' }}>
            {highSlopeCount} 首
          </div>
          <div className="kpi-sub">B50 内卡在 1,005,000~1,007,499 的高斜率曲</div>
        </div>
      </div>

      {/* Controls */}
      <div className="filter-deck" style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center' }}>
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
            onChange={(e) => setSortBy(e.target.value as 'rating' | 'floor' | 'slope' | 'constant')}
          >
            <option value="rating">按单曲 Rating 高→低</option>
            <option value="floor">按地板风险优先（低→高）</option>
            <option value="slope">按高斜率续推优先</option>
            <option value="constant">按谱面定数高→低</option>
          </select>

          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: 'var(--text-secondary)', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={onlyHighSlope}
              onChange={(e) => setOnlyHighSlope(e.target.checked)}
            />
            只看高斜率黄金区
          </label>
        </div>

        <div style={{ display: 'flex', gap: 12, fontSize: 11.5, color: 'var(--text-muted)' }}>
          <span><strong style={{ color: 'var(--chuni-cyan)' }}>青框</strong> = SS+~SSS 2×高斜率区</span>
          <span><strong style={{ color: 'var(--chuni-orange)' }}>橙框</strong> = 易替换地板区</span>
        </div>
      </div>

      {(poolFilter === 'all' || poolFilter === 'n20') && (
        <section className="deck-panel" style={{ marginBottom: 16 }}>
          <div className="section-heading">
            <div>
              <h2>
                <span className="pool-badge n20">NEW 20</span> 当前版本评分对象曲（平均 {bests.n20Average.toFixed(2)}）
              </h2>
              <p>点击任意曲目即可打开右侧分数模拟器，测算再推几百分对总 Rating 的精确增益</p>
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
                <span className="pool-badge b30">BEST 30</span> 旧版本评分对象曲（平均 {bests.b30Average.toFixed(2)}）
              </h2>
              <p>地板线 {bests.b30Floor.toFixed(2)}，低于此值的旧曲需要推高至超过地板才能贡献净增量</p>
            </div>
          </div>
          {renderGrid(b30Display, 'b30')}
        </section>
      )}
    </div>
  );
}
