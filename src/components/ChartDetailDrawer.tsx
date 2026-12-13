import { useEffect, useMemo, useState } from 'react';
import { BookOpen, ExternalLink, Plus, Sliders, Tag, X } from 'lucide-react';
import { calculateSingleRating, getRankFromScore } from '@shared/rating';
import type { BestsBreakdown, EnrichedChart, PlayerScore } from '@shared/types';
import { JacketThumb } from './JacketThumb';

interface ChartDetailDrawerProps {
  chart: EnrichedChart | null;
  playerScore: PlayerScore | null;
  bests: BestsBreakdown;
  onClose: () => void;
  onUpdateCustomTags: (chartKey: string, tags: string[]) => Promise<void>;
}

const QUICK_CUSTOM_TAGS = [
  '手感极佳',
  '尾杀注意',
  '读谱初见杀',
  '大划苦手',
  '好听必推',
  '体力消耗大',
  '已出癖暂避',
];

export function ChartDetailDrawer({
  chart,
  playerScore,
  bests,
  onClose,
  onUpdateCustomTags,
}: ChartDetailDrawerProps) {
  const [simScore, setSimScore] = useState(1007500);
  const [newTagInput, setNewTagInput] = useState('');
  const [savingTag, setSavingTag] = useState(false);

  useEffect(() => {
    if (!chart) return;
    const base = playerScore ? Math.min(1010000, Math.max(playerScore.score + 1500, 1007500)) : 1007500;
    setSimScore(base);
  }, [chart?.chartKey, playerScore?.score]);

  const simMetrics = useMemo(() => {
    if (!chart) return null;
    const curScore = playerScore?.score ?? null;
    const curSingle = curScore !== null ? calculateSingleRating(chart.constant, curScore) : 0;
    const simSingle = calculateSingleRating(chart.constant, simScore);
    const simRank = getRankFromScore(simScore);

    const pool = chart.isNewPool ? 'n20' : 'b30';
    const inPool = (pool === 'n20' ? bests.n20 : bests.b30).some((b) => b.chartKey === chart.chartKey);
    const poolFloor = pool === 'n20' ? bests.n20Floor : bests.b30Floor;
    const baseline = inPool ? curSingle : poolFloor;
    const netGain = Math.max(0, Number((simSingle - baseline).toFixed(2)));
    const newTotal = Math.floor(((bests.b30Sum + bests.n20Sum + netGain) / 50) * 100 + 1e-7) / 100;
    const totalDelta = Number(Math.max(0, newTotal - bests.totalRating).toFixed(2));

    return {
      curScore,
      curSingle,
      simSingle,
      simRank,
      pool,
      inPool,
      poolFloor,
      netGain,
      newTotal,
      totalDelta,
    };
  }, [chart, playerScore, bests, simScore]);

  if (!chart || !simMetrics) return null;

  const handleToggleQuickTag = async (tag: string) => {
    setSavingTag(true);
    try {
      const exists = chart.customTags.includes(tag);
      const next = exists ? chart.customTags.filter((t) => t !== tag) : [...chart.customTags, tag];
      await onUpdateCustomTags(chart.chartKey, next);
    } finally {
      setSavingTag(false);
    }
  };

  const handleAddTag = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newTagInput.trim();
    if (!cleaned) return;
    setSavingTag(true);
    try {
      const next = Array.from(new Set([...chart.customTags, cleaned]));
      await onUpdateCustomTags(chart.chartKey, next);
      setNewTagInput('');
    } finally {
      setSavingTag(false);
    }
  };

  const ease = chart.ease;
  const distRows = ease
    ? [
        { label: 'MAX (101万)', rate: ease.maxRate, count: chart.chunirec!.max, color: '#fde047' },
        { label: 'SSS+', rate: ease.sssPlusRate, count: chart.chunirec!.sssPlus, color: '#ffcf25' },
        { label: 'SSS', rate: ease.sssRate, count: chart.chunirec!.sss, color: '#2ee6a6', avg: ease.cohortAvgRates.SSS },
        { label: 'SS+', rate: ease.ssPlusRate, count: chart.chunirec!.ssPlus, color: '#00e5ff', avg: ease.cohortAvgRates['SS+'] },
        { label: 'SS', rate: ease.ssRate, count: chart.chunirec!.ss, color: '#a855f7', avg: ease.cohortAvgRates.SS },
        { label: 'AJ (All Justice)', rate: ease.ajRate, count: chart.chunirec!.aj, color: '#fb923c' },
        { label: 'FC (Full Combo)', rate: ease.fcRate, count: chart.chunirec!.fc, color: '#f472b6' },
      ]
    : [];

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="drawer-panel" onClick={(e) => e.stopPropagation()} aria-label="谱面深度详情">
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
          <div style={{ display: 'flex', gap: 14, minWidth: 0 }}>
            <JacketThumb src={chart.jacketUrl} title={chart.title} size={82} />
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
                <span className={`diff-badge ${chart.difficultyCode}`}>
                  {chart.difficultyCode} {chart.level} ({chart.constant.toFixed(1)})
                </span>
                <span className={`pool-badge ${chart.isNewPool ? 'n20' : 'b30'}`}>
                  {chart.isNewPool ? 'NEW 20 池' : 'BEST 30 池'}
                </span>
                {chart.releaseDate && (
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    国服 {chart.releaseDate}
                  </span>
                )}
              </div>
              <h2 style={{ margin: 0, fontSize: 18, lineHeight: 1.3, wordBreak: 'break-word' }}>
                {chart.title}
              </h2>
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 3 }}>
                {chart.artist} · 曲风 {chart.genre}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                谱师：{chart.noteDesigner} · BPM {chart.bpm}
              </div>
            </div>
          </div>

          <button className="btn btn-ghost" style={{ padding: 6 }} onClick={onClose} aria-label="关闭详情">
            <X size={16} />
          </button>
        </div>

        {chart.aliases.length > 0 && (
          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
            <span style={{ color: 'var(--text-muted)' }}>常用别名：</span>
            {chart.aliases.slice(0, 8).join(' / ')}
          </div>
        )}

        {/* Interactive Score -> Rating Simulator */}
        <section className="deck-panel" style={{ padding: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <strong style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13.5 }}>
              <Sliders size={15} style={{ color: 'var(--chuni-gold)' }} />
              分数 → Rating 实时推演器
            </strong>
            <span className="mono" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              当前：{simMetrics.curScore !== null ? `${simMetrics.curScore.toLocaleString()} (${simMetrics.curSingle.toFixed(2)})` : '未游玩'}
            </span>
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
            {[
              { label: 'SS (100万)', v: 1000000 },
              { label: 'SS+ (100.5万)', v: 1005000 },
              { label: 'SSS (100.75万)', v: 1007500 },
              { label: 'SSS+ (100.9万)', v: 1009000 },
              { label: '理论值', v: 1010000 },
            ].map((p) => (
              <button
                key={p.label}
                type="button"
                className={`chip ${simScore === p.v ? 'active' : ''}`}
                onClick={() => setSimScore(p.v)}
              >
                {p.label}
              </button>
            ))}
          </div>

          <input
            type="range"
            min={950000}
            max={1010000}
            step={50}
            value={simScore}
            onChange={(e) => setSimScore(Number(e.target.value))}
            style={{ width: '100%', accentColor: '#ffcf25', cursor: 'pointer' }}
          />

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginTop: 10 }}>
            <div style={{ background: 'var(--bg-void)', borderRadius: 8, padding: '8px 10px' }}>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>模拟分数</div>
              <div className="mono" style={{ fontSize: 15, fontWeight: 700, color: 'var(--chuni-gold)' }}>
                {simScore.toLocaleString()} <small>{simMetrics.simRank}</small>
              </div>
            </div>
            <div style={{ background: 'var(--bg-void)', borderRadius: 8, padding: '8px 10px' }}>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>单曲 Rating / 净增</div>
              <div className="mono" style={{ fontSize: 15, fontWeight: 700, color: 'var(--chuni-emerald)' }}>
                {simMetrics.simSingle.toFixed(2)}{' '}
                <small style={{ color: simMetrics.netGain > 0 ? 'var(--chuni-emerald)' : 'var(--text-muted)' }}>
                  (+{simMetrics.netGain.toFixed(2)})
                </small>
              </div>
            </div>
            <div style={{ background: 'var(--bg-void)', borderRadius: 8, padding: '8px 10px' }}>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>模拟后总 Rating</div>
              <div className="mono" style={{ fontSize: 15, fontWeight: 700, color: 'var(--chuni-cyan)' }}>
                {simMetrics.newTotal.toFixed(2)}{' '}
                {simMetrics.totalDelta > 0 && <small>(+{simMetrics.totalDelta.toFixed(2)})</small>}
              </div>
            </div>
          </div>
        </section>

        {/* chunirec JP Distribution */}
        <section className="deck-panel" style={{ padding: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <strong style={{ fontSize: 13.5 }}>日服 chunirec 人群达成分布</strong>
            {ease && (
              <span className="mono" style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                样本 {ease.players.toLocaleString()} 人 · 同定数 {ease.cohortSize} 曲 P{ease.easePercentiles.SSS}
              </span>
            )}
          </div>

          {ease ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {distRows.map((row) => (
                <div key={row.label}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, marginBottom: 3 }}>
                    <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{row.label}</span>
                    <span className="mono" style={{ color: 'var(--text-secondary)' }}>
                      {(row.rate * 100).toFixed(1)}%
                      {row.avg !== undefined && (
                        <span style={{ color: 'var(--text-muted)' }}>
                          {' '}
                          (同定数均 {(row.avg * 100).toFixed(1)}%)
                        </span>
                      )}{' '}
                      · {row.count.toLocaleString()}人
                    </span>
                  </div>
                  <div className="ease-bar-track" style={{ height: 7, position: 'relative' }}>
                    <div
                      className="ease-bar-fill"
                      style={{ width: `${Math.min(100, row.rate * 100)}%`, background: row.color }}
                    />
                    {row.avg !== undefined && (
                      <div
                        title={`同定数均值 ${(row.avg * 100).toFixed(1)}%`}
                        style={{
                          position: 'absolute',
                          top: 0,
                          bottom: 0,
                          left: `${Math.min(100, row.avg * 100)}%`,
                          width: 2,
                          background: '#ffffff',
                          opacity: 0.85,
                        }}
                      />
                    )}
                  </div>
                </div>
              ))}
              {chart.chunirec?.dbUrl && (
                <a
                  href={chart.chunirec.dbUrl}
                  target="_blank"
                  rel="noreferrer"
                  style={{
                    fontSize: 11.5,
                    color: 'var(--chuni-cyan)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    marginTop: 4,
                  }}
                >
                  查看 chunirec DB 原页 <ExternalLink size={12} />
                </a>
              )}
            </div>
          ) : (
            <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>该谱面暂无匹配的 chunirec 统计数据。</div>
          )}
        </section>

        {/* 6D Note Breakdown */}
        {chart.notes && chart.noteRatios && (
          <section className="deck-panel" style={{ padding: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
              <strong style={{ fontSize: 13.5 }}>六维物量构成</strong>
              <span className="mono" style={{ fontSize: 12, color: 'var(--chuni-gold)' }}>
                TOTAL {chart.notes.total}
              </span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 8 }}>
              {[
                { k: 'TAP', c: chart.notes.tap, r: chart.noteRatios.tapRatio, col: 'var(--note-tap)' },
                { k: 'HOLD', c: chart.notes.hold, r: chart.noteRatios.holdRatio, col: 'var(--note-hold)' },
                { k: 'SLIDE', c: chart.notes.slide, r: chart.noteRatios.slideRatio, col: 'var(--note-slide)' },
                { k: 'AIR', c: chart.notes.air, r: chart.noteRatios.airRatio, col: 'var(--note-air)' },
                { k: 'FLICK', c: chart.notes.flick, r: chart.noteRatios.flickRatio, col: 'var(--note-flick)' },
              ].map((n) => (
                <div
                  key={n.k}
                  style={{
                    background: 'var(--bg-void)',
                    borderTop: `2px solid ${n.col}`,
                    borderRadius: 6,
                    padding: '7px 8px',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: 10.5, color: 'var(--text-muted)', fontWeight: 700 }}>{n.k}</div>
                  <div className="mono" style={{ fontSize: 14, fontWeight: 700, marginTop: 2 }}>
                    {n.c}
                  </div>
                  <div className="mono" style={{ fontSize: 10.5, color: n.col }}>
                    {(n.r * 100).toFixed(1)}%
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* WIKIWIKI Commentary */}
        {chart.wikiTags.length > 0 && (
          <section className="deck-panel" style={{ padding: 14 }}>
            <strong style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13.5, marginBottom: 8 }}>
              <BookOpen size={15} style={{ color: 'var(--chuni-violet)' }} />
              WIKIWIKI 实战倾向与解说
            </strong>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {chart.wikiTags.map((w, idx) => (
                <div
                  key={idx}
                  style={{
                    background: 'var(--bg-void)',
                    borderRadius: 8,
                    padding: '9px 11px',
                    borderLeft: '2px solid var(--chuni-violet)',
                  }}
                >
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginBottom: 4 }}>
                    <span className="chip wiki">★ {w.zhTag}</span>
                    <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>原分类：{w.rawCategory}</span>
                    {w.tier && <span style={{ fontSize: 11, color: 'var(--chuni-gold)' }}>· {w.tier}</span>}
                  </div>
                  {w.comment && (
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                      {w.comment}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Custom User Tags */}
        <section className="deck-panel" style={{ padding: 14 }}>
          <strong style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13.5, marginBottom: 8 }}>
            <Tag size={15} style={{ color: 'var(--chuni-gold)' }} />
            个人自定义标签（实时保存至本地）
          </strong>

          <div className="tag-row" style={{ marginBottom: 10 }}>
            {QUICK_CUSTOM_TAGS.map((t) => {
              const active = chart.customTags.includes(t);
              return (
                <button
                  key={t}
                  type="button"
                  disabled={savingTag}
                  className={`chip ${active ? 'custom' : ''}`}
                  onClick={() => handleToggleQuickTag(t)}
                >
                  {active ? '✓ ' : '+ '}
                  {t}
                </button>
              );
            })}
            {chart.customTags
              .filter((t) => !QUICK_CUSTOM_TAGS.includes(t))
              .map((t) => (
                <button
                  key={t}
                  type="button"
                  disabled={savingTag}
                  className="chip custom"
                  onClick={() => handleToggleQuickTag(t)}
                  title="点击移除"
                >
                  {t} ×
                </button>
              ))}
          </div>

          <form onSubmit={handleAddTag} style={{ display: 'flex', gap: 8 }}>
            <input
              type="text"
              className="input"
              style={{ flex: 1 }}
              placeholder="输入自定义标签，如：折返楼梯、中段变速..."
              value={newTagInput}
              onChange={(e) => setNewTagInput(e.target.value)}
            />
            <button type="submit" className="btn btn-cyan" disabled={savingTag || !newTagInput.trim()}>
              <Plus size={14} /> 添加
            </button>
          </form>
        </section>
      </aside>
    </div>
  );
}
