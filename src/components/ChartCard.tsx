import { ArrowRight } from 'lucide-react';
import type { RecommendationItem } from '@shared/types';
import { DiffBadge } from './DiffBadge';
import { JacketThumb } from './JacketThumb';

interface ChartCardProps {
  item: RecommendationItem;
  onSelect: (chartKey: string) => void;
}

const VERDICT_LABEL: Record<string, string> = {
  farm: '吃分水曲',
  friendly: '偏水好推',
  standard: '定数适中',
  hard: '同级偏难',
  trap: '诈称预警',
};

const VERDICT_COLOR: Record<string, string> = {
  farm: 'var(--accent-emerald)',
  friendly: 'var(--accent-sky)',
  standard: 'var(--text-muted)',
  hard: 'var(--accent-amber)',
  trap: 'var(--accent-crimson)',
};

export function ChartCard({ item, onSelect }: ChartCardProps) {
  const { chart } = item;
  const ease = chart.ease;
  const targetRate = ease ? ease.smoothedRates[item.targetRank] : null;
  const pct = item.easePercentile;
  const verdict = ease?.easeVerdict ?? 'standard';
  const nr = chart.noteRatios;

  const showScoreGapPill =
    item.currentScore !== null && item.scoreNeeded > 0 && item.scoreNeeded <= 4500;
  const primaryInsight = item.reasons[0] ?? null;

  return (
    <article className="chart-card" onClick={() => onSelect(chart.chartKey)}>
      {/* Zone 1: Jacket + Title + Split Plate */}
      <div className="card-head">
        <JacketThumb src={chart.jacketUrl} title={chart.title} size={58} />

        <div className="card-meta">
          <div className="card-title-row">
            <div className="card-title" title={chart.title}>
              {chart.title}
            </div>
            <span className={`pool-badge ${item.pool}`}>{item.pool.toUpperCase()}</span>
          </div>

          <div className="card-sub" title={`${chart.artist} · 谱师 ${chart.noteDesigner}`}>
            {chart.artist} · BPM {chart.bpm}
          </div>

          <div className="card-badges">
            <DiffBadge code={chart.difficultyCode} constant={chart.constant} />

            {showScoreGapPill && (
              <span className="gap-pill">差 {item.scoreNeeded.toLocaleString()} 分</span>
            )}

            {item.affinityScore >= 0.25 && <span className="strength-pill">契合强项</span>}

            {!chart.isReleasedCN && (
              <span style={{ fontSize: 11, color: 'var(--accent-amber)', fontWeight: 600 }}>
                日服限定
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Zone 2: Score Trajectory & Rating Gain */}
      <div className="gain-strip">
        <div className="score-flow">
          {item.currentScore !== null ? (
            <>
              <span className="score-cur">{item.currentScore.toLocaleString()}</span>
              <span
                className={`rank-pill ${
                  item.currentRank === 'SSS+' ||
                  item.currentRank === 'SSS' ||
                  item.currentRank === 'SS+' ||
                  item.currentRank === 'SS'
                    ? item.currentRank
                    : 'other'
                }`}
              >
                {item.currentRank}
              </span>
            </>
          ) : (
            <span className="score-cur" style={{ color: 'var(--text-muted)', fontWeight: 500 }}>
              未游玩
            </span>
          )}
          <ArrowRight size={13} className="score-arrow" />
          <span className={`rank-pill ${item.targetRank}`}>{item.targetRank}</span>
          <span className="score-target">{item.targetSingleRating.toFixed(2)}</span>
        </div>

        <div className="gain-callout">
          {item.netSingleGain > 0 ? (
            <>
              <span className="gain-single">+{item.netSingleGain.toFixed(2)}</span>
              {item.estimatedTotalStepGain >= 0.01 && (
                <span className="gain-total-pill" title="达成该目标后总 Rating 立即上涨">
                  总分 +{item.estimatedTotalStepGain.toFixed(2)}
                </span>
              )}
            </>
          ) : (
            <span className="num" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              已达标
            </span>
          )}
        </div>
      </div>

      {/* Zone 3: Compact Dual Metrics (JP Ease + Note Composition) */}
      <div className="metrics-split">
        <div className="ease-box">
          <div className="ease-header">
            <span className={`ease-verdict ${verdict}`}>
              {ease ? VERDICT_LABEL[verdict] : '暂无日服样本'}
            </span>
            {pct !== null && targetRate !== null && (
              <span
                className="num"
                style={{ color: 'var(--text-primary)', fontWeight: 600 }}
                title={`同定数水度百分位 P${pct}（日服 ${item.targetRank} 率 ${(targetRate * 100).toFixed(1)}%）`}
              >
                {(targetRate * 100).toFixed(1)}%{' '}
                <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>
                  {pct >= 50 ? `前${Math.max(1, 100 - pct)}%` : `后${Math.max(1, pct)}%`}
                </span>
              </span>
            )}
          </div>
          <div className="ease-bar-track">
            <div
              className="ease-bar-fill"
              style={{
                width: `${pct ?? 0}%`,
                background: VERDICT_COLOR[verdict],
              }}
            />
          </div>
        </div>

        <div
          className="note-bar-wrap"
          title={
            chart.notes
              ? `总物量 ${chart.notes.total} | TAP ${chart.notes.tap} / HOLD ${chart.notes.hold} / SLIDE ${chart.notes.slide} / AIR ${chart.notes.air} / FLICK ${chart.notes.flick}`
              : '暂无物量详情'
          }
        >
          <div className="note-bar-caption">
            <span>物量</span>
            <span className="num" style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>
              {chart.notes ? chart.notes.total.toLocaleString() : '—'}
            </span>
          </div>
          <div className="note-stacked-bar">
            {nr ? (
              <>
                <div style={{ width: `${nr.tapRatio * 100}%`, background: 'var(--note-tap)' }} />
                <div style={{ width: `${nr.holdRatio * 100}%`, background: 'var(--note-hold)' }} />
                <div style={{ width: `${nr.slideRatio * 100}%`, background: 'var(--note-slide)' }} />
                <div style={{ width: `${nr.airRatio * 100}%`, background: 'var(--note-air)' }} />
                <div style={{ width: `${nr.flickRatio * 100}%`, background: 'var(--note-flick)' }} />
              </>
            ) : null}
          </div>
        </div>
      </div>

      {/* Zone 4: Clean Balanced Footer (Tags or Quiet Designer Pill + Optional Non-Redundant Insight) */}
      <div className="tag-row" style={{ marginTop: 'auto' }}>
        {chart.allTags.length > 0 ? (
          chart.allTags.slice(0, 4).map((tag) => (
            <span key={tag.id} className={`chip ${tag.source}`} title={tag.detail}>
              {tag.label}
            </span>
          ))
        ) : (
          <span className="chip quant" style={{ color: 'var(--text-muted)', fontWeight: 500 }}>
            谱师 · {chart.noteDesigner}
          </span>
        )}
      </div>

      {primaryInsight && <div className="card-insight">{primaryInsight}</div>}
    </article>
  );
}
