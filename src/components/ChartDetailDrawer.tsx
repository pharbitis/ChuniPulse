import { useEffect, useMemo, useState } from 'react';
import { BookOpen, ExternalLink, Plus, ShieldCheck, Sliders, Tag, X } from 'lucide-react';
import { calculateScoreTolerance, calculateSingleRating, getRankFromScore } from '@shared/rating';
import type { BestsBreakdown, EnrichedChart, PlayerScore } from '@shared/types';
import { DiffBadge } from './DiffBadge';
import { JacketThumb } from './JacketThumb';

interface ChartDetailDrawerProps {
  chart: EnrichedChart | null;
  playerScore: PlayerScore | null;
  bests: BestsBreakdown;
  onClose: () => void;
  onUpdateCustomTags: (chartKey: string, tags: string[]) => Promise<void>;
}

const RED_J_PRESETS = [
  { label: '纯理论 (0%红J)', ratio: 0 },
  { label: '高准度 (3%红J)', ratio: 0.03 },
  { label: '常规实战 (5%红J)', ratio: 0.05 },
  { label: '偏松 (8%红J)', ratio: 0.08 },
];

const QUICK_CUSTOM_TAGS = [
  '手感极佳',
  '尾杀注意',
  '初见杀',
  '滑条苦手',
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
  const [redJRatio, setRedJRatio] = useState(0);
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

  const tolerance = useMemo(() => {
    if (!chart?.notes?.total) return null;
    return calculateScoreTolerance(chart.notes.total, simScore, redJRatio);
  }, [chart?.notes?.total, simScore, redJRatio]);

  const rankTolerances = useMemo(() => {
    if (!chart?.notes?.total) return [];
    const total = chart.notes.total;
    const tiers = [
      { rank: 'SSS+' as const, score: 1009000 },
      { rank: 'SSS' as const, score: 1007500 },
      { rank: 'SS+' as const, score: 1005000 },
      { rank: 'SS' as const, score: 1000000 },
    ];
    return tiers
      .map((t) => ({
        rank: t.rank,
        score: t.score,
        budget: calculateScoreTolerance(total, t.score, redJRatio),
      }))
      .filter((x) => x.budget !== null);
  }, [chart?.notes?.total, redJRatio]);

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
        { label: 'MAX (101万)', rate: ease.maxRate, count: chart.chunirec!.max, color: '#eab308' },
        { label: 'SSS+', rate: ease.sssPlusRate, count: chart.chunirec!.sssPlus, color: '#d97706' },
        { label: 'SSS', rate: ease.sssRate, count: chart.chunirec!.sss, color: 'var(--accent-emerald)', avg: ease.cohortAvgRates.SSS },
        { label: 'SS+', rate: ease.ssPlusRate, count: chart.chunirec!.ssPlus, color: 'var(--accent-sky)', avg: ease.cohortAvgRates['SS+'] },
        { label: 'SS', rate: ease.ssRate, count: chart.chunirec!.ss, color: 'var(--accent-violet)', avg: ease.cohortAvgRates.SS },
        { label: 'AJ (All Justice)', rate: ease.ajRate, count: chart.chunirec!.aj, color: '#f97316' },
        { label: 'FC (Full Combo)', rate: ease.fcRate, count: chart.chunirec!.fc, color: '#ec4899' },
      ]
    : [];

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="drawer-panel" onClick={(e) => e.stopPropagation()} aria-label="谱面深度详情">
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
          <div style={{ display: 'flex', gap: 14, minWidth: 0 }}>
            <JacketThumb src={chart.jacketUrl} title={chart.title} size={78} />
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginBottom: 6 }}>
                <DiffBadge code={chart.difficultyCode} level={chart.level} constant={chart.constant} />
                <span className={`pool-badge ${chart.isNewPool ? 'n20' : 'b30'}`}>
                  {chart.isNewPool ? 'NEW 20' : 'BEST 30'}
                </span>
                {chart.releaseDate && (
                  <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                    国服 {chart.releaseDate}
                  </span>
                )}
              </div>
              <h2 style={{ margin: 0, fontSize: 18, lineHeight: 1.3, wordBreak: 'break-word' }}>
                {chart.title}
              </h2>
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 3 }}>
                {chart.artist} · {chart.genre}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                谱师：{chart.noteDesigner} · BPM {chart.bpm}
              </div>
            </div>
          </div>

          <button className="icon-btn" onClick={onClose} aria-label="关闭详情">
            <X size={16} />
          </button>
        </div>

        {chart.aliases.length > 0 && (
          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
            <span style={{ color: 'var(--text-muted)' }}>常用别名：</span>
            {chart.aliases.slice(0, 8).join(' / ')}
          </div>
        )}

        {/* Score -> Rating Simulator */}
        <section className="deck-panel" style={{ padding: 15 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <strong style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13.5 }}>
              <Sliders size={14} style={{ color: 'var(--chuni-gold)' }} />
              分数 → Rating 实时推演
            </strong>
            <span className="num" style={{ fontSize: 12.5, color: 'var(--text-secondary)', fontWeight: 600 }}>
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
            style={{ width: '100%', accentColor: 'var(--accent-ink)', cursor: 'pointer' }}
          />

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginTop: 10 }}>
            <div style={{ background: 'var(--bg-subtle)', borderRadius: 8, padding: '8px 10px' }}>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>模拟分数</div>
              <div className="num" style={{ fontSize: 15.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                {simScore.toLocaleString()} <small className="badge-font">{simMetrics.simRank}</small>
              </div>
            </div>
            <div style={{ background: 'var(--bg-subtle)', borderRadius: 8, padding: '8px 10px' }}>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>单曲 Rating / 净增</div>
              <div className="num" style={{ fontSize: 15.5, fontWeight: 700, color: 'var(--accent-emerald)' }}>
                {simMetrics.simSingle.toFixed(2)}{' '}
                <small style={{ color: simMetrics.netGain > 0 ? 'var(--accent-emerald)' : 'var(--text-muted)' }}>
                  (+{simMetrics.netGain.toFixed(2)})
                </small>
              </div>
            </div>
            <div style={{ background: 'var(--bg-subtle)', borderRadius: 8, padding: '8px 10px' }}>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>模拟后总 Rating</div>
              <div className="num" style={{ fontSize: 15.5, fontWeight: 700, color: 'var(--accent-sky)' }}>
                {simMetrics.newTotal.toFixed(2)}{' '}
                {simMetrics.totalDelta > 0 && <small>(+{simMetrics.totalDelta.toFixed(2)})</small>}
              </div>
            </div>
          </div>

          {/* Live Judgment Tolerance Calculator */}
          {tolerance && (
            <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--border-subtle)' }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 6,
                  marginBottom: 8,
                }}
              >
                <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12.5 }}>
                  <ShieldCheck size={14} style={{ color: 'var(--accent-emerald)' }} />
                  达成 {simScore.toLocaleString()} ({simMetrics.simRank}) 容错估算
                </strong>
                <span className="num" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  总物量 {tolerance.totalNotes.toLocaleString()} · 1 MISS ≈ 1.98 ATTACK ≈ 101 红J
                </span>
              </div>

              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginBottom: 9 }}>
                {RED_J_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    className={`chip ${redJRatio === p.ratio ? 'active' : ''}`}
                    style={{ fontSize: 11, padding: '2px 7px' }}
                    onClick={() => setRedJRatio(p.ratio)}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: redJRatio > 0 ? 'repeat(3, 1fr)' : 'repeat(2, 1fr)',
                  gap: 8,
                }}
              >
                <div
                  style={{
                    background: 'var(--accent-emerald-bg)',
                    border: '1px solid var(--accent-emerald-border)',
                    borderRadius: 8,
                    padding: '8px 10px',
                  }}
                >
                  <div style={{ fontSize: 11, color: 'var(--accent-emerald)', fontWeight: 600 }}>最多 ATTACK</div>
                  <div className="num" style={{ fontSize: 18, fontWeight: 800, color: 'var(--text-primary)', marginTop: 1 }}>
                    {tolerance.maxAttack}{' '}
                    <small style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-secondary)' }}>个</small>
                  </div>
                  <div className="num" style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                    单次 −{Math.round(tolerance.pointsPerAttack)} 分
                  </div>
                </div>

                <div
                  style={{
                    background: 'var(--accent-crimson-bg)',
                    border: '1px solid var(--accent-crimson-border)',
                    borderRadius: 8,
                    padding: '8px 10px',
                  }}
                >
                  <div style={{ fontSize: 11, color: 'var(--accent-crimson)', fontWeight: 600 }}>最多 MISS</div>
                  <div className="num" style={{ fontSize: 18, fontWeight: 800, color: 'var(--text-primary)', marginTop: 1 }}>
                    {tolerance.maxMiss}{' '}
                    <small style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-secondary)' }}>个</small>
                  </div>
                  <div className="num" style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                    单次 −{Math.round(tolerance.pointsPerMiss)} 分
                  </div>
                </div>

                {redJRatio > 0 && (
                  <div
                    style={{
                      background: 'var(--accent-amber-bg)',
                      border: '1px solid var(--accent-amber-border)',
                      borderRadius: 8,
                      padding: '8px 10px',
                    }}
                  >
                    <div style={{ fontSize: 11, color: 'var(--accent-amber)', fontWeight: 600 }}>
                      已预留红J ({Math.round(redJRatio * 100)}%)
                    </div>
                    <div className="num" style={{ fontSize: 18, fontWeight: 800, color: 'var(--text-primary)', marginTop: 1 }}>
                      {tolerance.assumedRedJusticeCount}{' '}
                      <small style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-secondary)' }}>个</small>
                    </div>
                    <div className="num" style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                      约扣 −{Math.round(tolerance.assumedRedJusticeLoss)} 分
                    </div>
                  </div>
                )}
              </div>

              {rankTolerances.length > 0 && (
                <div style={{ marginTop: 10, overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11.5 }}>
                    <thead>
                      <tr style={{ color: 'var(--text-muted)', borderBottom: '1px solid var(--border-subtle)' }}>
                        <th style={{ textAlign: 'left', padding: '4px 6px' }}>目标评级</th>
                        <th style={{ textAlign: 'right', padding: '4px 6px' }}>最多 ATTACK</th>
                        <th style={{ textAlign: 'right', padding: '4px 6px' }}>最多 MISS</th>
                        <th
                          style={{ textAlign: 'right', padding: '4px 6px' }}
                          title="0 ATTACK / 0 MISS（AJ）时保住该评级最多允许的红J数"
                        >
                          AJ 容许红J
                        </th>
                      </tr>
                    </thead>
                    <tbody className="num">
                      {rankTolerances.map((row) => (
                        <tr
                          key={row.rank}
                          style={{
                            borderBottom: '1px solid var(--border-subtle)',
                            background: simScore === row.score ? 'var(--bg-subtle)' : undefined,
                            cursor: 'pointer',
                          }}
                          onClick={() => setSimScore(row.score)}
                          title={`点击切换模拟分数至 ${row.rank} (${row.score.toLocaleString()})`}
                        >
                          <td style={{ padding: '5px 6px' }}>
                            <span className={`rank-pill ${row.rank}`}>{row.rank}</span>
                          </td>
                          <td style={{ textAlign: 'right', padding: '5px 6px', fontWeight: 700, color: 'var(--accent-emerald)' }}>
                            ≤ {row.budget!.maxAttack} 个
                          </td>
                          <td style={{ textAlign: 'right', padding: '5px 6px', fontWeight: 700, color: 'var(--accent-crimson)' }}>
                            ≤ {row.budget!.maxMiss} 个
                          </td>
                          <td style={{ textAlign: 'right', padding: '5px 6px', color: 'var(--text-secondary)' }}>
                            ≤ {row.budget!.maxRedJusticeOnly} 个
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </section>

        {/* chunirec Distribution */}
        <section className="deck-panel" style={{ padding: 15 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <strong style={{ fontSize: 13.5 }}>日服 chunirec 人群达成分布</strong>
            {ease && (
              <span className="num" style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 600 }}>
                样本 {ease.players.toLocaleString()} 人 · 同定数 {ease.cohortSize} 曲 P{ease.easePercentiles.SSS}
              </span>
            )}
          </div>

          {ease ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {distRows.map((row) => (
                <div key={row.label}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 3 }}>
                    <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{row.label}</span>
                    <span className="num" style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>
                      {(row.rate * 100).toFixed(1)}%
                      {row.avg !== undefined && (
                        <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>
                          {' '}
                          (同定数均 {(row.avg * 100).toFixed(1)}%)
                        </span>
                      )}{' '}
                      · {row.count.toLocaleString()}人
                    </span>
                  </div>
                  <div className="ease-bar-track" style={{ height: 6, position: 'relative' }}>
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
                          background: 'var(--chart-marker)',
                          opacity: 0.75,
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
                    fontSize: 12,
                    color: 'var(--accent-sky)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    marginTop: 4,
                    textDecoration: 'none',
                    fontWeight: 600,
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
          <section className="deck-panel" style={{ padding: 15 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
              <strong style={{ fontSize: 13.5 }}>物量构成明细</strong>
              <span className="num" style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
                TOTAL {chart.notes.total.toLocaleString()}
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
                    background: 'var(--bg-subtle)',
                    borderTop: `2.5px solid ${n.col}`,
                    borderRadius: 6,
                    padding: '7px 6px',
                    textAlign: 'center',
                  }}
                >
                  <div className="badge-font" style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>
                    {n.k}
                  </div>
                  <div className="num" style={{ fontSize: 14.5, fontWeight: 700, marginTop: 2 }}>
                    {n.c}
                  </div>
                  <div className="num" style={{ fontSize: 11, color: 'var(--text-secondary)', fontWeight: 600 }}>
                    {(n.r * 100).toFixed(1)}%
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* WIKIWIKI Commentary */}
        {chart.wikiTags.length > 0 && (
          <section className="deck-panel" style={{ padding: 15 }}>
            <strong style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13.5, marginBottom: 9 }}>
              <BookOpen size={14} style={{ color: 'var(--accent-violet)' }} />
              WIKIWIKI 配置倾向与解说
            </strong>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {chart.wikiTags.map((w, idx) => (
                <div
                  key={idx}
                  style={{
                    background: 'var(--bg-subtle)',
                    borderRadius: 8,
                    padding: '9px 11px',
                    borderLeft: '2.5px solid var(--accent-violet)',
                  }}
                >
                  <div style={{ display: 'flex', gap: 7, alignItems: 'center', marginBottom: 4 }}>
                    <span className="chip wiki">{w.zhTag}</span>
                    <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>原分类：{w.rawCategory}</span>
                    {w.tier && <span style={{ fontSize: 11.5, color: 'var(--chuni-gold)', fontWeight: 600 }}>· {w.tier}</span>}
                  </div>
                  {w.comment && (
                    <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                      {w.comment}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Custom User Tags */}
        <section className="deck-panel" style={{ padding: 15 }}>
          <strong style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13.5, marginBottom: 9 }}>
            <Tag size={14} style={{ color: 'var(--chuni-gold)' }} />
            个人自定义标签（本地持久化）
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
            <button type="submit" className="btn btn-primary" disabled={savingTag || !newTagInput.trim()}>
              <Plus size={14} /> 添加
            </button>
          </form>
        </section>
      </aside>
    </div>
  );
}
